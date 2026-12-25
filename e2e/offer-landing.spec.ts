import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

// Board #3 (2026-12-24, second round 2026-12-25): the Dutch landing shows what
// the home is missing, then sells the Red Folder with its price on the same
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

test("the check counts what is missing on paper, sizes the shopping list, and keeps the ticks to itself", async ({ page }) => {
  await recordEvents(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("When the network goes down, paper still works.");
  await page.getByRole("button", { name: "See what my home is missing, free" }).click();
  await expect(page.getByRole("heading", { name: "What is your home missing tonight?" })).toBeInViewport();
  const score = page.getByTestId("paper-score");
  await expect(score).toContainText("5 of 5 missing on paper");
  await page.getByRole("checkbox", { name: /A meeting point/ }).check();
  await expect(score).toContainText("4 of 5 missing on paper");

  const figures = page.getByTestId("figures");
  await expect(figures).toHaveText("18 litres18 meals€140 cash");
  await page.getByRole("button", { name: "More children" }).click();
  await expect(figures).toHaveText("27 litres27 meals€170 cash");
  await page.getByRole("button", { name: /Show all \d+ things to buy/ }).click();
  await expect(page.getByTestId("offer-list")).toContainText("27 litres (3 L × 3 people × 3 days)");
  await expect(page.getByTestId("offer-list")).toContainText("€170, in small notes and coins");
  await page.getByRole("checkbox", { name: /Drinking water/ }).check();
  await expect(page.getByTestId("offer-list")).toContainText(/(\d+) of \d+ still to buy/);

  // Someone with all of it on paper is told so, and is not sold to there.
  for (const name of [/Phone numbers/, /Allergies, medication/, /Where to shut off/, /What a Dutch emergency/]) await page.getByRole("checkbox", { name }).check();
  await expect(score).toHaveText("Your paper side is done. You may not need the Red Folder.");

  // The household size stays on this device; the ticks are not kept at all.
  expect(JSON.parse((await page.evaluate((k) => localStorage.getItem(k), CHECK_KEY))!)).toMatchObject({ adults: 2, children: 1 });
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toMatch(/meeting|shutoffs/);
  const seen = await events(page);
  expect(seen.map((e) => e.event)).toEqual(["landing_view", "list_opened"]);
  expect(seen[1].props).toEqual({ market: "nl" });

  // The household check goes on where this left off, and counts as started.
  await page.getByRole("link", { name: /Rather fill it in first/ }).click();
  await expect(page.getByRole("heading", { name: "Do you have pets?" })).toBeVisible();
  expect((await events(page)).filter((e) => e.event === "check_started")).toHaveLength(1);
});

test("nothing is kept on the device until the check is used", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("figures")).toBeVisible();
  expect(await page.evaluate((k) => localStorage.getItem(k), CHECK_KEY)).toBeNull();
});

test("every buy button opens the payment panel, which pays from there and gives the focus back", async ({ page }) => {
  await recordEvents(page);
  let body: Record<string, unknown> | undefined;
  await page.route("**/functions/v1/create-red-folder-checkout", (route) => {
    body = route.request().postDataJSON();
    return route.fulfill(json({ url: "https://checkout.stripe.com/c/pay/cs_test_sheet00000001" }));
  });
  await page.route("https://checkout.stripe.com/**", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "Stripe" }));
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/");
  const hero = page.locator("#hero-cta");
  await hero.click();
  const sheet = page.getByRole("dialog", { name: "Your Red Folder" });
  await expect(sheet).toContainText("€29");
  await expect(sheet).toContainText("One payment, no subscription");
  // The payment button is on screen without scrolling.
  await expect(sheet.getByRole("button", { name: "Pay €29 and download" })).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(hero).toBeFocused();

  await hero.click();
  await sheet.getByRole("button", { name: "Pay €29 and download" }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Tick the box above to continue to payment.");
  expect(body).toBeUndefined();
  await sheet.getByRole("checkbox").check();
  await sheet.getByRole("button", { name: "Pay €29 and download" }).click();
  await expect(page).toHaveURL(/checkout\.stripe\.com/);
  expect(body).toMatchObject({ market: "nl", amount: 29, currency: "EUR", consent: true, from: "landing" });
});

