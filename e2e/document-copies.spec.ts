import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { sharpness } from "./helpers/sharpness";

// 05 Documents, document catalog and photos (owner decision of 2026-12-17).
// Photos are resized in the browser, one at a time, kept in IndexedDB only,
// with no EXIF, and nothing is requested from any server while it happens.

const CHECK = { country: "NL", adults: 2, children: 0, pets: ["dog"], medication: false, home: "house", hasGas: true, hasCar: false };

async function openDocuments(page: Page) {
  await page.addInitScript((check) => {
    if (!localStorage.getItem("amiready.funnel.check.v1")) localStorage.setItem("amiready.funnel.check.v1", check);
    localStorage.setItem("amiready.funnel.folder.section.v1", "3");
  }, JSON.stringify(CHECK));
  await page.goto("/folder");
  await expect(page.getByRole("heading", { name: "Documents" })).toBeVisible();
}

/**
 * A phone-sized JPEG (4000 × 3000) made by this browser, with an EXIF block
 * holding a GPS marker and a camera name spliced in after the JPEG's first
 * two bytes, as a phone photo would carry them.
 */
async function phonePhoto(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 4000;
    canvas.height = 3000;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#d8cfc0";
    ctx.fillRect(0, 0, 4000, 3000);
    ctx.fillStyle = "#223";
    ctx.font = "bold 400px sans-serif";
    ctx.fillText("PASSPORT", 400, 1600);
    const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), "image/jpeg", 0.9));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = "";
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s);
  });
  const jpeg = Buffer.from(base64, "base64");
  const payload = Buffer.concat([Buffer.from("Exif\0\0", "binary"), Buffer.from("GPSLatitude 52.3702 GPSLongitude 4.8952 Model PhoneCam X", "binary")]);
  const length = Buffer.alloc(2);
  length.writeUInt16BE(payload.length + 2);
  return Buffer.concat([jpeg.subarray(0, 2), Buffer.from([0xff, 0xe1]), length, payload, jpeg.subarray(2)]);
}

/** Every stored photo, read back from IndexedDB in the page: id, size and the bytes as latin-1 text. */
function storedPhotos(page: Page) {
  return page.evaluate(
    () =>
      new Promise<{ id: string; w: number; h: number; size: number; text: string }[]>((resolve, reject) => {
        const open = indexedDB.open("amiready-photos");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          if (!db.objectStoreNames.contains("photos")) return resolve([]);
          const store = db.transaction("photos").objectStore("photos");
          const keys = store.getAllKeys();
          const values = store.getAll();
          values.onsuccess = () =>
            resolve(
              values.result.map((v: { bytes: ArrayBuffer; w: number; h: number }, i: number) => {
                const bytes = new Uint8Array(v.bytes);
                let text = "";
                for (const b of bytes) text += String.fromCharCode(b);
                return { id: String(keys.result[i]), w: v.w, h: v.h, size: bytes.length, text };
              }),
            );
        };
      }),
  );
}

