import type { Page, Request } from "@playwright/test";
import { test, expect } from "./fixtures";

// Privacy-first ad measurement (docs/data-inventory.md 1). There is no Meta
// script: the browser may only ask our own ad-event function, and only after
// "Allow ad measurement", and only from /preview. The folder, its photos and
// the household check never appear in any request.
//
// The ad-event function and the checkout are stood in for. Every request the
// page makes is recorded with the page it was made from.

test.use({ adConsentAnswer: "none" });

const CHECK = { country: "NL", adults: 2, children: 1, pets: ["dog"], medication: true, home: "house", hasGas: true, hasCar: false };
const AD_URL = "/?utm_source=facebook&utm_medium=paid&utm_campaign=nl-launch&utm_content=fridge&fbclid=IwAR0e2eClickId";
const META_HOSTS = /(^|\.)(facebook\.com|facebook\.net|fbcdn\.net|fb\.com|meta\.com|instagram\.com)$/;
const marker = (n: number) => `QZX${String(n).padStart(3, "0")}WV`;
const EXIF_MARK = "GPSLatitude 52.3702";

interface Sent {
  url: string;
  path: string;
  body: string;
}

function record(page: Page): Sent[] {
  const sent: Sent[] = [];
  page.on("request", (r: Request) => {
    if (/^(blob|data):/.test(r.url())) return;
    let path = "";
    try {
      path = new URL(page.url()).pathname;
    } catch {
      // about:blank
    }
    sent.push({ url: r.url(), path, body: r.postData() ?? "" });
  });
  return sent;
}

const adEvents = (sent: Sent[]) => sent.filter((s) => s.url.includes("/functions/v1/ad-event"));
const metaRequests = (sent: Sent[], blocked: string[]) =>
  [...sent.map((s) => s.url), ...blocked].filter((u) => {
    try {
      return META_HOSTS.test(new URL(u).hostname);
    } catch {
      return false;
    }
  });

async function standIn(page: Page) {
  await page.route("**/functions/v1/ad-event", (route) => route.fulfill({ status: 204, body: "" }));
  await page.route("**/functions/v1/create-red-folder-checkout", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ url: "https://checkout.stripe.com/c/pay/cs_test_admeasure01" }) }),
  );
  await page.route("https://checkout.stripe.com/**", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<h1>Stripe test page</h1>" }));
}

/** A phone photo with an EXIF GPS block, made by this browser. */
async function phonePhoto(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 1200;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#d8cfc0";
    ctx.fillRect(0, 0, 1600, 1200);
    ctx.fillStyle = "#223";
    ctx.font = "bold 160px sans-serif";
    ctx.fillText("PASSPORT", 200, 700);
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), "image/jpeg", 0.9));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = "";
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s);
  });
  const jpeg = Buffer.from(base64, "base64");
  const payload = Buffer.from(`Exif\0\0${EXIF_MARK} GPSLongitude 4.8952`, "binary");
  const length = Buffer.alloc(2);
  length.writeUInt16BE(payload.length + 2);
  return Buffer.concat([jpeg.subarray(0, 2), Buffer.from([0xff, 0xe1]), length, payload, jpeg.subarray(2)]);
}

