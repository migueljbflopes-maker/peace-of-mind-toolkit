// Renders the fictional families' Red Folders to WebP images for the landing
// pages and /preview, one family per market:
//   NL  Jansen (A4)       -> public/mockup/page-1..8.webp
//   UK  Hughes (A4)       -> public/mockup/uk/page-1..8.webp
//   US  Smith (US Letter) -> public/mockup/us/page-1..8.webp
// Web images are 900 px wide. With --hires <dir>, it also writes 2400 px
// wide WebPs to <dir>/{nl,uk,us}/ for banners and ads (not served by the app).
// Needs pdftoppm (poppler) and ImageMagick.
//
//   npm run mockup
//   npm run mockup -- --hires /path/to/banners/assets
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const args = process.argv.slice(2);
const hiresAt = args.indexOf("--hires");
const hires = hiresAt >= 0 ? args[hiresAt + 1] : null;
if (hiresAt >= 0 && !hires) throw new Error("--hires needs a directory");

const FAMILIES = [
  ["jansen", null, "public/mockup", "nl"],
  ["hughes", "--hughes", "public/mockup/uk", "uk"],
  ["smith", "--smith", "public/mockup/us", "us"],
];

function webp(src, width, target, quality) {
  execFileSync("convert", [src, "-resize", `${width}x`, "-strip", "-quality", String(quality), "-define", "webp:method=6", target]);
  console.log(`${target}: ${Math.round(statSync(target).size / 1024)} KB`);
}

for (const [name, flag, dir, market] of FAMILIES) {
  const work = mkdtempSync(join(tmpdir(), `mockup-${name}-`));
  const pdf = join(work, `${name}.pdf`);
  execFileSync("npx", ["vite-node", join(root, "scripts/render-red-folder-sample.ts"), pdf, ...(flag ? [flag] : [])], { stdio: "inherit", cwd: root });
  // 120 dpi is enough for 900 px; 300 dpi for 2400 px.
  execFileSync("pdftoppm", ["-r", hires ? "300" : "120", "-png", pdf, join(work, "page")]);
  const pages = readdirSync(work)
    .filter((f) => /^page-\d+\.png$/.test(f))
    .sort((a, b) => parseInt(a.slice(5)) - parseInt(b.slice(5)));
  if (pages.length !== 8) throw new Error(`${name}: expected 8 pages, got ${pages.length}`);
  const out = join(root, dir);
  mkdirSync(out, { recursive: true });
  const big = hires ? join(hires, market) : null;
  if (big) mkdirSync(big, { recursive: true });
  pages.forEach((file, i) => {
    webp(join(work, file), 900, join(out, `page-${i + 1}.webp`), 84);
    if (big) webp(join(work, file), 2400, join(big, `page-${i + 1}.webp`), 90);
  });
}
