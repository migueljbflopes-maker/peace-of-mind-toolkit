import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

// Conversion sprint C11 (docs/BOARD_DECISIONS.md 3.5): /success and /unlock
// unlock only on verify-purchase's word, the PDF is made in this browser and
// saved by a plain link, and nothing from the folder goes to the server.
// verify-purchase itself is stood in for here; its logic has unit tests.

const VERIFY_FN = "**/functions/v1/verify-purchase";
const TOKEN = "T".repeat(43);
const CHECK = { country: "NL", adults: 2, children: 1, pets: ["dog"], medication: true, home: "house", hasGas: true, hasCar: false };
const FOLDER = {
  people: [{ name: "Anna de Boer", dateOfBirth: "1990-05-01", allergies: "Latex", medication: "Ventolin inhaler", bloodType: "B-" }],
  localContacts: [{}, {}, {}],
  outOfAreaContact: { name: "Kim Smit", phone: "06 5555 0000", relation: "Friend" },
  plans: { stay: { meetingPoint: "The church on the square", notes: "" }, leave: {} },
  documents: {},
  house: {},
  homeAddress: "Kerkstraat 1, Utrecht",
};

async function withAnswers(page: Page, withFolder = true) {
  await page.addInitScript(
    ([check, folder]) => {
      if (!folder) return;
      localStorage.setItem("amiready.funnel.check.v1", check);
      localStorage.setItem("amiready.funnel.folder.v1", folder);
    },
    [JSON.stringify(CHECK), withFolder ? JSON.stringify(FOLDER) : ""] as const,
  );
}

/** Every request body the page sends, to check no answer leaves. */
function recordBodies(page: Page): string[] {
  const bodies: string[] = [];
  page.on("request", (request) => bodies.push(`${request.url()} ${request.postData() ?? ""}`));
  return bodies;
}

test("after payment, /success verifies the session and saves the PDF made on this device (12 pages for this household: 03 Plans takes two since V2-1)", async ({ page }) => {
  await withAnswers(page);
  const asked: unknown[] = [];
  await page.route(VERIFY_FN, async (route) => {
    asked.push(route.request().postDataJSON());
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, purchaseId: "p-1", market: "nl", unlockToken: TOKEN, receiptSent: true }) });
  });
  await page.route("**/rest/v1/survey_answers**", (route) => route.fulfill({ status: 201, body: "" }));
  const bodies = recordBodies(page);

  await page.goto("/success?session_id=cs_test_e2e1234567890&m=nl");
  await expect(page.getByRole("heading", { name: "Payment received. Your Red Folder is unlocked." })).toBeVisible();
  expect(asked).toEqual([{ session_id: "cs_test_e2e1234567890" }]);

  const link = page.getByRole("link", { name: "Download my Red Folder (PDF)" });
  await expect(link).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
  expect(download.suggestedFilename()).toBe("The-de-Boer-household-Red-Folder.pdf");
  const pdf = readFileSync((await download.path())!).toString("latin1");
  expect(pdf.startsWith("%PDF-")).toBe(true);
  // Cover, Start here, 6 core sections (03 on two pages), 07 Children & pets, fridge sheet, cut-out kit.
  expect(pdf.match(/\/Type \/Page\b/g)).toHaveLength(14);

  await page.getByRole("button", { name: "No" }).first().click();
  await expect(page.getByText("Thanks, noted.")).toBeVisible();

  for (const answer of ["Anna", "Kim Smit", "Ventolin", "Kerkstraat", "church"]) {
    expect(bodies.filter((b) => b.includes(answer)), answer).toEqual([]);
  }
});

test("a session the server does not confirm unlocks nothing", async ({ page }) => {
  await withAnswers(page);
  await page.route(VERIFY_FN, (route) => route.fulfill({ status: 402, contentType: "application/json", body: JSON.stringify({ ok: false, error: "not_unlocked" }) }));
  await page.goto("/success?session_id=cs_test_e2e1234567890");
  await expect(page.getByRole("alert")).toContainText("We could not confirm this payment.");
  await expect(page.getByRole("link", { name: /Download my Red Folder/ })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("amiready.funnel.unlock.v1"))).toBeNull();
});

test("the email link unlocks another device, which fills in its own answers", async ({ page }) => {
  await withAnswers(page, false);
  await page.route(VERIFY_FN, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, purchaseId: "p-1", market: "uk" }) }));
  await page.goto(`/unlock?token=${TOKEN}&m=uk`);
  await expect(page.getByRole("heading", { name: "Your Red Folder is unlocked on this device." })).toBeVisible();
  await expect(page.getByText(/isn't filled in on this device yet/)).toBeVisible();
  await page.getByRole("link", { name: "Fill in my Red Folder" }).click();
  await expect(page).toHaveURL(/\/start$/);
});

test("the landing page does not load the PDF code or its fonts", async ({ page }) => {
  const scripts: string[] = [];
  page.on("request", (request) => request.resourceType() === "script" && scripts.push(request.url()));
  await page.goto("/");
  await expect(page.getByRole("img", { name: /Page 1 of the Red Folder/ }).first()).toBeVisible();
  const loaded = await page.evaluate((urls) => Promise.all(urls.map((url) => fetch(url).then((r) => r.text()))), scripts);
  for (const source of loaded) expect(source).not.toContain("FolderSans");
});

