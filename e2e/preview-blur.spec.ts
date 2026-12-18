import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { JANSEN_CHECK, JANSEN_FOLDER } from "../src/funnel/pdf/jansenFixture";
import { sharpness } from "./helpers/sharpness";

// Owner decision 2026-12-17: every page /preview paints (cover, sections
// 01–06, modules, fridge sheet, cut-out kit, appendix) keeps its top 45 %
// sharp and has its lower 55 % blurred into the canvas's own pixels
// (src/funnel/preview/paintPage.ts). Read here from the canvas itself, which
// is what saving it as a PNG would give. The appendix is checked in
// e2e/document-copies.spec.ts, where photos are added.

async function seed(page: Page) {
  await page.addInitScript(
    ([check, folder]) => {
      localStorage.setItem("amiready.funnel.check.v1", check);
      localStorage.setItem("amiready.funnel.folder.v1", folder);
    },
    [JSON.stringify(JANSEN_CHECK), JSON.stringify(JANSEN_FOLDER)] as const,
  );
}

test("every /preview page is sharp in its top 45 % and has no readable edge in its lower 55 %", async ({ page }) => {
  await seed(page);
  await page.goto("/preview");
  await expect(page.getByText(/^Page \d+ of 13$/)).toBeVisible();
  const canvas = page.getByTestId("showcase-page").locator("canvas");
  for (let n = 1; n <= 13; n++) {
    await page.getByRole("button", { name: new RegExp(`^Page ${n}: `) }).click();
    await expect(page.getByTestId("showcase-page")).toHaveAttribute("data-page", String(n));
    // Painting happens in an effect after the page switches.
    await page.waitForTimeout(100);
    const { top, bottom } = await sharpness(canvas);
    // Measured on Chrome 2026-12: printed text gives 3–7 % edge pixels; the
    // blurred band 0–0.04 % (where the sharp PREVIEW mark crosses a dark blur).
    expect(top, `page ${n}: top 45 % shows the page`).toBeGreaterThan(0.02);
    expect(bottom, `page ${n}: lower 55 % blurred`).toBeLessThan(0.002);
  }
});

test("the blurred band still shows that the page goes on: shapes of ink, not blank paper", async ({ page }) => {
  await seed(page);
  await page.goto("/preview");
  await page.getByRole("button", { name: /^Page 3: / }).click();
  await expect(page.getByTestId("showcase-page")).toHaveAttribute("data-page", "3");
  await page.waitForTimeout(100);
  const darkest = await page
    .getByTestId("showcase-page")
    .locator("canvas")
    .evaluate((el: HTMLCanvasElement) => {
      const { data } = el.getContext("2d")!.getImageData(0, Math.round(el.height * 0.5), el.width, Math.round(el.height * 0.45));
      let min = 255;
      for (let i = 0; i < data.length; i += 4) min = Math.min(min, 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      return min;
    });
  // Darker than the light grey PREVIEW mark (176): blurred ink is there.
  expect(darkest).toBeLessThan(150);
});
