import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { JANSEN_CHECK, JANSEN_FOLDER } from "../src/funnel/pdf/jansenFixture";

// /preview paints the household's pages on a canvas from a recording of the
// PDF code ("record and repaint"). Here each painted page is compared, pixel
// by pixel, with the same page of the real PDF as poppler rasterises it
// (e2e/preview-goldens, from scripts/preview-goldens.mjs). A canvas that
// drifts from the PDF (a missing line, a moved block, a wrong font) fails.
// Only the top 43 % is compared: below it /preview blurs every page on
// purpose (owner decision 2026-12-17, e2e/preview-blur.spec.ts).

// The date the reference PDF was made with: it prints on every page.
const MADE_AT = new Date("2026-12-15T12:00:00Z");
const WIDTH = 300;
const HEIGHT = 425;
const PAGES = [1, 5, 11, 12];
/** Rows compared: the sharp top of the page, above the blur and its fade. */
const SHARP_ROWS = Math.floor(HEIGHT * 0.43);

async function seed(page: Page) {
  await page.clock.setFixedTime(MADE_AT);
  await page.addInitScript(
    ([check, folder]) => {
      localStorage.setItem("amiready.funnel.check.v1", check);
      localStorage.setItem("amiready.funnel.folder.v1", folder);
    },
    [JSON.stringify(JANSEN_CHECK), JSON.stringify(JANSEN_FOLDER)] as const,
  );
}

const golden = (n: number) => `data:image/png;base64,${readFileSync(new URL(`./preview-goldens/jansen-nl-p${n}.png`, import.meta.url)).toString("base64")}`;

/** Grey levels of the shown canvas and of a reference PNG, both scaled to WIDTH × HEIGHT, compared in the page. */
async function compare(page: Page, reference: string) {
  return page.getByTestId("showcase-page").locator("canvas").evaluate(
    async (canvas: HTMLCanvasElement, { reference, width, height: full, rows }) => {
      const grey = (source: CanvasImageSource) => {
        const c = document.createElement("canvas");
        c.width = width;
        c.height = full;
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, width, full);
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(source, 0, 0, width, full);
        const { data } = ctx.getImageData(0, 0, width, rows);
        const out = new Float32Array(width * rows);
        for (let i = 0; i < out.length; i++) out[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
        return out;
      };
      const img = new Image();
      img.src = reference;
      await img.decode();
      const height = rows;
      const a = grey(canvas);
      const b = grey(img);
      // A 3 × 3 box blur on both sides absorbs anti-aliasing and sub-pixel glyph placement.
      const blur = (g: Float32Array) => {
        const o = new Float32Array(g.length);
        for (let y = 0; y < height; y++)
          for (let x = 0; x < width; x++) {
            let s = 0;
            let n = 0;
            for (let dy = -1; dy <= 1; dy++)
              for (let dx = -1; dx <= 1; dx++) {
                const yy = y + dy;
                const xx = x + dx;
                if (yy < 0 || yy >= height || xx < 0 || xx >= width) continue;
                s += g[yy * width + xx];
                n++;
              }
            o[y * width + x] = s / n;
          }
        return o;
      };
      const ba = blur(a);
      const bb = blur(b);
      let sum = 0;
      let off = 0;
      for (let i = 0; i < ba.length; i++) {
        const d = Math.abs(ba[i] - bb[i]);
        sum += d;
        if (d > 48) off++;
      }
      return { mean: sum / ba.length, off: off / ba.length };
    },
    { reference, width: WIDTH, height: HEIGHT, rows: SHARP_ROWS },
  );
}

async function open(page: Page, n: number) {
  await page.getByRole("button", { name: new RegExp(`^Page ${n}: `) }).click();
  await expect(page.getByTestId("showcase-page")).toHaveAttribute("data-page", String(n));
  // Painting happens in an effect after the page switches.
  await page.waitForTimeout(100);
}

test("each painted page matches the real PDF page, as poppler draws it", async ({ page }) => {
  await seed(page);
  await page.goto("/preview");
  await expect(page.getByText("Page 11 of 15")).toBeVisible();

  for (const n of PAGES) {
    await open(page, n);
    const { mean, off } = await compare(page, golden(n));
    // Measured 2026-12-18 on the sharp top 43 % only, which is denser than a
    // whole page: the same page differs by a mean of 4–8.2 grey levels (CI
    // Chromium 8.1 on page 12) and 0.4–1.4 % of pixels; two different pages
    // by 16–23 and 10–19 %.
    expect(mean, `page ${n}: mean grey difference`).toBeLessThan(10);
    expect(off, `page ${n}: share of clearly different pixels`).toBeLessThan(0.02);
  }
});

test("the comparison is strict enough to tell two pages apart", async ({ page }) => {
  await seed(page);
  await page.goto("/preview");
  await open(page, 11);
  const { mean, off } = await compare(page, golden(12));
  expect(mean).toBeGreaterThan(10);
  expect(off).toBeGreaterThan(0.05);
});
