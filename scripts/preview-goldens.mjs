// Renders the reference pages for e2e/preview-fidelity.spec.ts: the Jansen
// family (NL, A4) as the real PDF with the PREVIEW mark, rasterised by
// poppler, not by the app. The test compares /preview's canvas with them, so
// a change to the PDF layout needs these re-rendered. Needs pdftoppm.
// Usage: node scripts/preview-goldens.mjs
import { execFileSync } from "node:child_process";
import { mkdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const root = new URL("..", import.meta.url).pathname;
const out = join(root, "e2e/preview-goldens");
const GOLDEN_PAGES = [1, 5, 11, 12];
const GOLDEN_WIDTH = 300;

mkdirSync(out, { recursive: true });
const pdf = join(tmpdir(), "preview-golden-jansen.pdf");
execFileSync("npx", ["vite-node", join(root, "scripts/render-red-folder-sample.ts"), pdf, "--watermark"], { stdio: "inherit", cwd: root });
for (const n of GOLDEN_PAGES) {
  const base = join(out, `jansen-nl-p${n}`);
  rmSync(`${base}.png`, { force: true });
  execFileSync("pdftoppm", ["-f", String(n), "-l", String(n), "-singlefile", "-gray", "-png", "-scale-to-x", String(GOLDEN_WIDTH), "-scale-to-y", "-1", pdf, `${base}.tmp`]);
  renameSync(`${base}.tmp.png`, `${base}.png`);
}
console.log(`Reference pages written to ${out}`);
