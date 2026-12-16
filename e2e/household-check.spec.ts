import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

// Conversion sprint C4 (docs/BOARD_DECISIONS.md 3.1): /start is eight questions
// (gas and car added for the Red Folder v2), one per screen, with "n / 8" progress, country only, and the answers stay in
// the browser.

const STORAGE_KEY = "amiready.funnel.check.v1";

const continueButton = (page: Page) => page.getByRole("button", { name: /^(Continue|See my supply list)/ });

// C15e: answers are large selectable cards (radio or checkbox) and the two
// counts are − / + steppers that start at a sensible default.
async function choose(page: Page, label: string) {
  await page.getByRole("main").locator("[role=radio], [role=checkbox]").filter({ hasText: new RegExp(`^${label}$`) }).click();
}

const stepperValue = (page: Page, what: string) => page.getByRole("status", { name: what });

test("the landing CTA leads to the eight-question check, which ends on /result", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (request) => {
    const body = request.postData();
    if (body) sent.push(body);
  });

  await page.goto("/");
  await page.getByRole("link", { name: /Start my Red Folder/ }).first().click();
  await expect(page).toHaveURL(/\/start$/);

  const progress = page.getByText(/^\d \/ 8$/);

  // 1. Country, NL by default; no city or postal code anywhere.
  await expect(progress).toHaveText("1 / 8");
  await expect(page.getByRole("heading", { name: "Which country do you live in?" })).toBeVisible();
  await expect(page.getByRole("combobox")).toHaveText("Netherlands");
  await expect(page.getByText(/city|postal/i)).toHaveCount(0);
  await continueButton(page).click();

  // 2. Adults: a stepper that starts at 2 and never goes below 1.
  await expect(progress).toHaveText("2 / 8");
  await expect(stepperValue(page, "adults")).toHaveText("2");
  await page.getByRole("button", { name: "Fewer adults" }).click();
  await expect(page.getByRole("button", { name: "Fewer adults" })).toBeDisabled();
  await page.getByRole("button", { name: "More adults" }).click();
  await expect(stepperValue(page, "adults")).toHaveText("2");
  await continueButton(page).click();

  // 3. Children: starts at 0.
  await expect(progress).toHaveText("3 / 8");
  await expect(stepperValue(page, "children")).toHaveText("0");
  await page.getByRole("button", { name: "More children" }).click();
  await continueButton(page).click();

  // 4. Pets: Continue waits for an answer; "None" excludes the others.
  await expect(progress).toHaveText("4 / 8");
  await expect(continueButton(page)).toBeDisabled();
  await choose(page, "None");
  await choose(page, "Dog");
  await expect(page.getByRole("checkbox", { name: "None" })).toHaveAttribute("aria-checked", "false");
  await choose(page, "Cat");
  await continueButton(page).click();

  // 5. Medication.
  await expect(progress).toHaveText("5 / 8");
  await choose(page, "Yes");
  await continueButton(page).click();

  // 6. Home.
  await expect(progress).toHaveText("6 / 8");
  await choose(page, "Apartment");
  await continueButton(page).click();

  // 7. Gas, then 8. car: yes / no, Continue waits for an answer.
  await expect(progress).toHaveText("7 / 8");
  await expect(page.getByRole("heading", { name: "Is there gas in your home?" })).toBeVisible();
  await expect(continueButton(page)).toBeDisabled();
  await choose(page, "No");
  await continueButton(page).click();
  await expect(progress).toHaveText("8 / 8");
  await expect(page.getByRole("heading", { name: "Does your household have a car?" })).toBeVisible();
  await choose(page, "Yes");
  await expect(continueButton(page)).toHaveText(/See my supply list/);
  await continueButton(page).click();

  await expect(page).toHaveURL(/\/result$/);

  const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), STORAGE_KEY);
  expect(stored).toEqual({ country: "NL", adults: 2, children: 1, pets: ["dog", "cat"], medication: true, home: "apartment", hasGas: false, hasCar: true });

  // Nothing the visitor answered was sent anywhere.
  for (const body of sent) expect(body).not.toMatch(/"adults"|"children"|"medication"|"pets"|"hasGas"|"hasCar"/);
});

test("a reload keeps the answers and resumes at the first unanswered question", async ({ page }) => {
  await page.goto("/start");
  await continueButton(page).click();
  await page.getByRole("button", { name: "More adults" }).click();
  await continueButton(page).click();
  await expect(page.getByText("3 / 8")).toBeVisible();

  await page.reload();
  await expect(page.getByText("3 / 8")).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(stepperValue(page, "adults")).toHaveText("3");
});
