import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

// C15e: the wizard's live panel (desktop) and live bar (phone), the tap
// controls, and the banner message match (?angle=) on the landings.

const DESKTOP = { width: 1440, height: 900 };
const CHECK = { country: "NL", adults: 2, children: 1, pets: ["none"], medication: true, home: "house", hasGas: true, hasCar: false };

const panel = (page: Page) => page.getByRole("complementary", { name: "Your Red Folder — Live" });
const next = (page: Page) => page.getByRole("button", { name: /^(Continue|See my supply list)/ });

test("/start on a desktop: the live panel recalculates water and meals as the stepper moves", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto("/start");
  await expect(panel(page)).toBeVisible();
  await expect(panel(page)).toContainText("Household—");
  await next(page).click();
  // Adults default to 2: 2 people × 3 L × 3 days.
  await expect(panel(page)).toContainText("Drinking water, 3 days18 L");
  await next(page).click();
  await page.getByRole("button", { name: "More children" }).click();
  await page.getByRole("button", { name: "More children" }).click();
  await expect(panel(page)).toContainText("Household4 people");
  await expect(panel(page)).toContainText("Drinking water, 3 days36 L");
  await expect(panel(page)).toContainText("Meals, 3 days36");
  // Value showcase: what the answers have added, each line printed by the PDF (unlocks.test.ts).
  await expect(panel(page).getByRole("list", { name: "Built from your answers" }).getByRole("listitem")).toHaveText([
    "Calculated: 36 L water · 36 meals · €200 cash",
    "Dutch & English responder sheet and door sign",
    "Children: school pick-up & school-bag ICE cards",
  ]);
});

test("/start on a phone: one live line naming the latest unlock; a tap shows them all, and Continue stays on screen", async ({ page }) => {
  await page.goto("/start");
  await next(page).click();
  await expect(page.getByText("Live: 18 L · 18 meals · Saved locally")).toBeVisible();
  await next(page).click();
  const bar = page.getByTestId("live-bar");
  const height = (await bar.boundingBox())!.height;
  await page.getByRole("button", { name: "More children" }).click();
  await expect(page.getByText("Live: + Children section · Saved locally")).toBeVisible();
  // The line changes its words, never its size.
  expect((await bar.boundingBox())!.height).toBe(height);
  await expect(panel(page)).toBeHidden();

  await bar.locator("summary").click();
  await expect(bar.getByRole("list", { name: "Built from your answers" }).getByRole("listitem")).toHaveText([
    "Calculated: 27 L water · 27 meals · €170 cash",
    "Dutch & English responder sheet and door sign",
    "Children: school pick-up & school-bag ICE cards",
  ]);
  await expect(next(page)).toBeInViewport();
});

test("/folder: the live panel shows what is typed, and the badge says it stays on the device", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.addInitScript((check) => localStorage.setItem("amiready.funnel.check.v1", check), JSON.stringify(CHECK));
  await page.goto("/folder");
  await expect(page.getByRole("main").getByText("Stored only on this device · none of it is sent")).toBeVisible();
  await expect(panel(page)).toContainText("3 of 8 sections with your answers");
  // The real page total, counted on this device by the PDF code once the page is idle.
  await expect(panel(page).getByTestId("live-pages")).toHaveText(/^1\d tailored pages ready$/);
  await expect(panel(page).getByRole("list", { name: "Built from your answers" })).toContainText("Gas leak & shut-off steps");
  const anna = page.getByRole("group", { name: "Person 1" });
  await anna.getByLabel("Full name").fill("Anna Jansen");
  await anna.getByLabel("Allergies").fill("Penicillin");
  await expect(panel(page)).toContainText("The Jansen household");
  await expect(panel(page)).toContainText("Anna: Penicillin");
  await expect(panel(page)).toContainText("4 of 8 sections with your answers");
  await page.getByRole("button", { name: "Next section" }).click();
  await expect(page.getByRole("main").getByText("Stored only on this device · none of it is sent")).toBeVisible();
  await page.getByRole("group", { name: "Out-of-area contact" }).getByLabel("Phone").fill("+31 6 1234 5678");
  await expect(panel(page)).toContainText("+31 6 1234 5678");
});

