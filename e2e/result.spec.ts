import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

// Conversion sprint C5 (docs/BOARD_DECISIONS.md 3.2): /result is free, sized
// to the household, shows three gaps and leads to the builder. The optional
// email sends only email, country and household size (docs/data-inventory.md).

const STORAGE_KEY = "amiready.funnel.check.v1";

async function withCheck(page: Page, check: object) {
  await page.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    [STORAGE_KEY, JSON.stringify(check)] as const,
  );
}

const FAMILY = { country: "NL", adults: 2, children: 2, pets: ["dog"], medication: true, home: "apartment", hasGas: true, hasCar: false };

test("the list is sized to the household, with no email asked first", async ({ page }) => {
  await withCheck(page, FAMILY);
  await page.goto("/result");

  await expect(page.getByRole("heading", { name: "Your 72-hour supply list" })).toBeVisible();
  await expect(page.getByText("Sized for 4 people in Netherlands.")).toBeVisible();
  const sized = page.getByTestId("sized-lines");
  await expect(sized).toContainText("36 litres (3 L × 4 people × 3 days)");
  await expect(sized).toContainText("36 meals (3 a day × 4 people × 3 days)");
  await expect(sized).toContainText("Food and water for your dog for 3 days");
  await expect(sized).toContainText("At least 3 days of every medication");
  await expect(page.getByRole("link", { name: /Government of the Netherlands/ })).toHaveAttribute(
    "href",
    "https://www.government.nl/documents/question-and-answer/the-emergency-kit",
  );

  // Only the 72 hours and the 3 L of water are credited to the official source.
  await expect(page.getByTestId("sources")).toContainText("3 litres of water per person per day");
  await expect(page.getByTestId("sources")).toContainText("The number of meals (3 a day per person) is our practical estimate");

  const gaps = page.getByTestId("gaps").locator("li");
  await expect(gaps).toHaveCount(3);
  await expect(gaps.nth(2)).toContainText("Medication list missing");

  await page.getByRole("link", { name: /Fill in your Red Folder \(10 min\)/ }).click();
  await expect(page).toHaveURL(/\/folder$/);
});

test("without a finished check, /result sends the visitor to /start", async ({ page }) => {
  await page.goto("/result");
  await expect(page).toHaveURL(/\/start$/);
});

test("the optional email sends email, country, household size and market, and nothing else", async ({ page }) => {
  await withCheck(page, FAMILY);
  const bodies: unknown[] = [];
  await page.route("**/functions/v1/send-supply-list", async (route) => {
    bodies.push(route.request().postDataJSON());
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, sent: true }) });
  });
  await page.goto("/result");

  await page.getByLabel(/Email me this supply list/).fill("not an email");
  await page.getByRole("button", { name: "Email me this list" }).click();
  await expect(page.getByRole("alert")).toHaveText("Please enter a valid email address.");
  expect(bodies).toEqual([]);

  await page.getByLabel(/Email me this supply list/).fill("jansen@example.nl");
  await page.getByRole("button", { name: "Email me this list" }).click();
  await expect(page.getByRole("status")).toHaveText("We've emailed this list to jansen@example.nl. Check your inbox, and the spam folder.");
  expect(bodies).toEqual([{ email: "jansen@example.nl", country: "NL", householdSize: 4, market: "nl" }]);
});

test("when the email could not be sent, the page says so instead of 'emailed'", async ({ page }) => {
  await withCheck(page, FAMILY);
  await page.route("**/functions/v1/send-supply-list", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, sent: false, reason: "unavailable" }) }),
  );
  await page.goto("/result");
  await page.getByLabel(/Email me this supply list/).fill("jansen@example.nl");
  await page.getByRole("button", { name: "Email me this list" }).click();
  await expect(page.getByRole("status")).toHaveText("We saved jansen@example.nl, but the email could not be sent right now. Print the list above to keep it.");
});

test("a repeat within 24 hours of an accepted send says it was already emailed", async ({ page }) => {
  await withCheck(page, FAMILY);
  await page.route("**/functions/v1/send-supply-list", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, sent: false, reason: "recent" }) }),
  );
  await page.goto("/result");
  await page.getByLabel(/Email me this supply list/).fill("jansen@example.nl");
  await page.getByRole("button", { name: "Email me this list" }).click();
  await expect(page.getByRole("status")).toHaveText("We already emailed this list to jansen@example.nl in the last 24 hours. Check your inbox, and the spam folder.");
});

test("a failed save says so and keeps the form", async ({ page }) => {
  await withCheck(page, FAMILY);
  await page.route("**/functions/v1/send-supply-list", (route) => route.fulfill({ status: 500, body: "{}" }));
  await page.goto("/result");
  await page.getByLabel(/Email me this supply list/).fill("jansen@example.nl");
  await page.getByRole("button", { name: "Email me this list" }).click();
  await expect(page.getByRole("alert")).toHaveText("That didn't go through. Please try again.");
  await expect(page.getByRole("status")).toHaveCount(0);
});
