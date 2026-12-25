import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import fs from "node:fs";
import { VitePWA } from "vite-plugin-pwa";
import type { Plugin } from "vite";
import { parseRedirects, resolvePagesRequest } from "./scripts/seo/pages-routing.mjs";

/**
 * SEO_MASTERPLAN S1.3/S1.4. Adds dist/app.html: the empty app shell, marked
 * noindex, that Cloudflare Pages serves for app routes (/start, /premium/...)
 * once scripts/prerender.mjs has replaced dist/index.html with the
 * prerendered Dutch landing. It is made here, inside the build, so the
 * service worker precaches it and can use it as its navigation fallback.
 * Also preloads the two body fonts on every page.
 */
function appShell(): Plugin {
  return {
    name: "amiready-app-shell",
    enforce: "post",
    apply: "build",
    generateBundle(_options, bundle) {
      const index = bundle["index.html"];
      if (!index || index.type !== "asset") return;
      const fonts = Object.keys(bundle)
        .filter((f) => /ibm-plex-sans-latin-(400|600)-normal-[\w-]+\.woff2$/.test(f))
        .map((f) => `<link rel="preload" as="font" type="font/woff2" href="/${f}" crossorigin />`)
        .join("\n    ");
      const html = String(index.source).replace("</head>", `  ${fonts}\n  </head>`);
      index.source = html;
      const shell = html.replace(
        /<!--seo-->[\s\S]*?<!--\/seo-->/,
        `<!--seo-->\n    <title>am-i-ready.com</title>\n    <meta name="robots" content="noindex, follow" data-seo />\n    <!--/seo-->`,
      );
      this.emitFile({ type: "asset", fileName: "app.html", source: shell });
    },
  };
}

/** `vite preview` answers like Cloudflare Pages: flat files, _redirects, real 404s. */
function pagesPreview(): Plugin {
  return {
    name: "amiready-pages-preview",
    configurePreviewServer(server) {
      const dist = path.resolve(__dirname, "dist");
      server.middlewares.use((req, res, next) => {
        if (req.method !== "GET" && req.method !== "HEAD") return next();
        const url = new URL(req.url ?? "/", "http://x");
        const p = decodeURIComponent(url.pathname);
        // Real files (assets, sw.js, robots.txt, /.well-known/...) are sirv's job.
        const file = path.join(dist, p);
        if (!p.endsWith(".html") && file.startsWith(dist + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return next();
        if (!fs.existsSync(path.join(dist, "404.html"))) return next();
        const redirectsFile = path.join(dist, "_redirects");
        const rules = fs.existsSync(redirectsFile) ? parseRedirects(fs.readFileSync(redirectsFile, "utf8")) : [];
        const r = resolvePagesRequest(p, rules, (f: string) => fs.existsSync(path.join(dist, f)));
        if ("redirect" in r) {
          res.statusCode = r.status;
          res.setHeader("Location", r.redirect + url.search);
          return res.end();
        }
        res.statusCode = r.status;
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.end(fs.readFileSync(path.join(dist, r.file)));
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    appShell(),
    pagesPreview(),
    // Backlog B-01: service worker and web app manifest.
    VitePWA({
      // "prompt" means a new service worker waits instead of taking over a
      // running app. src/pwa/serviceWorker.ts activates it at app start when
      // this is the only open tab; otherwise the browser activates it once
      // every tab of the app is closed. A running app is never reloaded.
      registerType: "prompt",
      // The manifest link is injected into index.html by the plugin.
      // Registration is done by src/pwa/serviceWorker.ts, not by the plugin's
      // helper, which reloads every tab when a new worker takes control.
      injectRegister: false,
      includeAssets: ["favicon.ico", "favicon.png", "apple-touch-icon.png"],
      manifest: {
        id: "/",
        name: "am-I-ready.com",
        short_name: "AmIReady",
        description:
          "Your household's emergency plan on paper: fill in the Red Folder and print it. Works offline.",
        lang: "en",
        start_url: "/",
        scope: "/",
        display: "standalone",
        theme_color: "#1b294b",
        background_color: "#ffffff",
        icons: [
          { src: "/pwa-192x192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/pwa-512x512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/pwa-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // Precache the whole build, not only what the first visit loads:
        // most routes are separate, lazily loaded chunks, and any of them
        // must open offline after a single first visit.
        globPatterns: ["**/*.{js,css,html,ico,png,jpg,svg,woff2}"],
        // Only useful to link previews, never to the app.
        globIgnores: ["og-image.png", "og/**"],
        // Client-side routing: a navigation to an app route gets the shell.
        // app.html, not index.html: index.html is the prerendered Dutch
        // landing (SEO_MASTERPLAN S1.3), which must not flash before /start.
        navigateFallback: "app",
        // Cloudflare Pages answers /app.html with a 308 to /app. Cached or
        // fetched again under that name, the shell came back as a redirect, and
        // a browser refuses a redirected answer to a page load (ERR_FAILED,
        // incident of 2026-12-17). So the shell is precached as /app, the URL
        // Pages serves app.html at without a redirect (vite preview too).
        manifestTransforms: [
          async (entries) => ({
            manifest: entries.map((e) => (e.url === "app.html" ? { ...e, url: "app" } : e)),
            warnings: [],
          }),
        ],
        // Real files are not app routes and must come from the server, not be
        // answered with the shell: anything under /.well-known/, and any path
        // whose last segment has an extension (robots.txt, og-image.png,
        // sw.js). The pattern is tested against path + query string; a dot in
        // the query (/auth/callback?code=a.b) does not count. /go is a real page
        // too: it sends an ad's visitor to one of two pages (public/go.html).
        navigateFallbackDenylist: [/^\/\.well-known\//, /^\/go(\?|$)/, /^[^?]*\/[^/?]+\.[^/?]+(\?.*)?$/],
        cleanupOutdatedCaches: true,
        // No runtimeCaching on purpose. Supabase (API, auth, edge functions)
        // and Stripe responses are never stored by the service worker; data
        // offline is backlog B-03.
      },
    }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
