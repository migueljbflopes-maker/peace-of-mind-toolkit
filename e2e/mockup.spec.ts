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