/** /start (the check, as the check stores it) and every section of /folder, with a marker in each field and one photo. */
async function fillStartAndFolder(page: Page) {
  await page.locator("main").getByRole("link", { name: /Rather fill it in first/ }).click();
  await expect(page).toHaveURL(/\/start$/);
  await expect(page.getByRole("heading", { name: "Household check" })).toBeVisible();
  await page.evaluate((check) => localStorage.setItem("amiready.funnel.check.v1", check), JSON.stringify(CHECK));
  await page.goto("/folder");
  const photo = await phonePhoto(page);
  let n = 0;
  for (let section = 1; section <= 5; section++) {
    await expect(page.getByText(`Section ${section}/5`)).toBeVisible();
    const catalog = page.getByTestId("document-catalog");
    if (await catalog.isVisible()) {
      await catalog.getByRole("button", { name: "Add a document" }).click();
      const item = catalog.getByTestId("catalog-item").first();
      await item.getByRole("button", { name: "Passport", exact: true }).click();
      await item.getByTestId("catalog-photo-input").setInputFiles({ name: "IMG_0001.jpg", mimeType: "image/jpeg", buffer: photo });
      await expect(catalog.getByTestId("photo-count")).toHaveText("1 / 8 photos attached");
    }
    const fields = page.locator("main").locator("input:not([type=date]):not([type=hidden]):not([type=file]):not([type=checkbox]):not([type=radio]), textarea");
    const count = await fields.count();
    for (let i = 0; i < count; i++) {
      const field = fields.nth(i);
      if ((await field.isVisible()) && (await field.isEditable())) await field.fill(marker(++n));
    }
    await page.getByRole("button", { name: section < 5 ? "Next section" : "Preview my Red Folder" }).click();
  }
  expect(n).toBeGreaterThan(20);
  await expect(page.getByRole("heading", { name: "Your Red Folder is ready." })).toBeVisible();
}

async function buy(page: Page) {
  await page.getByRole("checkbox", { name: /delivered immediately/ }).check();
  await page.getByRole("button", { name: /Download my Red Folder — €29/ }).click();
  await expect(page.getByRole("heading", { name: "Stripe test page" })).toBeVisible();
}

/** Everything this site keeps in the browser: local and session storage, cookies, and every IndexedDB record as text. */
async function everythingStored(page: Page): Promise<string> {
  const storage = await page.evaluate(async () => {
    const dbs = (await indexedDB.databases?.()) ?? [];
    const records: string[] = [];
    for (const { name } of dbs) {
      if (!name) continue;
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open(name);
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      for (const store of Array.from(db.objectStoreNames)) {
        const all = await new Promise<unknown[]>((resolve) => {
          const req = db.transaction(store).objectStore(store).getAll();
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve([]);
        });
        const bytes = (_: string, v: unknown) => (v instanceof ArrayBuffer ? `buf:${v.byteLength}` : v instanceof Blob ? `blob:${v.size}` : v);
        for (const r of all) records.push(r instanceof Blob ? `blob:${r.size}` : JSON.stringify(r, bytes));
      }
      db.close();
    }
    return JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + records.join("\n");
  });
  const cookies = JSON.stringify(await page.context().cookies());
  return storage + cookies;
}

function expectNoFolderData(sent: Sent[]) {
  const all = sent.map((s) => `${s.url} ${s.body}`);
  expect(all.filter((line) => /QZX\d{3}WV/.test(line))).toEqual([]);
  expect(all.filter((line) => line.includes(EXIF_MARK) || line.includes("PASSPORT"))).toEqual([]);
  // A photo, even resized, is kilobytes: no request body comes close.
  expect(sent.filter((s) => s.body.length > 4096).map((s) => s.url)).toEqual([]);
}

test("without an answer: the banner asks, and nothing reaches ad-event or Meta, and no fbclid is kept", async ({ page, blockedRequests }) => {
  test.setTimeout(90_000);
  const sent = record(page);
  await standIn(page);
  await page.goto(AD_URL);
  const banner = page.getByTestId("consent-banner");
  await expect(banner).toBeVisible();
  // The fbclid is read into memory and taken out of the address bar.
  await expect(page).not.toHaveURL(/fbclid/);
  await fillStartAndFolder(page);
  await expect(banner).toBeVisible();
  await buy(page);

  expect(adEvents(sent)).toEqual([]);
  expect(metaRequests(sent, blockedRequests)).toEqual([]);
  // Back on our own site (the checkout page stood in for Stripe's origin) to read what it keeps.
  await page.goto("/privacy");
  const stored = await everythingStored(page);
  expect(stored).toMatch(/(blob|buf):\d{4,}/); // the photo is there, so IndexedDB was read
  expect(stored).not.toContain("IwAR0e2eClickId");
  expect(stored).not.toMatch(/fb\.1\./);
  const checkout = sent.find((s) => s.url.includes("create-red-folder-checkout"))!;
  expect(JSON.parse(checkout.body).attribution).toEqual({
    ad_consent: false,
    utm_source: "facebook",
    utm_medium: "paid",
    utm_campaign: "nl-launch",
    utm_content: "fridge",
  });
  expectNoFolderData(sent);
});