test("a document photo is resized on the device, kept without EXIF, and nothing goes out", async ({ page, context }) => {
  await openDocuments(page);
  const photo = await phonePhoto(page);
  const catalog = page.getByTestId("document-catalog");

  // The promise is on screen before anything is added.
  await expect(catalog.getByText("100% on-device · Photos are resized in your browser and embedded directly into your PDF. Never uploaded.")).toBeVisible();
  await expect(catalog.getByText("Don't have them nearby? Skip for now and add them later — you get 30 days of free edits.")).toBeVisible();

  // Let the page finish loading (its PDF chunk counts the pages once idle), then
  // from here on no request of any kind may leave the page.
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
  const requests: string[] = [];
  page.on("request", (r) => {
    if (!/^(blob|data):/.test(r.url())) requests.push(r.url());
  });
  await context.setOffline(true);

  await catalog.getByRole("button", { name: "Add a document" }).click();
  const item = catalog.getByTestId("catalog-item").first();
  // Quick picks for the title: the household has a dog and no car.
  await expect(item.getByRole("button", { name: "Pet passport" })).toBeVisible();
  await expect(item.getByRole("button", { name: "Car papers" })).toHaveCount(0);
  await item.getByRole("button", { name: "Passport", exact: true }).click();
  await expect(item.getByLabel("Document title")).toHaveValue("Passport");
  await item.getByLabel("Where the original is kept (optional)").fill("Grey box, wardrobe");
  await item.getByLabel("Expiry / renewal date (optional)").fill("2031-04");

  // Photo library and camera both: no capture attribute.
  const input = item.getByTestId("catalog-photo-input");
  await expect(input).toHaveAttribute("accept", "image/*");
  expect(await input.getAttribute("capture")).toBeNull();

  await input.setInputFiles({ name: "IMG_0001.jpg", mimeType: "image/jpeg", buffer: photo });
  await expect(item.getByTestId("catalog-thumb")).toBeVisible();
  await expect(catalog.getByTestId("photo-count")).toHaveText("1 / 8 photos attached");

  const [stored] = await storedPhotos(page);
  expect([stored.w, stored.h]).toEqual([1200, 900]);
  expect(stored.text.startsWith("\xff\xd8")).toBe(true);
  expect(stored.text).not.toContain("Exif");
  expect(stored.text).not.toContain("GPS");
  expect(stored.text).not.toContain("PhoneCam");
  expect(stored.size).toBeLessThan(photo.length);

  // Rotation is a setting, not a new JPEG.
  await item.getByRole("button", { name: "Rotate 90°" }).click();
  await expect(item.getByTestId("catalog-thumb")).toHaveAttribute("data-rotation", "90");
  expect((await storedPhotos(page))[0].text).toBe(stored.text);

  // The folder keeps the text only; the bytes are in IndexedDB, never in local storage.
  const folder = await page.evaluate(() => JSON.parse(localStorage.getItem("amiready.funnel.folder.v1") ?? "{}"));
  expect(folder.documents.catalog).toEqual([{ id: stored.id, title: "Passport", kept: "Grey box, wardrobe", expiry: "2031-04", photo: { w: 1200, h: 900, rotation: 90 } }]);
  const everything = await page.evaluate(() => Object.keys(localStorage).map((k) => localStorage.getItem(k)).join(""));
  expect(everything.length).toBeLessThan(10_000);

  // Adding, resizing, storing and rotating asked nothing of any server, not even this one.
  expect(requests).toEqual([]);

  // Survives a reload.
  await context.setOffline(false);
  await page.reload();
  await expect(page.getByTestId("catalog-thumb")).toBeVisible();
  await expect(page.getByTestId("catalog-thumb")).toHaveAttribute("data-rotation", "90");

});

test("a file the browser cannot read gets a clear message; 'Remove all photos' empties IndexedDB", async ({ page }) => {
  await openDocuments(page);
  const photo = await phonePhoto(page);
  const catalog = page.getByTestId("document-catalog");
  await catalog.getByRole("button", { name: "Add a document" }).click();
  await catalog.getByRole("button", { name: "Add a document" }).click();
  const [first, second] = [catalog.getByTestId("catalog-item").nth(0), catalog.getByTestId("catalog-item").nth(1)];

  await first.getByTestId("catalog-photo-input").setInputFiles({ name: "scan.heic", mimeType: "image/heic", buffer: Buffer.from("not an image the browser can decode") });
  await expect(first.getByRole("alert")).toHaveText("This browser can't read that file. Take a photo, or choose a JPG or PNG.");

  await first.getByTestId("catalog-photo-input").setInputFiles({ name: "a.jpg", mimeType: "image/jpeg", buffer: photo });
  await expect(first.getByTestId("catalog-thumb")).toBeVisible();
  await expect(first.getByRole("alert")).toHaveCount(0);
  await second.getByTestId("catalog-photo-input").setInputFiles({ name: "b.jpg", mimeType: "image/jpeg", buffer: photo });
  await expect(second.getByTestId("catalog-thumb")).toBeVisible();
  await expect(catalog.getByTestId("photo-count")).toHaveText("2 / 8 photos attached");
  expect(await storedPhotos(page)).toHaveLength(2);

  await catalog.getByRole("button", { name: "Remove all photos from this device" }).click();
  await catalog.getByRole("button", { name: "Yes, delete the photos" }).click();
  await expect(catalog.getByTestId("catalog-thumb")).toHaveCount(0);
  await expect(catalog.getByTestId("photo-count")).toHaveText("0 / 8 photos attached");
  await expect.poll(async () => (await storedPhotos(page)).length).toBe(0);
  // The list of documents stays.
  await expect(catalog.getByTestId("catalog-item")).toHaveCount(2);

  // Removing a document removes its photo too.
  await first.getByTestId("catalog-photo-input").setInputFiles({ name: "a.jpg", mimeType: "image/jpeg", buffer: photo });
  await expect(first.getByTestId("catalog-thumb")).toBeVisible();
  await first.getByRole("button", { name: "Remove this document 1" }).click();
  await expect(catalog.getByTestId("catalog-item")).toHaveCount(1);
  await expect.poll(async () => (await storedPhotos(page)).length).toBe(0);
});

