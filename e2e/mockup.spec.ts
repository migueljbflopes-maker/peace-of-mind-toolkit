import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

// Conversion sprint C8 (docs/BOARD_DECISIONS.md sections 2 and 7): the hero
// shows the PDF mockup (fictional Jansen family) above the fold on desktop
// and on a phone, instead of the background photo.

async function mockupAboveTheFold(page: Page) {
  await page.goto("/");
  const front = page.getByRole("img", { name: /Page 1 of the Red Folder/ }).locator("visible=true");
  await expect(front).toBeVisible();
  const loaded = await front.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0);
  expect(loaded).toBe(true);
  const box = (await front.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(box.y).toBeLessThan(viewport.height);
  expect(box.height).toBeGreaterThan(120);
  // The old photo is gone from the hero.
  const background = await page.locator("section").first().evaluate((s) => getComputedStyle(s).backgroundImage);
  expect(background).not.toContain(".jpg");
}

test("on a phone, the Red Folder mockup is above the fold", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockupAboveTheFold(page);
});

test("on a desktop, the Red Folder mockup is above the fold", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 800 });
  await mockupAboveTheFold(page);
});

test("all eight mockup pages are served: Jansen (NL, A4), Hughes (UK, A4) and Smith (US, Letter)", async ({ page }) => {
  await page.goto("/");
  const served = await page.evaluate(async () => {
    const results: string[] = [];
    for (const dir of ["", "uk/", "us/"]) {
      for (let n = 1; n <= 8; n++) {
        const response = await fetch(`/mockup/${dir}page-${n}.webp`);
        results.push(`${response.status} ${response.headers.get("content-type")}`);
      }
    }
    return results;
  });
  expect(served).toEqual(Array(24).fill("200 image/webp"));
});

test("/us shows the Smith family's Letter folder", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 800 });
  await page.goto("/us");
  await expect(page.getByRole("figure", { name: "Example Red Folder for the fictional Smith family" }).locator("visible=true")).toBeVisible();
  await expect(page.getByRole("img", { name: /Page 1 of the Red Folder/ }).locator("visible=true")).toHaveAttribute("src", "/mockup/us/page-1.webp");
});

test("/uk shows the Hughes family's A4 folder", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 800 });
  await page.goto("/uk");
  await expect(page.getByRole("figure", { name: "Example Red Folder for the fictional Hughes family" }).locator("visible=true")).toBeVisible();
  await expect(page.getByRole("img", { name: /Page 1 of the Red Folder/ }).locator("visible=true")).toHaveAttribute("src", "/mockup/uk/page-1.webp");
});

// C15c: the public mockups show the structure, not a copyable template.
// Every page is at most 560 px wide. Page 1 keeps its top half readable and
// blurs the rest (no dark, sharp text in its lowest 40%); pages 2 to 8 draw
// only their top part: the lower half of each image is blank paper.
// The 2400 px files are for the banners only and are never in public/.
test("public mockups are small, and pages 2 to 8 are cut below their top part", async ({ page }) => {
  await page.goto("/");
  const report = await page.evaluate(async () => {
    const out: { src: string; width: number; inkBelowHalf: number; darkLowest: number }[] = [];
    for (const dir of ["", "uk/", "us/"]) {
      for (const n of [1, 2, 3, 4, 5, 6, 7, 8, "7-hero"]) {
        const src = `/mockup/${dir}page-${n}.webp`;
        const img = new Image();
        img.src = src;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        const half = Math.floor(img.naturalHeight / 2);
        const data = ctx.getImageData(0, half, img.naturalWidth, img.naturalHeight - half).data;
        let ink = 0;
        for (let i = 0; i < data.length; i += 4) if (data[i] < 200 || data[i + 1] < 200 || data[i + 2] < 200) ink++;
        const low = Math.floor(img.naturalHeight * 0.6);
        const lowest = ctx.getImageData(0, low, img.naturalWidth, img.naturalHeight - low).data;
        let dark = 0;
        for (let i = 0; i < lowest.length; i += 4) if (lowest[i] < 120 && lowest[i + 1] < 120 && lowest[i + 2] < 120) dark++;
        out.push({ src, width: img.naturalWidth, inkBelowHalf: ink, darkLowest: dark });
      }
    }
    return out;
  });
  for (const { src, width, inkBelowHalf, darkLowest } of report) {
    expect(width, src).toBeLessThanOrEqual(560);
    if (src.endsWith("page-1.webp") || src.endsWith("page-7-hero.webp")) expect(darkLowest, src).toBe(0);
    else expect(inkBelowHalf, src).toBe(0);
  }
});