test("Essential only: the same, and the banner does not come back", async ({ page, blockedRequests }) => {
  test.setTimeout(90_000);
  const sent = record(page);
  await standIn(page);
  await page.goto(AD_URL);
  await page.getByRole("button", { name: "Essential only" }).click();
  await expect(page.getByTestId("consent-banner")).toHaveCount(0);
  await fillStartAndFolder(page);
  await expect(page.getByTestId("consent-banner")).toHaveCount(0);
  await buy(page);

  expect(adEvents(sent)).toEqual([]);
  expect(metaRequests(sent, blockedRequests)).toEqual([]);
  // Back on our own site (the checkout page stood in for Stripe's origin) to read what it keeps.
  await page.goto("/privacy");
  const stored = await everythingStored(page);
  expect(stored).toMatch(/(blob|buf):\d{4,}/); // the photo is there, so IndexedDB was read
  expect(stored).not.toContain("IwAR0e2eClickId");
  expect(stored).not.toMatch(/fb\.1\./);
  expectNoFolderData(sent);
});

test("Allow ad measurement: ViewContent once on /preview, InitiateCheckout on the click, nothing from /start or /folder, no folder data anywhere", async ({
  page,
  blockedRequests,
}) => {
  test.setTimeout(90_000);
  const sent = record(page);
  await standIn(page);
  await page.goto(AD_URL);
  await page.getByRole("button", { name: "Allow ad measurement" }).click();
  await expect(page.getByTestId("consent-banner")).toHaveCount(0);
  await fillStartAndFolder(page);

  await expect.poll(() => adEvents(sent).length).toBe(1);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Your Red Folder is ready." })).toBeVisible();
  await page.waitForTimeout(500);
  expect(adEvents(sent)).toHaveLength(1);
  await buy(page);
  await expect.poll(() => adEvents(sent).length).toBe(2);

  const events = adEvents(sent);
  expect(events.map((e) => e.path)).toEqual(["/preview", "/preview"]);
  const [view, initiate] = events.map((e) => JSON.parse(e.body));
  expect(view).toEqual({ event_name: "ViewContent", event_id: expect.any(String), fbp: expect.stringMatching(/^fb\.1\.\d{13}\.\d{10}$/), fbc: expect.stringMatching(/^fb\.1\.\d{13}\.IwAR0e2eClickId$/) });
  expect(initiate).toEqual({ ...view, event_name: "InitiateCheckout", event_id: expect.any(String), value: 29, currency: "EUR" });
  expect(view.event_id).not.toBe(initiate.event_id);

  // Nothing about ads from the pages where the folder is filled.
  expect(sent.filter((s) => s.path === "/start" || s.path === "/folder").filter((s) => s.url.includes("ad-event"))).toEqual([]);
  expect(metaRequests(sent, blockedRequests)).toEqual([]);

  const checkout = sent.find((s) => s.url.includes("create-red-folder-checkout"))!;
  expect(JSON.parse(checkout.body).attribution).toEqual({
    ad_consent: true,
    fbc: view.fbc,
    fbp: view.fbp,
    utm_source: "facebook",
    utm_medium: "paid",
    utm_campaign: "nl-launch",
    utm_content: "fridge",
  });
  expectNoFolderData(sent);
});