test("photos reach /preview as blurred copies and the paid PDF as an appendix, with no request while either is made", async ({ page, context }) => {
  await openDocuments(page);
  const photo = await phonePhoto(page);
  const catalog = page.getByTestId("document-catalog");
  for (let i = 0; i < 3; i++) await catalog.getByRole("button", { name: "Add a document" }).click();
  const items = catalog.getByTestId("catalog-item");
  for (let i = 0; i < 3; i++) {
    await items.nth(i).getByTestId("catalog-photo-input").setInputFiles({ name: `p${i}.jpg`, mimeType: "image/jpeg", buffer: photo });
    await expect(items.nth(i).getByTestId("catalog-thumb")).toBeVisible();
  }
  await items.nth(0).getByRole("button", { name: "Passport", exact: true }).click();
  await items.nth(0).getByRole("button", { name: "Rotate 90°" }).click();
  // The live bar lists what the appendix will print.
  const bar = page.getByTestId("live-bar");
  await bar.locator("summary").click();
  await expect(bar.getByText("3 printable document copies (2 appendix pages)", { exact: true })).toBeVisible();

  // /preview, offline from the first byte after the page itself.
  await page.goto("/preview");
  await page.waitForLoadState("networkidle");
  const requests: string[] = [];
  page.on("request", (r) => {
    if (!/^(blob|data):/.test(r.url())) requests.push(r.url());
  });
  await context.setOffline(true);
  const thumbs = page.getByRole("list", { name: "Every page of your Red Folder" }).getByRole("button", { name: /A · Document copies/ });
  await expect(thumbs).toHaveCount(2);
  await thumbs.first().click();
  await expect(page.getByRole("figure").getByText("A · Document copies", { exact: true })).toBeVisible();
  await expect(page.getByTestId("showcase-page")).toBeVisible();
  // Like every /preview page, the appendix is blurred in its lower 55 % (e2e/preview-blur.spec.ts);
  // only the sharp DOCUMENT COPY labels cross it.
  for (const [i, thumb] of (await thumbs.all()).entries()) {
    await thumb.click();
    await page.waitForTimeout(150);
    const { bottom } = await sharpness(page.getByTestId("showcase-page").locator("canvas"));
    expect(bottom, `appendix page ${i + 1}`).toBeLessThan(0.006);
  }
  // The page under the overlay is a canvas; no <img> of a document is ever in the page.
  await expect(page.locator("img[src^='blob:']")).toHaveCount(0);
  expect(requests).toEqual([]);
  await context.setOffline(false);

  // The paid PDF, made in this browser after verify-purchase (stood in for here).
  await page.route("**/functions/v1/verify-purchase", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, purchaseId: "p-9", market: "nl", unlockToken: "T".repeat(43), receiptSent: true }) }),
  );
  await page.goto("/success?session_id=cs_test_e2e1234567899&m=nl");
  const link = page.getByRole("link", { name: "Download my Red Folder (PDF)" });
  await expect(link).toBeVisible();
  requests.length = 0;
  await context.setOffline(true);
  const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
  const { readFileSync } = await import("node:fs");
  const pdf = readFileSync((await download.path())!).toString("latin1");
  const images = pdf.match(/\/Subtype \/Image[^>]*/g) ?? [];
  expect(images).toHaveLength(3);
  expect(images.every((d) => d.includes("/DCTDecode"))).toBe(true);
  // The rotated photo went in upright: 900 wide, 1200 high.
  expect(images.filter((d) => /\/Width 900\b/.test(d) && /\/Height 1200\b/.test(d))).toHaveLength(1);
  expect(pdf).not.toContain("Exif");
  expect(requests).toEqual([]);
});
