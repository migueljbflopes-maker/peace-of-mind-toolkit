import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

// Board #3 (2026-12-24): the Dutch landing shows the household's 72-hour
// numbers with two taps, then sells the Red Folder with its price on the same
// page. The buyer can print it blank straight after paying. The servers are
// stood in for.

const CHECK_KEY = "amiready.funnel.check.v1";
const TOKEN = "T".repeat(43);

const json = (body: unknown) => ({ status: 200, contentType: "application/json", body: JSON.stringify(body) });

async function recordEvents(page: Page) {
  await page.addInitScript(() => {
    window.addEventListener("amiready:track", (e) => {
      const list = JSON.parse(sessionStorage.getItem("offer.events") ?? "[]");
      list.push((e as CustomEvent).detail);
      sessionStorage.setItem("offer.events", JSON.stringify(list));
    });
  });
}
const events = (page: Page): Promise<{ event: string; props: Record<string, string> }[]> =>
  page.evaluate(() => JSON.parse(sessionStorage.getItem("offer.events") ?? "[]"));

test("the hero sizes water, meals and cash for the household, and opens the free list in place", async ({ page }) => {
  await recordEvents(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("When the network goes down, paper still works.");
  const figures = page.getByTestId("figures");
  await expect(figures).toHaveText("18 litres18 meals€140 cash");
  await page.getByRole("button", { name: "More children" }).click();
  await expect(figures).toHaveText("27 litres27 meals€170 cash");
  // Nothing is kept until the visitor asks for the list.
  expect(await page.evaluate((k) => localStorage.getItem(k), CHECK_KEY)).toBeNull();

  await page.getByRole("button", { name: "Show my full list, free" }).click();
  await expect(page.getByRole("heading", { name: "Your 72-hour list" })).toBeInViewport();
  await expect(page.getByTestId("offer-list")).toContainText("27 litres (3 L × 3 people × 3 days)");
  await expect(page.getByTestId("offer-list")).toContainText("€170, in small notes and coins");
  expect(JSON.parse((await page.evaluate((k) => localStorage.getItem(k), CHECK_KEY))!)).toMatchObject({ adults: 2, children: 1 });

  // The counts never reach analytics.
  const seen = await events(page);
  expect(seen.map((e) => e.event)).toEqual(["landing_view", "list_opened"]);
  expect(seen[1].props).toEqual({ market: "nl" });

  // The household check goes on where the hero left off, and counts as started.
  await page.getByRole("link", { name: /Rather fill it in first/ }).click();
  await expect(page.getByRole("heading", { name: "Do you have pets?" })).toBeVisible();
  expect((await events(page)).filter((e) => e.event === "check_started")).toHaveLength(1);
});

test("the list can be emailed: only the email, the country, the household size and the market are sent", async ({ page }) => {
  let sent: unknown;
  await page.route("**/functions/v1/send-supply-list", (route) => {
    sent = route.request().postDataJSON();
    return route.fulfill(json({ ok: true, sent: true }));
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Show my full list, free" }).click();
  await page.getByLabel("Not today? Keep the list.").fill("nope");
  await page.getByRole("button", { name: "Email me this list" }).click();
  await expect(page.getByRole("alert")).toHaveText("Please enter a valid email address.");
  await page.getByLabel("Not today? Keep the list.").fill("offer@example.nl");
  await page.getByRole("button", { name: "Email me this list" }).click();
  await expect(page.getByText(/We've emailed this list to offer@example.nl/)).toBeVisible();
  expect(sent).toEqual({ email: "offer@example.nl", country: "NL", householdSize: 2, market: "nl" });
});

test("pay first: price, consent, Stripe, then the blank PDF for this household or the free way to fill it in", async ({ page }) => {
  await recordEvents(page);
  const bodies: unknown[] = [];
  await page.route("**/functions/v1/create-red-folder-checkout", (route) => {
    bodies.push(route.request().postDataJSON());
    return route.fulfill(json({ url: "https://checkout.stripe.com/c/pay/cs_test_offer00000001" }));
  });
  await page.route("https://checkout.stripe.com/**", (route) => {
    const back = `${new URL(page.url()).origin}/success?session_id=cs_test_offer00000001&m=nl`;
    return route.fulfill({ status: 200, contentType: "text/html", body: `<script>location.replace(${JSON.stringify(back)})</script>` });
  });
  const now = Date.now();
  const paid = {
    ok: true, purchaseId: "p-offer", market: "nl", unlockToken: TOKEN, receiptSent: true, canEdit: true,
    paidAt: new Date(now).toISOString(), editableUntil: new Date(now + 30 * 864e5).toISOString(),
  };
  await page.route("**/functions/v1/verify-purchase", (route) => route.fulfill(json(paid)));

  await page.goto("/");
  const box = page.getByTestId("buy-box");
  await expect(box).toContainText("€29");
  await expect(box).toContainText("Not for you? Email welcome@am-i-ready.com within 14 days for a full refund. No reason needed.");
  await box.getByRole("button", { name: "Get the Red Folder: €29" }).click();
  await expect(box.getByRole("alert")).toHaveText("Tick the box above to continue to payment.");
  expect(bodies).toEqual([]);
  await box.getByRole("checkbox", { name: /delivered immediately/ }).check();
  await box.getByRole("button", { name: "Get the Red Folder: €29" }).click();

  await expect(page.getByRole("heading", { name: "Payment received. Your Red Folder is unlocked." })).toBeVisible();
  expect(bodies).toHaveLength(1);
  expect(bodies[0]).toMatchObject({ market: "nl", amount: 29, currency: "EUR", consent: true, from: "landing" });
  expect(Object.keys(bodies[0] as object).sort()).toEqual(["amount", "attribution", "consent", "currency", "from", "market"]);

  // The builder needs the check first: its edit link waits until there are answers.
  await expect(page.getByText("Edit details & regenerate PDF")).toHaveCount(0);

  // Blank, now.
  await page.getByRole("button", { name: "More children" }).click();
  const link = page.getByRole("link", { name: "Download the blank Red Folder (PDF)" });
  await expect(link).toBeVisible({ timeout: 20_000 });
  const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
  expect(download.suggestedFilename()).toBe("Red-Folder-blank.pdf");
  expect(readFileSync((await download.path())!).toString("latin1").match(/\/Type \/Page\b/g)!.length).toBeGreaterThanOrEqual(10);

  // Or on screen: no price is asked again on /preview.
  await page.getByRole("link", { name: "Fill in my Red Folder" }).click();
  await expect(page.getByRole("heading", { name: "Household check" })).toBeVisible();
  await page.evaluate(
    (k) => {
      localStorage.setItem(k, JSON.stringify({ country: "NL", adults: 1, children: 0, pets: ["none"], medication: false, home: "house", hasGas: true, hasCar: false }));
      localStorage.setItem("amiready.funnel.folder.v1", JSON.stringify({ people: [{ name: "Anna" }] }));
    },
    CHECK_KEY,
  );
  await page.goto("/preview");
  await expect(page.getByText("It's paid. Download the clean, printable PDF.").locator("visible=true")).toBeVisible();
  expect(await page.locator("main").innerText()).not.toContain("€29");
  await expect(page.getByRole("link", { name: /Generate & download updated PDF/ })).toBeVisible({ timeout: 20_000 });

  // Back on the landing, the buyer is sent to the download, not to pay again.
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Open my Red Folder" })).toHaveAttribute("href", "/preview");
  await expect(page.getByTestId("buy-box")).toHaveCount(0);

  const seen = await events(page);
  expect(seen.filter((e) => e.event === "buy_clicked").map((e) => e.props)).toEqual([{ from: "landing", market: "nl" }, { from: "landing", market: "nl" }]);
  expect(seen.find((e) => e.event === "checkout_started")?.props).toEqual({ from: "landing", market: "nl" });
});

test("leaving Stripe without paying comes back to the offer and says nothing was charged", async ({ page }) => {
  await page.goto("/?checkout=cancelled");
  await expect(page.getByRole("status").filter({ hasText: "You left the payment page. Nothing was charged." })).toBeInViewport();
});

test("the printed version is only counted: nothing is sold, no contact is asked", async ({ page }) => {
  await recordEvents(page);
  await page.goto("/");
  await expect(page.getByText(/Not on sale yet\..*Planned price €59/)).toBeVisible();
  await page.getByRole("button", { name: "I'd buy the printed one" }).click();
  await expect(page.getByText(/Nothing was ordered or charged/)).toBeVisible();
  expect((await events(page)).filter((e) => e.event === "printed_interest").map((e) => e.props)).toEqual([{ market: "nl" }]);
});

test("on a phone the price stays one tap away between the hero and the offer, and nothing scrolls sideways", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/");
  await expect(page.getByTestId("price-bar")).toHaveCount(0);
  await page.getByRole("button", { name: "Show my full list, free" }).click();
  await expect(page.getByTestId("price-bar")).toBeVisible();
  await page.getByTestId("price-bar").getByRole("link", { name: "Get it" }).click();
  await expect(page.locator("#pricing")).toBeInViewport();
  await expect(page.getByTestId("price-bar")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("a buyer with no answers on this device is sent back to the download, without a second price", async ({ page }) => {
  await page.addInitScript((token) => {
    const now = Date.now();
    localStorage.setItem("amiready.funnel.unlock.v1", JSON.stringify({ token, purchaseId: "p", market: "nl" }));
    localStorage.setItem("amiready.funnel.paid.v1", JSON.stringify({ sessionId: "", paidAt: new Date(now).toISOString(), editableUntil: new Date(now + 29 * 864e5).toISOString() }));
  }, TOKEN);
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Open my Red Folder" })).toHaveAttribute("href", `/unlock?token=${TOKEN}`);
  await page.locator("#how-it-works").scrollIntoViewIfNeeded();
  await expect(page.getByTestId("price-bar")).toHaveCount(0);
});

test("if the page's own script cannot load, the build-first page still opens", async ({ page }) => {
  await page.route(/\/assets\/OfferLanding-.+\.js$/, (route) => route.abort());
  await page.goto("/");
  await page.locator("main").getByRole("link", { name: "Start my Red Folder — free to fill" }).first().click();
  await expect(page).toHaveURL(/\/start$/);
});

test("the page-view record never carries the unlock token of the page before", async ({ page }) => {
  const rows: string[] = [];
  page.on("request", (r) => r.url().includes("/rest/v1/page_views") && rows.push(r.postData() ?? ""));
  await page.goto("/privacy");
  await page.evaluate((token) => history.replaceState(null, "", `/unlock?token=${token}`), TOKEN);
  await page.evaluate(() => { const a = document.createElement("a"); a.href = "/terms"; document.body.append(a); a.click(); });
  await expect.poll(() => rows.some((r) => r.includes('"/terms"'))).toBe(true);
  expect(rows.join()).toContain("/unlock");
  expect(rows.join()).not.toContain(TOKEN);
});
