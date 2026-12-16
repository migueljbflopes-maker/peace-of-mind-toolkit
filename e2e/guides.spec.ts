import { test, expect } from "./fixtures";
import { GUIDE_META as GUIDES } from "../src/funnel/copy/guides/meta";
import { PRINTABLES } from "../src/funnel/copy/guides/paths";
import { bannedIn } from "../src/funnel/copy/guides/banned";

// SEO_MASTERPLAN Sprint 2 (S2.1 to S2.11): the 7 pillar guides as a reader
// gets them. Head, structured data and sitemap are in e2e/seo.spec.ts, which
// reads every route of src/seo/routes.ts, guides included.

for (const guide of GUIDES) {
  test(`${guide.path}: one H1, the FAQ, no banned phrase, one call to action with UTMs`, async ({ page }) => {
    await page.goto(guide.path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(guide.h1);
    await expect(page.locator("#faq summary")).toHaveCount(guide.faq.length);
    const main = page.locator("main");
    expect(bannedIn(await main.innerText())).toEqual([]);

    const market = guide.market ?? "nl";
    const starts = await main.locator("a[href^='/start']").evaluateAll((a) => a.map((x) => x.getAttribute("href")));
    expect(starts).toHaveLength(1);
    const href = new URL(starts[0]!, "https://am-i-ready.com");
    expect(Object.fromEntries(href.searchParams)).toEqual({
      m: market,
      utm_source: "am-i-ready",
      utm_medium: "guide",
      utm_campaign: guide.slug,
    });
    // No horizontal scroll on a phone (docs/DESIGN_SYSTEM.md 6): wide tables scroll inside their box.
    await page.setViewportSize({ width: 375, height: 812 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    // Nav stays minimal: no guide in it.
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: guide.label })).toHaveCount(0);
  });
}

test("the call to action sends guide_cta_click with the slug and the market, then opens /start", async ({ page }) => {
  const guide = GUIDES.find((g) => g.market === "uk")!;
  await page.goto(guide.path);
  await page.evaluate(() => {
    (window as unknown as { tracked: unknown[] }).tracked = [];
    window.addEventListener("amiready:track", (e) => (window as unknown as { tracked: unknown[] }).tracked.push((e as CustomEvent).detail));
  });
  await page.getByTestId("guide-cta").getByRole("link").click();
  await expect(page).toHaveURL(/\/start\?m=uk&utm_source=am-i-ready&utm_medium=guide&utm_campaign=/);
  const tracked = await page.evaluate(() => (window as unknown as { tracked: { event: string; props: Record<string, string> }[] }).tracked);
  expect(tracked).toContainEqual({ event: "guide_cta_click", props: { slug: guide.slug, market: "uk" } });
});

test("a cross-market guide follows the visitor's market: example family and /start", async ({ page }) => {
  const guide = GUIDES.find((g) => g.path === "/guides/ice-card")!;
  await page.goto("/us");
  // The landing remembers its market for the rest of the visit, after it renders.
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("amiready.funnel.market.v1"))).toBe("us");
  await page.goto(guide.path);
  await expect(page.getByRole("img", { name: /Smith family/ }).first()).toBeVisible();
  await expect(page.getByTestId("guide-cta").getByRole("link")).toHaveAttribute("href", /^\/start\?m=us&/);
});

test("the free printables download as PDFs, no email asked (D2)", async ({ page }) => {
  await page.goto("/guides/fridge-emergency-sheet");
  const box = page.getByTestId("printable-fridge-sheet");
  await expect(box.getByRole("textbox")).toHaveCount(0);
  await expect(box.getByRole("link", { name: "Download A4 (PDF)" })).toHaveAttribute("href", PRINTABLES["fridge-sheet"].a4);
  for (const p of Object.values(PRINTABLES)) {
    for (const file of [p.a4, p.letter]) {
      const res = await page.evaluate(async (f) => {
        const r = await fetch(f, { cache: "no-store" });
        const head = new Uint8Array(await r.arrayBuffer()).slice(0, 5);
        return { status: r.status, type: r.headers.get("content-type"), magic: String.fromCharCode(...head) };
      }, file);
      expect(res, file).toMatchObject({ status: 200, magic: "%PDF-" });
    }
  }
});

test("each landing shows a quiet line of its market's guides before the footer (S2.9)", async ({ page }) => {
  for (const [path, first] of [
    ["/", "/72-hour-kit-netherlands-english"],
    ["/uk", "/uk/guides/household-emergency-plan"],
    ["/us", "/us/guides/emergency-binder"],
  ] as const) {
    await page.goto(path);
    const line = page.getByTestId("landing-guides");
    const hrefs = await line.locator("a").evaluateAll((a) => a.map((x) => x.getAttribute("href")));
    expect(hrefs).toHaveLength(4);
    expect(hrefs[0]).toBe(first);
  }
});
