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
  await expect(panel(page).getByRole("listitem")).toHaveCount(8);
});

test("/start on a phone: one live line instead of the panel", async ({ page }) => {
  await page.goto("/start");
  await next(page).click();
  await next(page).click();
  await page.getByRole("button", { name: "More children" }).click();
  await page.getByRole("button", { name: "More children" }).click();
  await expect(page.getByText("Live: 36 L · Red Folder · Saved locally")).toBeVisible();
  await expect(panel(page)).toBeHidden();
});

test("/folder: the live panel shows what is typed, and the badge says it stays on the device", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.addInitScript((check) => localStorage.setItem("amiready.funnel.check.v1", check), JSON.stringify(CHECK));
  await page.goto("/folder");
  await expect(page.getByRole("main").getByText("Stored only on this device · none of it is sent")).toBeVisible();
  await expect(panel(page)).toContainText("3 of 8 sections with your answers");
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

test("/folder on a phone: one live line with the pages ready", async ({ page }) => {
  await page.addInitScript((check) => localStorage.setItem("amiready.funnel.check.v1", check), JSON.stringify(CHECK));
  await page.goto("/folder");
  await expect(page.getByText("Live: 3/8 sections · Saved locally")).toBeVisible();
  await page.getByRole("group", { name: "Person 1" }).getByLabel("Full name").fill("Anna Jansen");
  await expect(page.getByText("Live: 4/8 sections · Saved locally")).toBeVisible();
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

  await page.goto("/us?angle=<script>");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your family's emergency plan, on paper, in 10 minutes.");
  await page.goto("/us?angle=gov");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your family's emergency plan, on paper, in 10 minutes.");
});
