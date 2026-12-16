import { test, expect } from "./fixtures";

// C14 (BOARD_DECISIONS 3.6 and 3.7): the /continuity fake door with its
// waitlist, and the Dutch 72-hour kit page. No payment, one call to action.

const WAITLIST = "**/rest/v1/waitlist*";

test("/continuity: the offer, the mandatory disclaimer, and a reserve button that charges nothing", async ({ page }) => {
  const stripe: string[] = [];
  page.on("request", (r) => /stripe|checkout/i.test(r.url()) && stripe.push(r.url()));
  await page.goto("/continuity");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("If something happens to you, would your family know where everything is?");
  await expect(page.getByText("Not a will or legal estate planning.")).toBeVisible();
  const body = (await page.locator("body").innerText()).toLowerCase();
  expect(body).not.toContain("guarantee");
  expect(body).not.toContain("peace of mind");
  expect(body.split("not a will or legal estate planning.").join("")).not.toContain("estate planning");
  // Not in the nav.
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: /continuity|current/i })).toHaveCount(0);

  await page.getByRole("link", { name: "Reserve founder price — €49/year" }).click();
  await expect(page).toHaveURL(/\/continuity\/waitlist$/);
  await expect(page.getByText("Not live yet. Leave your email and we'll tell you when it is. No charge.")).toBeVisible();
  expect(stripe).toEqual([]);
});

test("/continuity/waitlist stores only the email and the source", async ({ page }) => {
  const bodies: unknown[] = [];
  await page.route(WAITLIST, async (route) => {
    bodies.push(route.request().postDataJSON());
    await route.fulfill({ status: 201, body: "" });
  });
  await page.goto("/continuity/waitlist");
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByRole("button", { name: "Tell me when it's live" }).click();
  await expect(page.getByRole("alert")).toHaveText("Please enter a valid email address.");
  expect(bodies).toEqual([]);

  await page.getByLabel("Email").fill("anna@example.com");
  await page.getByRole("button", { name: "Tell me when it's live" }).click();
  await expect(page.getByRole("status")).toHaveText("Thanks. We'll email anna@example.com when it's live. Nothing was charged.");
  expect(bodies).toEqual([{ email: "anna@example.com", source: "continuity" }]);
});

test("/continuity/waitlist says so when the email was not saved", async ({ page }) => {
  await page.route(WAITLIST, (route) => route.fulfill({ status: 500, json: { message: "down" } }));
  await page.goto("/continuity/waitlist");
  await page.getByLabel("Email").fill("anna@example.com");
  await page.getByRole("button", { name: "Tell me when it's live" }).click();
  await expect(page.getByRole("alert")).toHaveText("That didn't save. Check your connection and try again.");
  await expect(page.getByRole("status")).toHaveCount(0);
});

test("/72-hour-kit-netherlands-english: the official list in English, its sources, and one call to action (S2.2)", async ({ page }) => {
  await page.goto("/72-hour-kit-netherlands-english");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The Dutch 72-hour emergency kit (noodpakket), in English");
  const main = page.locator("main");
  // The water table multiplies the official rule only: 3 litres a day.
  await expect(main.getByRole("table").first().getByRole("row", { name: /^4 12 litres 36 litres$/ })).toBeVisible();
  const starts = await main.locator("a[href^='/start']").evaluateAll((a) => a.map((x) => x.getAttribute("href")));
  expect(starts).toEqual(["/start?m=nl&utm_source=am-i-ready&utm_medium=guide&utm_campaign=72-hour-kit-netherlands-english"]);
  await expect(main.getByRole("link", { name: "Size the list for my household" })).toHaveAttribute("href", starts[0]!);
  const sources = page.locator("main section").last();
  const external = await sources.locator("a[href^='http']").evaluateAll((a) => a.map((x) => new URL(x.getAttribute("href")!).hostname));
  expect(external.length).toBeGreaterThan(0);
  expect(external.every((h) => ["www.government.nl", "english.denkvooruit.nl"].includes(h))).toBe(true);
});

test("the footer links to the market's guides and the continuity page (S2.9)", async ({ page }) => {
  await page.goto("/");
  const footer = page.locator("footer");
  await expect(footer.getByRole("link", { name: "72-hour kit in the Netherlands (in English)" })).toHaveAttribute("href", "/72-hour-kit-netherlands-english");
  await expect(footer.getByRole("link", { name: "Keeping your folder current" })).toHaveAttribute("href", "/continuity");
  await page.goto("/us");
  await expect(page.locator("footer").getByRole("link", { name: "Family emergency binder" })).toHaveAttribute("href", "/us/guides/emergency-binder");
  await expect(page.locator("footer").getByRole("link", { name: "72-hour kit in the Netherlands (in English)" })).toHaveCount(0);
});
