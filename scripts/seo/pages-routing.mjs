// Cloudflare Pages routing, as far as this site uses it (SEO_MASTERPLAN S1.4).
// Shared by the `vite preview` server (vite.config.ts), so the browser tests
// see the statuses and files production serves, and by its unit test.
//
// Rules, in the order Pages applies them:
//  1. a real file in dist/ is served as is (sirv does that before us);
//  2. dist/_redirects: "301" rules redirect, "200" rules rewrite;
//  3. /foo is served from dist/foo.html, and /foo.html redirects to /foo;
//  4. with dist/404.html present, anything else is that page with status 404.

/** Parses dist/_redirects: `from to status` per line, # comments. */
export function parseRedirects(text) {
  return text
    .split("\n")
    .map((l) => l.replace(/#.*/, "").trim())
    .filter(Boolean)
    .map((l) => {
      const [from, to, status = "302"] = l.split(/\s+/);
      return { from, to, status: Number(status) };
    });
}

function matches(pattern, path) {
  if (pattern.endsWith("*")) return path.startsWith(pattern.slice(0, -1));
  return pattern === path;
}

/**
 * What Pages does with a request path. `exists(file)` says whether dist/file
 * exists. Returns { redirect, status } or { file, status }.
 */
export function resolvePagesRequest(path, rules, exists) {
  for (const r of rules) {
    if (!matches(r.from, path)) continue;
    if (r.status === 301 || r.status === 302 || r.status === 308) return { redirect: r.to, status: r.status };
    if (r.status === 200) {
      const target = r.to.replace(/^\//, "");
      if (exists(target)) return { file: target, status: 200 };
      if (exists(`${target}.html`)) return { file: `${target}.html`, status: 200 };
    }
  }
  if (path.endsWith(".html")) {
    const clean = path === "/index.html" ? "/" : path.slice(0, -5);
    return { redirect: clean, status: 308 };
  }
  const flat = path === "/" ? "index.html" : `${path.replace(/^\//, "").replace(/\/$/, "")}.html`;
  if (!path.endsWith("/") || path === "/") {
    if (exists(flat)) return { file: flat, status: 200 };
  }
  if (exists("404.html")) return { file: "404.html", status: 404 };
  return { file: "index.html", status: 200 };
}
