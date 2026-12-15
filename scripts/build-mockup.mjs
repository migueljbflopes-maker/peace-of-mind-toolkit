// Conversion sprint C8: renders the fictional Jansen family's Red Folder to
// six WebP images in public/mockup/ (page-1.webp … page-6.webp), used by the
// landing hero and by /preview. Needs pdftoppm (poppler) and ImageMagick.
//
//   npm run mockup
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const out = join(root, "public/mockup");
const work = mkdtempSync(join(tmpdir(), "mockup-"));
const pdf = join(work, "jansen.pdf");

execFileSync("npx", ["vite-node", join(root, "scripts/render-red-folder-sample.ts"), pdf], { stdio: "inherit", cwd: root });
execFileSync("pdftoppm", ["-r", "110", "-png", pdf, join(work, "page")]);
mkdirSync(out, { recursive: true });

const pages = readdirSync(work).filter((f) => /^page-\d+\.png$/.test(f)).sort((a, b) => parseInt(a.slice(5)) - parseInt(b.slice(5)));
if (pages.length !== 6) throw new Error(`expected 6 pages, got ${pages.length}`);
pages.forEach((file, i) => {
  const target = join(out, `page-${i + 1}.webp`);
  execFileSync("convert", [join(work, file), "-resize", "900x", "-strip", "-quality", "82", "-define", "webp:method=6", target]);
  console.log(`${target}: ${Math.round(statSync(target).size / 1024)} KB`);
});