test("/folder on a phone: one live line with the real page total and the sections ready", async ({ page }) => {
  await page.addInitScript((check) => localStorage.setItem("amiready.funnel.check.v1", check), JSON.stringify(CHECK));
  await page.goto("/folder");
  await expect(page.getByText(/^Live: 1\d pages · 3\/8 sections · Saved locally$/)).toBeVisible();
  await page.getByRole("group", { name: "Person 1" }).getByLabel("Full name").fill("Anna Jansen");
  await expect(page.getByText(/^Live: 1\d pages · 4\/8 sections · Saved locally$/)).toBeVisible();
});

async function recordEvents(page: Page) {
  await page.addInitScript(() => {
    window.addEventListener("amiready:track", (e) => {
      const list = JSON.parse(sessionStorage.getItem("angle.events") ?? "[]");
      list.push((e as CustomEvent).detail);
      sessionStorage.setItem("angle.events", JSON.stringify(list));
    });
  });
}
const events = (page: Page): Promise<{ event: string; props: Record<string, string | number> }[]> =>
  page.evaluate(() => JSON.parse(sessionStorage.getItem("angle.events") ?? "[]"));

test("?angle=fridge leads with the fridge sheet, and later funnel events carry the angle", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await recordEvents(page);
  await page.goto("/?angle=fridge");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The one sheet on your fridge that tells anyone what to do.");
  await expect(page.getByRole("img", { name: /The fridge sheet of the Red Folder/ }).locator("visible=true")).toHaveAttribute("src", "/mockup/page-7-hero.webp");
  await page.locator("main").getByRole("link", { name: /Start my Red Folder/ }).first().click();
  await expect(page).toHaveURL(/\/start$/);
  await expect(page.getByRole("heading", { name: "Which country do you live in?" })).toBeVisible();
  const seen = await events(page);
  expect(seen.find((e) => e.event === "landing_view")?.props).toMatchObject({ angle: "fridge", market: "nl" });
  expect(seen.find((e) => e.event === "check_started")?.props).toMatchObject({ angle: "fridge", market: "nl" });
});

test("?angle=blackout on /uk and ?angle=kit on /us change the hero; anything else keeps the default", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto("/uk?angle=blackout");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("When the phone is dead, the plan is on paper.");
  await expect(page.locator("main")).toContainText("72-hour supply list in litres");

  await page.goto("/us?angle=kit");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your family's complete emergency kit, printed in 10 minutes.");
  const sheet = page.getByRole("figure", { name: /The printable sections/ }).locator("visible=true");
  await expect(sheet.getByRole("img")).toHaveCount(8);

  // The hero repeats the ad's own headline (Meta campaign, December 2026).
  await page.goto("/?angle=hackers");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hackers lock the cloud. Not paper.");

  await page.goto("/us?angle=<script>");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your family's emergency plan, on paper, in 10 minutes.");
  await page.goto("/us?angle=gov");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your family's emergency plan, on paper, in 10 minutes.");
});

test.describe("the live bar on a 375 px phone", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  /** The bar's visible line is shown whole: nothing cut off, no sideways scroll. */
  async function expectWhole(page: Page) {
    const bar = page.getByTestId("live-bar");
    const cut = await bar.locator("summary span:not(.sr-only)").evaluateAll((spans) =>
      spans.filter((s) => s.getClientRects().length > 0 && s.scrollWidth > s.clientWidth + 0.5).map((s) => s.textContent),
    );
    expect(cut).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  }

  test("/folder: the page total, the sections and the saved state fit on one line", async ({ page }) => {
    await page.addInitScript((check) => localStorage.setItem("amiready.funnel.check.v1", check), JSON.stringify(CHECK));
    await page.goto("/folder");
    await expect(page.getByText(/^1\d pages · 3\/8 sections · Saved$/)).toBeVisible();
    await expectWhole(page);
  });

  test("/start: the longest unlock and the saved state fit on one line", async ({ page }) => {
    await page.goto("/start");
    await next(page).click();
    await expect(page.getByText("+ Dutch & English sheets · Saved", { exact: true }).or(page.getByText("18 L · 18 meals · Saved", { exact: true }))).toBeVisible();
    await expectWhole(page);
    await next(page).click();
    await page.getByRole("button", { name: "More children" }).click();
    await expect(page.getByText("+ Children section · Saved", { exact: true })).toBeVisible();
    await expectWhole(page);
  });
});
