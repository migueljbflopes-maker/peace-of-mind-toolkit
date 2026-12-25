import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { JANSEN_CHECK, JANSEN_FOLDER } from "../src/funnel/pdf/jansenFixture";

// Conversion sprint C9 (docs/BOARD_DECISIONS.md 3.4), value showcase of
// 2026-12-16: every page of the visitor's own PDF, painted on this device with
// a PREVIEW mark (e2e/preview-fidelity.spec.ts checks it against the real PDF),
// the €29 checkout, and no builder data in the request that opens it.

const CHECK = { country: "NL", adults: 2, children: 0, pets: ["none"], medication: false, home: "house", hasGas: true, hasCar: false };
const FOLDER = {
  people: [
    { name: "Anna de Boer", dateOfBirth: "1990-05-01", allergies: "Latex", medication: "Ventolin inhaler", bloodType: "B-" },
    { name: "Joris de Boer", dateOfBirth: "", allergies: "", medication: "", bloodType: "" },
  ],
  localContacts: [{}, {}, {}],
  outOfAreaContact: { name: "Kim Smit", phone: "06 5555 0000", relation: "Friend" },
  plans: { stay: { meetingPoint: "The church on the square", notes: "" }, leave: {} },
  documents: {},
  house: {},
};

async function withAnswers(page: Page, folder: object | null = FOLDER) {
  await page.addInitScript(
    ([check, folder]) => {
      localStorage.setItem("amiready.funnel.check.v1", check);
      if (folder) localStorage.setItem("amiready.funnel.folder.v1", folder);
    },
    [JSON.stringify(CHECK), folder ? JSON.stringify(folder) : ""] as const,
  );
}

const CHECKOUT_FN = "**/functions/v1/create-red-folder-checkout";

test("every real page of the visitor's folder is shown, watermarked, opening on the fridge sheet; the buy box lists what this PDF holds", async ({ page }) => {
  await withAnswers(page);
  await page.goto("/preview");

  await expect(page.getByRole("heading", { name: "Your Red Folder is ready." })).toBeVisible();
  await expect(page.getByText("Download the clean, printable PDF for €29 — once.").locator("visible=true")).toBeVisible();
  await expect(page.getByText(/no questions/i)).toHaveCount(0);

  // The viewer: the household's own pages, laid out by the PDF code, opening on the fridge sheet.
  const viewer = page.getByRole("region", { name: "Your Red Folder, page by page" });
  await expect(viewer.getByRole("tab", { name: "Fridge sheet" })).toHaveAttribute("aria-selected", "true");
  const shown = viewer.getByTestId("showcase-page");
  await expect(shown.locator("canvas")).toBeVisible();
  const total = Number((await viewer.getByText(/^Page \d+ of \d+$/).textContent())!.match(/of (\d+)/)![1]);
  await expect(viewer.getByRole("list", { name: "Every page of your Red Folder" }).getByRole("button")).toHaveCount(total);
  await expect(viewer.getByText(`All ${total} pages`)).toBeVisible();

  // Tabs jump to the pages people pay for; arrows walk the rest.
  await viewer.getByRole("tab", { name: "Plans & 72-hour kit" }).click();
  await expect(viewer.getByText(/^03 · Plan A, Plan B/)).toBeVisible();
  await viewer.getByRole("tab", { name: "ICE cards & door sign" }).click();
  await expect(viewer.getByText(/^B2 · Cut-out kit/)).toBeVisible();
  await viewer.getByRole("button", { name: "Page 1: Cover" }).click();
  await expect(shown).toHaveAttribute("data-page", "1");
  await expect(viewer.getByRole("button", { name: "Previous page" })).toBeDisabled();
  await viewer.getByRole("button", { name: "Next page" }).click();
  await expect(shown).toHaveAttribute("data-page", "2");

  // Not a printable copy: no CSS overlay does the hiding; every page's lower 55 % is blurred
  // into the canvas pixels (e2e/preview-blur.spec.ts).
  await viewer.getByRole("button", { name: /^Page 3: 01 · / }).click();
  await expect(viewer.getByTestId("softened")).toHaveCount(0);

  // The buy box: the real page total and contents, and the three assurances.
  await expect(page.getByTestId("page-count")).toHaveText(`Your ${total}-page print-ready PDF includes:`);
  const includes = page.getByRole("list", { name: "What your PDF includes" });
  await expect(includes).toContainText("Fridge responder sheet, Dutch & English");
  await expect(includes).toContainText("cut-out ICE wallet cards");
  const assurances = page.getByRole("list", { name: "Before you pay" }).getByRole("listitem");
  await expect(assurances).toHaveText(["One-time payment · No subscription", "Free edits & re-downloads for 30 days", "Built on this device · Your folder is never uploaded"]);
});

