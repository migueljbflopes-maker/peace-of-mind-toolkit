import { test, expect } from "./fixtures";

// The withdrawal function (Directive 2011/83/EU art. 11a): reachable from
// every footer, a statement, a separate confirmation, then what was received.
const FN = "**/functions/v1/withdraw-purchase";
const json = (status: number, body: unknown) => ({ status, contentType: "application/json", body: JSON.stringify(body) });

test("from the footer to a confirmed withdrawal: nothing is sent before Confirm withdrawal", async ({ page }) => {
  const bodies: unknown[] = [];
  await page.route(FN, (route) => {
    bodies.push(route.request().postDataJSON());
    return route.fulfill(json(200, { ok: true, submitted: "25 December 2026, 10:05 (Dutch time)", confirmationSent: true }));
  });
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/");
  await page.locator("footer").getByRole("link", { name: "Withdraw from contract here" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Withdraw from contract here");

  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("alert")).toHaveText("Please enter your name in letters, for example J. de Boer.");
  await page.getByLabel("Your name").fill("J. de Boer");
  await page.getByLabel("The email address you paid with").fill("nope");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("alert")).toHaveText("Please enter a valid email address.");
  await page.getByLabel("The email address you paid with").fill("anna@example.nl");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByTestId("withdraw-statement")).toContainText("I withdraw from my contract");
  await expect(page.getByTestId("withdraw-statement")).toContainText("anna@example.nl");
  expect(bodies).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Confirm withdrawal" }).click();
  await expect(page.getByRole("heading", { name: "We received your withdrawal." })).toBeFocused();
  await expect(page.getByText("Sent on 25 December 2026, 10:05 (Dutch time).")).toBeVisible();
  await expect(page.getByText("We've emailed a confirmation to anna@example.nl.", { exact: false })).toBeVisible();
  expect(bodies).toEqual([{ name: "J. de Boer", email: "anna@example.nl" }]);
});

test("a withdrawal that did not arrive is never shown as received", async ({ page }) => {
  let status = 502;
  await page.route(FN, (route) =>
    route.fulfill(status === 502 ? json(502, { ok: false, error: "unavailable" }) : json(200, { ok: true, submitted: "25 December 2026, 10:05 (Dutch time)", confirmationSent: false })),
  );
  await page.goto("/withdraw");
  await page.getByLabel("Your name").fill("Anna");
  await page.getByLabel("The email address you paid with").fill("anna@example.nl");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Confirm withdrawal" }).click();
  await expect(page.getByRole("alert")).toContainText("Your withdrawal was not received.");
  await expect(page.getByText("We received your withdrawal.")).toHaveCount(0);
  // Received, but the confirmation email was refused: the page says that too.
  status = 200;
  await page.getByRole("button", { name: "Confirm withdrawal" }).click();
  await expect(page.getByRole("heading", { name: "We received your withdrawal." })).toBeVisible();
  await expect(page.getByText("The confirmation email could not be sent.", { exact: false })).toBeVisible();
});

test("the page a buyer lands on after paying links to it, whatever the purchase check says", async ({ page }) => {
  await page.route("**/functions/v1/verify-purchase", (route) => route.fulfill(json(400, { ok: false, error: "not_unlocked" })));
  await page.goto(`/unlock?token=${"T".repeat(43)}`);
  await page.getByRole("link", { name: "Withdraw from contract here" }).click();
  await expect(page).toHaveURL(/\/withdraw$/);
});
