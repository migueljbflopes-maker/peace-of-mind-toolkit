import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

// Conversion sprint C2 (docs/BOARD_DECISIONS.md sections 1, 2 and 5): the nav
// has four items, the landing page has one CTA, the footer lists one tool,
// the switched-off modules cannot be reached, and none of the banned strings
// is on a page a visitor reads before buying.

const BANNED = [
  "peace of mind",
  "Before It's Too Late",
  "Life can change in an instant",
  "Preparedness made simple",
  "global instability",
  "thousands of households",
  "Panic Button",
  "Encrypted Vault",
  "Safe Triggers",
];

/** The one exception (section 3.6): "estate planning" inside this disclaimer only. */
const ESTATE_PLANNING_DISCLAIMER = "Not a will or legal estate planning.";

/** Lines of the page that contain a banned string, case-insensitive. */
function bannedIn(text: string): string[] {
  const found: string[] = [];
  const lower = text.toLowerCase();
  for (const phrase of BANNED) {
    if (lower.includes(phrase.toLowerCase())) found.push(phrase);
  }
  const withoutDisclaimer = lower.split(ESTATE_PLANNING_DISCLAIMER.toLowerCase()).join("");
  if (withoutDisclaimer.includes("estate planning")) found.push("estate planning (outside the disclaimer)");
  return found;
}

const START = "/start"; // src/config/routes.ts FUNNEL_START_PATH

async function navItems(page: Page) {
  const nav = page.getByRole("navigation", { name: "Main" });
  return nav.locator("a").evaluateAll((anchors) =>
    anchors
      .filter((anchor) => (anchor as HTMLElement).offsetParent !== null)
      .map((anchor) => ({ text: (anchor as HTMLElement).innerText.trim(), href: anchor.getAttribute("href") })),
  );
}

test.describe("on a desktop screen", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("the nav is Logo · How it works · What's included · Start my Red Folder", async ({ page }) => {
    await page.goto("/pricing");
    await expect(page.locator("main")).not.toBeEmpty();
    const items = await navItems(page);
    expect(items.map((item) => item.href)).toEqual(["/", "/#how-it-works", "/#pricing", START]);
    expect(items.slice(1).map((item) => item.text)).toEqual(["How it works", "What's included", "Start my Red Folder"]);
  });
});

test("on a phone, the menu holds How it works, What's included and Start my Red Folder, and nothing else", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Toggle menu" }).click();
  const items = await navItems(page);
  expect(items.map((item) => item.href)).toEqual(["/", "/#how-it-works", "/#pricing", START]);
  await expect(page.getByText(/Log in|Unlock Premium|Features|Be Prepared|Preparação|Entrar/)).toHaveCount(0);
});

test("the UK landing page has one call to action, and every button on it leads to the household check", async ({ page }) => {
  await page.goto("/uk");
  const main = page.locator("main");
  const targets = await main.locator("a[href]").evaluateAll((anchors) => anchors.map((a) => a.getAttribute("href")));
  expect([...new Set(targets)]).toEqual([START]);
  await expect(main.getByRole("link", { name: /Panic|Toolkit|Risk Check/i })).toHaveCount(0);
});

test("the footer lists one tool, the 72-hour supply list", async ({ page }) => {
  await page.goto("/");
  const tools = page.locator("footer").locator("h4", { hasText: "Tools" }).locator("xpath=..").locator("a");
  await expect(tools).toHaveCount(1);
  await expect(tools).toHaveText("72-hour supply list");
  await expect(tools).toHaveAttribute("href", START);
});

test("pricing lists the six Red Folder pages and none of the hidden modules", async ({ page }) => {
  await page.goto("/pricing");
  const main = page.locator("main");
  for (const item of ["People", "Contacts", "Plan A / Plan B", "72-hour supply list", "Documents", "House instructions"]) {
    await expect(main.getByText(item, { exact: true })).toBeVisible();
  }
  for (const term of ["Works offline", "No account", "No subscription", "One-time payment"]) {
    await expect(main.getByText(term, { exact: true })).toBeVisible();
  }
  await expect(main.getByText(/Vault|Panic|Backup|AI-assisted|exit routes/i)).toHaveCount(0);
});

test.describe("a switched-off module answers with the not-found page", () => {
  for (const route of ["/panic", "/panic/setup", "/panic/test", "/panic/history", "/premium/vault", "/premium/backup", "/premium/plans/wizard"]) {
    test(route, async ({ page }) => {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1, name: "404" })).toBeVisible();
      expect(new URL(page.url()).pathname).toBe(route);
    });
  }

  test("/library stays live for search engines", async ({ page }) => {
    await page.goto("/library");
    await expect(page.locator("#root")).not.toBeEmpty();
    await expect(page.getByText("Page not found")).toHaveCount(0);
  });
});

test("no banned string on the pages a visitor reads before buying", async ({ page }) => {
  for (const route of ["/", "/pricing"]) {
    await page.goto(route);
    await expect(page.locator("main")).not.toBeEmpty();
    expect(bannedIn(await page.locator("body").innerText()), `on ${route}`).toEqual([]);
  }
});

test("the banned-string check itself: it catches each phrase and allows the disclaimer", () => {
  expect(bannedIn("Get PEACE OF MIND today")).toEqual(["peace of mind"]);
  expect(bannedIn(`Footer. ${ESTATE_PLANNING_DISCLAIMER}`)).toEqual([]);
  expect(bannedIn("We do estate planning.")).toEqual(["estate planning (outside the disclaimer)"]);
});

// Post-launch CRO: "Build free, pay to download". The landing names no
// price and no refund promise; /preview shows the price (src/config/pricing.ts).
// Since Board #3 (2026-12-24) this holds for the UK and the US only: the
// Dutch page sells with its price (e2e/offer-landing.spec.ts).
test("the UK landing page names no price, says it is free to build, and /pricing shows €29, never €49", async ({ page }) => {
  await page.goto("/uk");
  await expect(page.getByText("Free to build and preview. One-time fee only when you download the PDF.")).toBeVisible();
  const included = page.locator("section#pricing");
  await expect(included.getByRole("heading", { level: 2 })).toHaveText("Free to build. One-time fee to download.");
  await expect(included.getByTestId("included-text")).toHaveText(
    "Build and preview your entire Red Folder free — no account, nothing uploaded. One-time payment only when you're ready to download the clean, print-ready PDF. No subscription.",
  );
  await expect(included.getByRole("listitem")).toHaveCount(3 + 8);
  await expect(page.getByText("What exactly do I get?")).toBeAttached();
  const body = await page.locator("body").innerText();
  expect(body).not.toMatch(/[€£]\s?\d/);
  expect(body).not.toMatch(/no questions|14-day refund/i);

  // The nav's "What's included" item lands on that block.
  await page.goto("/uk#pricing");
  await expect(included).toBeInViewport();

  await page.goto("/pricing?m=nl");
  await expect(page.locator("main").getByText("€29", { exact: true })).toBeVisible();
  expect(await page.locator("body").innerText()).not.toMatch(/€\s?49|49\s?€/);
});