test("the payment button asks for a checkout in the visitor's market, with the price shown and no builder data", async ({ page }) => {
  await withAnswers(page);
  const bodies: unknown[] = [];
  await page.route(CHECKOUT_FN, async (route) => {
    bodies.push(route.request().postDataJSON());
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ url: "https://checkout.stripe.com/c/pay/cs_test_e2e" }) });
  });
  await page.route("https://checkout.stripe.com/**", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<h1>Stripe test page</h1>" }));
  await page.goto("/preview");
  await expect(page.getByText("The PDF is made on this device after payment")).toBeVisible();
  await page.getByRole("button", { name: "Download my Red Folder — €29" }).click();
  await expect(page.getByRole("heading", { name: "Stripe test page" })).toBeVisible();
  // No campaign link and no ad-measurement answer: the attribution says only that.
  expect(bodies).toEqual([{ market: "nl", amount: 29, currency: "EUR", consent: false, attribution: { ad_consent: false } }]);
  expect(JSON.stringify(bodies)).not.toContain("Anna");
});

test("when the server refuses (for example a price that no longer matches), the page says so", async ({ page }) => {
  await withAnswers(page);
  await page.route(CHECKOUT_FN, (route) => route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: "price_mismatch" }) }));
  await page.goto("/preview");
  await page.getByRole("button", { name: "Download my Red Folder — €29" }).click();
  await expect(page.getByRole("alert")).toContainText("The payment page did not open.");
});

test("the UK page keeps the consent box: the payment page opens only after the immediate-delivery box is ticked", async ({ page }) => {
  await withAnswers(page);
  let calls = 0;
  await page.route(CHECKOUT_FN, async (route) => {
    calls++;
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ url: "https://checkout.stripe.com/c/pay/cs_test_e2e" }) });
  });
  await page.goto("/preview?m=uk");
  const box = page.getByRole("checkbox", { name: /delivered immediately/ });
  await expect(box).not.toBeChecked();
  await expect(page.getByText(/lose my statutory 14-day right of withdrawal once it is unlocked for download/)).toBeVisible();
  await expect(page.getByText("Email welcome@am-i-ready.com within 14 days of paying for a full refund. No reason needed.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Download my Red Folder — £25" }).click();
  await expect(page.getByRole("alert")).toHaveText("Tick the box above to continue to payment.");
  await expect(box).toBeFocused();
  expect(calls).toBe(0);
  await expect(page.getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/terms#digital-content");
});

test("the Dutch preview has no box to tick; the right to cancel is one link away", async ({ page }) => {
  await withAnswers(page);
  await page.goto("/preview");
  await expect(page.getByRole("button", { name: "Download my Red Folder — €29" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /delivered immediately/ })).toHaveCount(0);
  await expect(page.getByText("Not for you?")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Terms and your 14-day right to cancel" })).toHaveAttribute("href", "/terms#digital-content");
});

test("back from Stripe without paying: nothing charged, folder still here", async ({ page }) => {
  await withAnswers(page);
  await page.goto("/preview?checkout=cancelled");
  await expect(page.getByRole("status").filter({ hasText: "You left the payment page" })).toContainText("Nothing was charged");
  await expect(page.getByTestId("showcase-page").locator("canvas")).toBeVisible();
});

test("without a folder, /preview sends the visitor to the builder", async ({ page }) => {
  await withAnswers(page, null);
  await page.goto("/preview");
  await expect(page).toHaveURL(/\/folder$/);
});

test("/terms sells only the Red Folder, by Shire NL B.V., with the digital-content clause and the not-advice note", async ({ page }) => {
  await page.goto("/terms#digital-content");
  const main = page.locator("main");
  await expect(main.getByRole("heading", { level: 1 })).toHaveText("Terms of sale");
  await expect(page.locator("#digital-content")).toBeInViewport();
  const text = await main.innerText();
  for (const line of [
    "operated by Shire NL B.V., a company registered in the Netherlands",
    "printable PDF (A4, or US Letter in the United States) whose length depends on your household",
    "They are never uploaded to us",
    "downloading the PDF does not end it",
    "We will fix it or refund you.",
    "You can cancel within 14 days of paying, without giving a reason, and we refund the full price. Use Withdraw from contract here",
    "One purchase covers two homes",
    "It is not medical, legal or financial advice, and it is not an official emergency service",
  ]) {
    expect(text, line).toContain(line);
  }
  expect(text).toContain("welcome@am-i-ready.com");
  expect(text).not.toMatch(/premium|vault|panic|subscription plan|dead man|cloud backup|your account|sign in|support@|no questions/i);
  expect(text).not.toMatch(/[€£$]\s?\d/);
});

test.describe("on a 375 px phone", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("the page viewer fits the screen: no sideways scroll", async ({ page }) => {
  // A full household: the longest page titles and buy-box lines.
  await page.addInitScript(
    ([check, folder]) => {
      localStorage.setItem("amiready.funnel.check.v1", check);
      localStorage.setItem("amiready.funnel.folder.v1", folder);
    },
    [JSON.stringify(JANSEN_CHECK), JSON.stringify(JANSEN_FOLDER)] as const,
  );
  await page.goto("/preview");
  await expect(page.getByTestId("showcase-page").locator("canvas")).toBeVisible();
  await expect(page.getByRole("list", { name: "What your PDF includes" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Every page of your Red Folder" })).toBeVisible();
  expect(await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])).toEqual([375, 375]);
  await expect(page.getByTestId("showcase-page")).toBeInViewport();
});
});
