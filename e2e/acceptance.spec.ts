import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

// C15 acceptance (docs/PHASE_A_AUDIT.md section 6, BOARD_DECISIONS 6): one
// visitor goes through the whole funnel. Every request the page makes, to
// any host, is recorded, and no builder answer may appear in any of them.
// Every one of the 12 analytics events fires, each with the market.
// The servers (Supabase functions and tables, Stripe) are stood in for.

const CHECK = { country: "NL", adults: 2, children: 1, pets: ["dog"], medication: true, home: "house", hasGas: true, hasCar: false };

/** A unique marker per builder field, so a leak of any one field is caught. */
const marker = (n: number) => `QZX${String(n).padStart(3, "0")}WV`;

async function recordEvents(page: Page) {
  await page.addInitScript(() => {
    window.addEventListener("amiready:track", (e) => {
      const list = JSON.parse(sessionStorage.getItem("acceptance.events") ?? "[]");
      list.push((e as CustomEvent).detail);
      sessionStorage.setItem("acceptance.events", JSON.stringify(list));
    });
  });
}

async function events(page: Page): Promise<{ event: string; props: Record<string, string | number> }[]> {
  return page.evaluate(() => JSON.parse(sessionStorage.getItem("acceptance.events") ?? "[]"));
}

test("the whole funnel: no builder answer in any request, and all 12 events with the market", async ({ page }) => {
  test.setTimeout(90_000);
  const traffic: string[] = [];
  page.on("request", (r) => traffic.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`));
  await recordEvents(page);

  await page.route("**/functions/v1/send-supply-list", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, sent: true }) }),
  );
  await page.route("**/functions/v1/create-red-folder-checkout", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ url: "https://checkout.stripe.com/c/pay/cs_test_acceptance0001" }) }),
  );
  // Stripe's page, stood in for: it sends the buyer back to /success as Stripe would.
  await page.route("https://checkout.stripe.com/**", (route) => {
    const back = `${new URL(page.url()).origin}/success?session_id=cs_test_acceptance0001&m=nl`;
    return route.fulfill({ status: 200, contentType: "text/html", body: `<script>location.replace(${JSON.stringify(back)})</script>` });
  });
  await page.route("**/functions/v1/verify-purchase", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, purchaseId: "p-acc", market: "nl", unlockToken: "A".repeat(43), receiptSent: true }),
    }),
  );
  await page.route("**/rest/v1/survey_answers**", (route) => route.fulfill({ status: 201, body: "" }));
  await page.route("**/rest/v1/waitlist**", (route) => route.fulfill({ status: 201, body: "" }));

  // Landing, then the household check (its eight answers stored as the check would).
  await page.goto("/?utm_source=acceptance&utm_campaign=c15");
  await page.locator("main").getByRole("link", { name: /Rather fill it in first/ }).click();
  await expect(page).toHaveURL(/\/start$/);
  await expect(page.getByRole("heading", { name: "Household check" })).toBeVisible();
  await page.evaluate((check) => localStorage.setItem("amiready.funnel.check.v1", check), JSON.stringify(CHECK));
  await page.goto("/result");
  await page.getByLabel(/Email me this supply list/).fill("acceptance@example.nl");
  await page.getByRole("button", { name: "Email me this list" }).click();
  await expect(page.getByText(/We've emailed this list/)).toBeVisible();

  // The builder: every text field of every section gets its own marker.
  // C15f: the call to action on /result is a link styled as the red button.
  await page.getByRole("link", { name: /Fill in your Red Folder/ }).click();
  let n = 0;
  for (let section = 1; section <= 5; section++) {
    await expect(page.getByText(`Section ${section}/5`)).toBeVisible();
    const fields = page.locator("main").locator("input:not([type=date]):not([type=hidden]), textarea");
    const count = await fields.count();
    for (let i = 0; i < count; i++) {
      const field = fields.nth(i);
      if (await field.isVisible()) await field.fill(marker(++n));
    }
    if (section === 4) await page.getByRole("button", { name: /^Skip/ }).click();
    else await page.getByRole("button", { name: section < 5 ? "Next section" : "Preview my Red Folder" }).click();
  }
  expect(n).toBeGreaterThan(20);

  // Preview, checkout (stood in for), success, survey.
  await expect(page.getByRole("heading", { name: "Your Red Folder is ready." })).toBeVisible();
  await page.getByRole("checkbox", { name: /delivered immediately/ }).check();
  await page.getByRole("button", { name: /Download my Red Folder — €29/ }).click();
  await expect(page.getByRole("heading", { name: "Payment received. Your Red Folder is unlocked." })).toBeVisible();
  await page.getByRole("button", { name: "Yes, I'd use this" }).click();
  await expect(page.getByText("Thanks, noted.")).toBeVisible();

  // The continuity fake door and its waitlist.
  await page.goto("/continuity");
  await page.getByRole("link", { name: /Reserve founder price/ }).click();
  await page.getByLabel("Email").fill("acceptance@example.nl");
  await page.getByRole("button", { name: "Tell me when it's live" }).click();
  await expect(page.getByRole("status")).toContainText("Nothing was charged.");

  // No builder answer left the page, to any host.
  const leaks = traffic.filter((line) => /QZX\d{3}WV/.test(line));
  expect(leaks).toEqual([]);

  // All 12 events, each with the market.
  const seen = await events(page);
  const names = [...new Set(seen.map((e) => e.event))].sort();
  expect(names).toEqual(
    [
      "builder_section_completed",
      "buy_clicked",
      "check_completed",
      "check_started",
      "checkout_started",
      "continuity_reserve_click",
      "continuity_view",
      "landing_view",
      "preview_viewed",
      "purchase",
      "survey_answered",
      "waitlist_join",
    ].sort(),
  );
  expect(seen.every((e) => e.props.market === "nl")).toBe(true);
  const sections = seen.filter((e) => e.event === "builder_section_completed").map((e) => e.props);
  expect(sections).toEqual([
    { n: 1, market: "nl" },
    { n: 2, market: "nl" },
    { n: 3, market: "nl" },
    { n: 4, skipped: "true", market: "nl" },
    { n: 5, market: "nl" },
  ]);
  expect(seen.find((e) => e.event === "purchase")?.props).toEqual({ value: 29, market: "nl" });
  expect(seen.find((e) => e.event === "survey_answered")?.props).toEqual({ q: "compiler", a: "yes", market: "nl" });
  // No event carries an answer either.
  expect(JSON.stringify(seen)).not.toMatch(/QZX\d{3}WV/);
});
