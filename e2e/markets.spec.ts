import { test, expect } from "./fixtures";

// Conversion sprint C9b: one English funnel, three markets. The market comes
// from /uk, /us or ?m=, is kept for the visit, and sets the price, the
// default country, the water unit and the official source.

const CHECK = { adults: 2, children: 2, pets: ["none"], medication: false, home: "house" };

test("/uk shows the pound price and keeps the UK through /start and /result", async ({ page }) => {
  await page.goto("/uk");
  await expect(page.getByText("You only pay (£25, once)")).toBeVisible();
  await expect(page.getByText("€29")).toHaveCount(0);

  await page.goto("/start");
  await expect(page.getByRole("combobox")).toContainText("United Kingdom");

  await page.evaluate((check) => localStorage.setItem("amiready.funnel.check.v1", JSON.stringify({ ...check, country: "GB" })), CHECK);
  await page.goto("/result");
  await expect(page.getByTestId("sized-lines")).toContainText("36 litres (3 L × 4 people × 3 days)");
  await expect(page.getByRole("link", { name: "UK Government: Be ready for emergencies" })).toBeVisible();
  await expect(page.getByTestId("sources")).toContainText("3 litres of drinking water per person per day");
});

test("/us sizes water in gallons, cites Ready.gov and prices in dollars", async ({ page }) => {
  await page.goto("/us");
  await expect(page.getByText("You only pay ($29, once)")).toBeVisible();

  await page.goto("/start");
  await expect(page.getByRole("combobox")).toContainText("United States");

  await page.evaluate((check) => localStorage.setItem("amiready.funnel.check.v1", JSON.stringify({ ...check, country: "US" })), CHECK);
  await page.goto("/result");
  await expect(page.getByTestId("sized-lines")).toContainText("12 gallons (1 gal × 4 people × 3 days)");
  await expect(page.getByTestId("sized-lines")).not.toContainText("litres");
  await expect(page.getByRole("link", { name: "Ready.gov: Build a Kit" })).toHaveAttribute("href", "https://www.ready.gov/kit");
  await expect(page.getByTestId("base-lines")).toContainText("A manual can opener");

  await page.evaluate(() =>
    localStorage.setItem(
      "amiready.funnel.folder.v1",
      JSON.stringify({ people: [{ name: "John Smith" }], localContacts: [{}, {}, {}], outOfAreaContact: {}, plans: {}, documents: {}, house: {} }),
    ),
  );
  await page.goto("/preview");
  await expect(page.getByRole("button", { name: "Download my Red Folder — $29" })).toBeVisible();
});

test("?m=uk on an ad link to /start sets the market without the landing page", async ({ page }) => {
  await page.goto("/start?m=uk&utm_source=test");
  await expect(page.getByRole("combobox")).toContainText("United Kingdom");
});

test("/ stays the Netherlands for a new visitor", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("You only pay (€29, once)")).toBeVisible();
  await page.goto("/start");
  await expect(page.getByRole("combobox")).toContainText("Netherlands");
});

test("the optional home address is saved on this device with the folder", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "amiready.funnel.check.v1",
      JSON.stringify({ country: "NL", adults: 1, children: 0, pets: ["none"], medication: false, home: "house" }),
    ),
  );
  await page.goto("/folder");
  const address = page.getByLabel("Home address (optional)");
  await expect(address).toBeVisible();
  await expect(page.getByText("For whoever calls 112 for you. Saved on this device only")).toBeVisible();
  await address.fill("Lindengracht 42, Amsterdam");
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("amiready.funnel.folder.v1") ?? "{}").homeAddress))
    .toBe("Lindengracht 42, Amsterdam");
});
