import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";
import { SEO_ROUTES, APP_ROUTES } from "../src/seo/routes";

// SEO_MASTERPLAN Sprint 1 (S1.1–S1.8). What a crawler that runs no
// JavaScript gets, read with plain HTTP requests against the production
// build, served the way Cloudflare Pages serves it (vite.config.ts,
// pagesPreview). Then what the app does with it in a browser.

const ORIGIN = "https://am-i-ready.com";
const url = (p: string) => (p === "/" ? `${ORIGIN}/` : `${ORIGIN}${p}`);

/**
 * The response to a plain GET, as a crawler without JavaScript gets it. Sent
 * by the page (fetch), so it stays behind the guard of e2e/fixtures.ts; the
 * page is a text file, so no service worker is installed to answer instead.
 */
async function get(page: Page, path: string): Promise<{ status: number; path: string; text: string }> {
  if (!page.url().startsWith("http")) await page.goto("/robots.txt");
  return page.evaluate(async (p) => {
    const r = await fetch(p, { cache: "no-store" });
    return { status: r.status, path: new URL(r.url).pathname, text: await r.text() };
  }, path);
}

/** The first hop of a navigation that redirects: its status and Location. */
async function firstHop(page: Page, path: string): Promise<{ status: number; location: string }> {
  const res = await page.goto(path);
  let req = res!.request();
  while (req.redirectedFrom()) req = req.redirectedFrom()!;
  const first = await req.response();
  return { status: first!.status(), location: (await first!.headerValue("location")) ?? "" };
}

function attr(html: string, re: RegExp): string[] {
  return [...html.matchAll(re)].map((m) => m[1]);
}

function jsonLd(html: string): Record<string, unknown>[] {
  const blocks = attr(html, /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g);
  return blocks.flatMap((b) => (JSON.parse(b)["@graph"] as Record<string, unknown>[]) ?? []);
}

for (const route of SEO_ROUTES) {
  test(`raw HTML of ${route.path}: own title, canonical, robots, content and structured data`, async ({ page }) => {
    const res = await get(page, route.path);
    expect(res.status).toBe(200);
    expect(res.path).toBe(route.path);
    const html = res.text;

    expect(html).toContain(`<title>${route.title.replace(/&/g, "&amp;")}</title>`);
    expect(attr(html, /<link rel="canonical" href="([^"]+)"/g)).toEqual([url(route.path)]);
    expect(attr(html, /<meta name="robots" content="([^"]+)"/g)).toEqual(["index, follow, max-image-preview:large"]);
    expect(attr(html, /<meta property="og:image" content="([^"]+)"/g)[0]).toMatch(/^https:\/\/am-i-ready\.com\/og\/(nl|uk|us)\.jpg$/);

    // The page itself, not an empty <div id="root">.
    const root = html.split('<div id="root">')[1] ?? "";
    expect(root.startsWith("</div>")).toBe(false);
    expect(root.match(/<h1[\s>]/g)?.length).toBe(1);

    const hreflang = attr(html, /<link rel="alternate" hreflang="([^"]+)"/g);
    if (route.hreflangGroup) expect(hreflang.sort()).toEqual(["en-GB", "en-NL", "en-US", "x-default"]);
    else expect(hreflang).toEqual([]);

    const types = jsonLd(html).map((n) => n["@type"]);
    expect(types).toContain("Organization");
    // No price in structured data while the landing may hide it (owner, 2026-12-16).
    expect(types).not.toContain("Product");
    expect(html).not.toMatch(/"@type":"Offer"|hasMerchantReturnPolicy|"price"/);
    if (route.schema.includes("faq")) expect(types).toContain("FAQPage");
  });
}

test("hreflang is reciprocal across /, /uk and /us", async ({ page }) => {
  const sets: string[][] = [];
  for (const p of ["/", "/uk", "/us"]) sets.push(attr((await get(page, p)).text, /hreflang="[^"]+" href="([^"]+)"/g).sort());
  expect(sets[1]).toEqual(sets[0]);
  expect(sets[2]).toEqual(sets[0]);
});

test("the FAQ in structured data is the FAQ on the page", async ({ page }) => {
  const html = (await get(page, "/us")).text;
  const faq = jsonLd(html).find((n) => n["@type"] === "FAQPage") as { mainEntity: { name: string }[] };
  await page.goto("/us");
  for (const q of faq.mainEntity) {
    await expect(page.locator("#faq summary").filter({ hasText: q.name })).toHaveCount(1);
  }
});

test("one URL per page: trailing slash and .html redirect, unknown paths are a real 404", async ({ page }) => {
  expect(await firstHop(page, "/uk/")).toEqual({ status: 301, location: "/uk" });
  expect(await firstHop(page, "/us.html")).toEqual({ status: 308, location: "/us" });

  const missing = await get(page, "/this-is-not-a-page");
  expect(missing.status).toBe(404);
  expect(missing.text).toContain('<meta name="robots" content="noindex, follow"');
});

test("app routes get the empty shell, marked noindex", async ({ page }) => {
  const samples = APP_ROUTES.map((r) => r.replace("*", "anything"));
  for (const p of samples) {
    const res = await get(page, p);
    expect(res.status, p).toBe(200);
    const html = res.text;
    expect(html, p).toContain('<div id="root"></div>');
    expect(html, p).toContain('<meta name="robots" content="noindex, follow"');
    expect(html, p).not.toContain('rel="canonical"');
  }
});

test("sitemap.xml lists every indexable page once, with alternates; robots.txt points to it", async ({ page }) => {
  const xml = (await get(page, "/sitemap.xml")).text;
  expect(attr(xml, /<loc>([^<]+)<\/loc>/g).sort()).toEqual(SEO_ROUTES.map((r) => url(r.path)).sort());
  expect(xml.match(/hreflang="x-default"/g)?.length).toBe(3);
  const robots = (await get(page, "/robots.txt")).text;
  expect(robots).toContain("Sitemap: https://am-i-ready.com/sitemap.xml");
});

test("/ is the Dutch landing even after the US one in the same tab (S1.2)", async ({ page }) => {
  await page.goto("/us");
  await expect(page.getByText("Aligned with official US guidance")).toBeVisible();
  await page.goto("/");
  await expect(page.getByText("Aligned with official NL guidance")).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://am-i-ready.com/");
});

test("the app takes over the prerendered page without a flash or layout shift", async ({ page }) => {
  const raw = (await get(page, "/")).text;
  const rawH1 = raw.match(/<h1[^>]*>([^<]+)<\/h1>/)?.[1].replace(/&#x27;/g, "'");
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(rawH1!);
  // The spinner of the lazy routes never replaces the page.
  const cls = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let total = 0;
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
            if (!e.hadRecentInput) total += e.value;
          }
        }).observe({ type: "layout-shift", buffered: true });
        setTimeout(() => resolve(total), 1500);
      }),
  );
  expect(cls).toBeLessThan(0.1);
  // Exactly one set of SEO tags after React has run.
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
});

test("client-side navigation moves canonical and robots with the route", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link", { name: "72-hour kit in the Netherlands (in English)" }).click();
  await expect(page).toHaveURL(/\/72-hour-kit-netherlands-english$/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://am-i-ready.com/72-hour-kit-netherlands-english");
  await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0);
  await page.goto("/start");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
});