test("consent given late, on /preview: ViewContent goes at once, with the ad click from the landing", async ({ page }) => {
  test.setTimeout(90_000);
  const sent = record(page);
  await standIn(page);
  // A folder already built on this device, then a new visit from an ad.
  await page.goto("/");
  await fillStartAndFolder(page);
  await page.goto(AD_URL);
  await expect(page).not.toHaveURL(/fbclid/);
  // In-app navigation to /preview (no reload), as the site's own links do:
  // the click id is still in memory, never in storage.
  await page.evaluate(() => {
    window.history.pushState({}, "", "/preview");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(page.getByRole("heading", { name: "Your Red Folder is ready." })).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain("IwAR0e2eClickId");
  await page.waitForTimeout(500);
  expect(adEvents(sent)).toEqual([]);
  await page.getByRole("button", { name: "Allow ad measurement" }).click();
  await expect.poll(() => adEvents(sent).length).toBe(1);
  expect(adEvents(sent)[0].path).toBe("/preview");
  expect(JSON.parse(adEvents(sent)[0].body)).toMatchObject({ event_name: "ViewContent", fbc: expect.stringMatching(/^fb\.1\.\d{13}\.IwAR0e2eClickId$/) });
  // Once per visit, even if the page is shown again.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Your Red Folder is ready." })).toBeVisible();
  await page.waitForTimeout(500);
  expect(adEvents(sent)).toHaveLength(1);
});

test("the banner: two answers of the same size and look, the page usable under it, never on /start or /folder", async ({ page }) => {
  await page.goto("/");
  const banner = page.getByTestId("consent-banner");
  await expect(banner).toBeVisible();
  const essential = banner.getByRole("button", { name: "Essential only" });
  const allow = banner.getByRole("button", { name: "Allow ad measurement" });
  const [a, b] = [await essential.boundingBox(), await allow.boundingBox()];
  expect(Math.abs(a!.height - b!.height)).toBeLessThanOrEqual(1);
  const look = (el: typeof essential) =>
    el.evaluate((n) => {
      const s = getComputedStyle(n);
      return [s.backgroundColor, s.color, s.borderColor, s.fontWeight, s.fontSize].join("|");
    });
  expect(await look(essential)).toBe(await look(allow));
  // No overlay: the landing's call to action can still be clicked.
  await page.locator("main").getByRole("link", { name: /Rather fill it in first/ }).click();
  await expect(page).toHaveURL(/\/start$/);
  await expect(banner).toHaveCount(0);
  await page.goto("/folder");
  await expect(page.getByTestId("consent-banner")).toHaveCount(0);
});

// The Facebook and Instagram browsers leave about 660 px of a phone's height
// (560 on a small one). Until 2026-12-22 the question covered the landing's
// button there, on every first visit from an ad.
for (const [width, height, path] of [
  [390, 664, "/"],
  [390, 664, "/?angle=hackers"],
  [360, 560, "/?angle=hackers"],
  [390, 664, "/?angle=alert"],
  [360, 560, "/?angle=parents"],
] as const) {
  test(`in an app's browser (${width}×${height}), the question leaves the button of ${path} in view`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto(path);
    const banner = page.getByTestId("consent-banner");
    await expect(banner).toBeVisible();
    const cta = page.locator("main").getByRole("button", { name: "Get my Red Folder: €29" }).first();
    const [button, question] = [(await cta.boundingBox())!, (await banner.boundingBox())!];
    expect(button.y + button.height).toBeLessThanOrEqual(question.y);
  });
}

test("the question says what is sent, one tap away, and links to the privacy page", async ({ page }) => {
  await page.goto("/");
  const banner = page.getByTestId("consent-banner");
  await expect(banner).toContainText("may we tell Meta when a visit from our ads reaches the preview, the checkout or a purchase?");
  await expect(banner).toContainText("It uses a random id kept here for 30 days.");
  await expect(banner.getByRole("link", { name: "Privacy" })).toBeVisible();
  await banner.getByText("What we send").click();
  await expect(banner.getByText(/your IP address, browser type, the random id and the id of the ad click/)).toBeVisible();
});
