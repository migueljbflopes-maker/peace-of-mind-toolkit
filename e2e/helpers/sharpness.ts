import type { Locator } from "@playwright/test";

/**
 * Sharp edges in a /preview page canvas, read from its own pixels (what
 * "save image as" would give). A sharp edge is two neighbouring pixels that
 * differ by more than EDGE grey levels: the edge of printed text. The light
 * grey PREVIEW mark (176 on white) stays under it on paper.
 *
 * `top`: share of the canvas's rows above `split` that are sharp edges;
 * `bottom`: the same below `split` (plus a 1 % margin for the fade).
 */
export async function sharpness(canvas: Locator, split = 0.45) {
  return canvas.evaluate((el: HTMLCanvasElement, split) => {
    const ctx = el.getContext("2d")!;
    const { width, height } = el;
    const { data } = ctx.getImageData(0, 0, width, height);
    const EDGE = 100;
    const lum = (i: number) => 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    const cut = Math.round(height * split);
    const below = Math.round(height * (split + 0.01));
    let top = 0;
    let bottom = 0;
    for (let y = 0; y < height - 1; y++) {
      if (y >= cut - Math.round(height * 0.02) && y < below) continue;
      for (let x = 0; x < width - 1; x++) {
        const i = y * width + x;
        const l = lum(i);
        if (Math.abs(l - lum(i + 1)) > EDGE || Math.abs(l - lum(i + width)) > EDGE) {
          if (y < cut) top++;
          else bottom++;
        }
      }
    }
    const topRows = cut - Math.round(height * 0.02);
    return { top: top / (topRows * width), bottom: bottom / ((height - 1 - below) * width), width, height };
  }, split);
}