test("Red Folder v2: making the PDF asks the network for nothing but this site's own code", async ({ page, baseURL }) => {
  await withAnswers(page);
  await page.route(VERIFY_FN, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, purchaseId: "p-2", market: "nl", unlockToken: TOKEN, receiptSent: true }) }),
  );
  await page.route("**/rest/v1/**", (route) => route.fulfill({ status: 201, body: "" }));
  let verified = false;
  const during: string[] = [];
  page.on("requestfinished", (r) => {
    if (r.url().includes("verify-purchase")) verified = true;
  });
  page.on("request", (r) => {
    if (verified) during.push(r.url());
  });
  await page.goto("/success?session_id=cs_test_e2e1234567891&m=nl");
  await expect(page.getByRole("link", { name: "Download my Red Folder (PDF)" })).toBeVisible();
  // After the purchase is confirmed, the PDF is built here: only static files of this origin may load (the PDF code chunk).
  const origin = new URL(baseURL!).origin;
  const foreign = during.filter((u) => !u.startsWith("blob:") && !u.startsWith("data:") && !(u.startsWith(origin) && /\/assets\/[^?]+\.(js|css|woff2?)$/.test(u)));
  expect(foreign).toEqual([]);
});

test("feedback 2026-12-16: inside the 30 days the buyer edits, regenerates and backs up without paying again, and no answer leaves the device", async ({ page }) => {
  await withAnswers(page);
  // A purchase made now: free edits for 30 days from now.
  const paid = new Date();
  const until = new Date(paid.getTime() + 30 * 24 * 60 * 60 * 1000);
  const WINDOW = { paidAt: paid.toISOString(), editableUntil: until.toISOString(), canEdit: true };
  const untilText = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(until);
  await page.route(VERIFY_FN, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, purchaseId: "p-3", market: "nl", unlockToken: TOKEN, receiptSent: true, ...WINDOW }) }),
  );
  await page.route("**/rest/v1/**", (route) => route.fulfill({ status: 201, body: "" }));
  let checkouts = 0;
  await page.route("**/functions/v1/create-red-folder-checkout", (route) => {
    checkouts++;
    return route.fulfill({ status: 500, body: "" });
  });
  const bodies = recordBodies(page);

  await page.goto("/success?session_id=cs_test_e2e1234567892&m=nl");
  await expect(page.getByText(`Free updates until ${untilText} on this device`)).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("amiready.funnel.paid.v1")!))).toEqual({
    sessionId: "cs_test_e2e1234567892",
    paidAt: WINDOW.paidAt,
    editableUntil: WINDOW.editableUntil,
  });

  // The local backup: a file made here.
  const [backup] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Save local backup (.json)" }).click()]);
  const saved = JSON.parse(readFileSync((await backup.path())!).toString("utf8"));
  expect(saved.folder.people[0].name).toBe("Anna de Boer");

  // Edit a detail, then download the updated PDF straight away.
  await page.getByRole("link", { name: /Edit details & regenerate PDF/ }).click();
  await expect(page).toHaveURL(/\/folder\?edit=1$/);
  await expect(page.getByText(`Paid Red Folder active until ${untilText} — edit anything and re-download free`)).toBeVisible();
  await page.getByRole("link", { name: "Generate & download updated PDF" }).click();
  await expect(page).toHaveURL(/\/preview$/);
  const link = page.getByRole("link", { name: "Generate & download updated PDF" });
  await expect(link).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
  expect(readFileSync((await download.path())!).toString("latin1").startsWith("%PDF-")).toBe(true);
  await expect(page.getByRole("button", { name: /Download my Red Folder — / })).toHaveCount(0);
  expect(checkouts).toBe(0);

  for (const answer of ["Anna", "Kim Smit", "Ventolin", "Kerkstraat", "church"]) {
    expect(bodies.filter((b) => b.includes(answer)), answer).toEqual([]);
  }
});

test("feedback 2026-12-16: after the 30 days, the paywall is back on /preview", async ({ page }) => {
  await withAnswers(page);
  await page.addInitScript((token) => {
    localStorage.setItem("amiready.funnel.unlock.v1", JSON.stringify({ token, purchaseId: "p-4", market: "nl" }));
    localStorage.setItem("amiready.funnel.paid.v1", JSON.stringify({ sessionId: "", paidAt: "2026-10-01T10:00:00.000Z", editableUntil: "2026-10-31T10:00:00.000Z" }));
  }, TOKEN);
  await page.route(VERIFY_FN, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, purchaseId: "p-4", market: "nl", paidAt: "2026-10-01T10:00:00.000Z", editableUntil: "2026-10-31T10:00:00.000Z", canEdit: false }),
    }),
  );
  await page.goto("/preview");
  await expect(page.getByRole("button", { name: "Download my Red Folder — €29" })).toBeVisible();
  await expect(page.getByText(/Paid Red Folder active/)).toHaveCount(0);
  await page.goto("/folder");
  await expect(page.getByText(/Paid Red Folder active/)).toHaveCount(0);
});