for (const [angle, h1, first] of [
  ["hackers", "Hackers lock the cloud. Not paper.", "What is your home missing tonight?"],
  ["blackout", "When the phone is dead, the plan is on paper.", "What is your home missing tonight?"],
  ["fridge", "The one sheet on your fridge that tells anyone what to do.", "What is your home missing tonight?"],
  ["kit", "Your household's whole emergency plan, printed tonight.", "What is your home missing tonight?"],
  ["alert", "Most of an NL-Alert is in Dutch. Can you read it?", "It's 3 a.m. Your phone sounds the alarm. Can you read this?"],
  ["parents", "If the phones go down, will your parents know what to do?", "What is your home missing tonight?"],
  ["gov", "When the network goes down, paper still works.", "The government's plan is free. Here is what €29 adds."],
] as const) {
  test(`?angle=${angle} opens on the ad's own words and its section`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await page.goto(`/?angle=${angle}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(h1);
    await expect(page.locator("main h2").first()).toHaveText(first);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}

test("the example alert says it is an example, and any answer shows the English", async ({ page }) => {
  await recordEvents(page);
  await page.clock.setFixedTime(new Date("2026-12-26T10:00:00Z"));
  await page.goto("/?angle=alert");
  const alert = page.getByTestId("alert-test");
  await expect(alert).toContainText("An example we wrote, not a real alert");
  await expect(alert.getByText(/The sirens are tested on Monday 4 January at 12:00/).locator("visible=true")).toHaveCount(1);
  await alert.getByRole("button", { name: "The gas" }).click();
  await expect(alert.getByRole("status")).toContainText("It was the ventilation.");
  await expect(alert.getByRole("status")).toContainText("Stay indoors. Close windows and doors.");
  expect((await events(page)).filter((e) => e.event === "alert_tried").map((e) => e.props)).toEqual([{ market: "nl", angle: "alert" }]);
});

test("the list can be emailed: only the email, the country, the household size and the market are sent", async ({ page }) => {
  let sent: unknown;
  await page.route("**/functions/v1/send-supply-list", (route) => {
    sent = route.request().postDataJSON();
    return route.fulfill(json({ ok: true, sent: true }));
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Show all \d+ things to buy/ }).click();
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
  await box.getByRole("button", { name: "Pay €29 and download" }).click();
  await expect(box.getByRole("alert")).toHaveText("Tick the box above to continue to payment.");
  expect(bodies).toEqual([]);
  await box.getByRole("checkbox", { name: /delivered immediately/ }).check();
  await box.getByRole("button", { name: "Pay €29 and download" }).click();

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
  await expect(page.locator("main").getByRole("link", { name: "Open my Red Folder" }).first()).toHaveAttribute("href", "/preview");
  await expect(page.getByTestId("buy-box")).toHaveCount(0);

  const seen = await events(page);
  expect(seen.filter((e) => e.event === "buy_clicked").map((e) => e.props)).toEqual([{ from: "landing", market: "nl" }, { from: "landing", market: "nl" }]);
  expect(seen.find((e) => e.event === "checkout_started")?.props).toEqual({ from: "landing", market: "nl" });
});

test("leaving Stripe without paying says nothing was charged and asks why, in one tap", async ({ page }) => {
  await recordEvents(page);
  await page.goto("/?checkout=cancelled");
  const back = page.getByRole("status").filter({ hasText: "You left the payment page. Nothing was charged." });
  await expect(back).toBeInViewport();
  await back.getByRole("button", { name: "I want to see it first" }).click();
  await expect(back.getByRole("link", { name: "Fill it in free" })).toHaveAttribute("href", "/start");
  expect((await events(page)).filter((e) => e.event === "cancel_reason").map((e) => e.props)).toEqual([{ a: "see_first", market: "nl" }]);
});

test("back from Stripe, the visitor finds the ad's page they left", async ({ page }) => {
  await page.goto("/?angle=parents");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("If the phones go down, will your parents know what to do?");
  await page.goto("/?checkout=cancelled");
  await expect(page.getByText("You left the payment page. Nothing was charged.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("If the phones go down, will your parents know what to do?");
});

test("closing the panel while the payment page opens keeps the visitor here", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((r) => (release = r));
  await page.route("**/functions/v1/create-red-folder-checkout", async (route) => {
    await held;
    await route.fulfill(json({ url: "https://checkout.stripe.com/c/pay/cs_test_closed0000001" }));
  });
  await page.goto("/");
  await page.locator("#hero-cta").click();
  const sheet = page.getByRole("dialog", { name: "Your Red Folder" });
  await sheet.getByRole("checkbox").check();
  await sheet.getByRole("button", { name: "Pay €29 and download" }).click();
  await page.getByRole("button", { name: "Close" }).click();
  const answered = page.waitForResponse("**/functions/v1/create-red-folder-checkout");
  release();
  await answered;
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/127\.0\.0\.1|localhost/);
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
  await page.getByRole("button", { name: "See what my home is missing, free" }).click();
  await expect(page.getByTestId("price-bar")).toBeVisible();
  await page.getByTestId("price-bar").getByRole("button", { name: "Get it" }).click();
  await expect(page.getByRole("dialog", { name: "Your Red Folder" })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await page.locator("#pricing").scrollIntoViewIfNeeded();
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
  await expect(page.locator("main").getByRole("link", { name: "Open my Red Folder" }).first()).toHaveAttribute("href", `/unlock?token=${TOKEN}`);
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
