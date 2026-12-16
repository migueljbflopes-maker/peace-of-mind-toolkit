// Renders the fictional families' Red Folders to WebP images for the landing
// pages and /preview, one family per market:
//   NL  Jansen (A4)       -> public/mockup/page-1..8.webp
//   UK  Hughes (A4)       -> public/mockup/uk/page-1..8.webp
//   US  Smith (US Letter) -> public/mockup/us/page-1..8.webp
// Web images: page 1 at 560 px with its lower half blurred, pages 2 to 8
// cut (see pageOne and cutPage). With --hires <dir>, it also writes 2400 px
// wide WebPs to <dir>/{nl,uk,us}/ for banners and ads (not served by the app).
// Needs pdftoppm (poppler) and ImageMagick.
//
//   npm run mockup
//   npm run mockup -- --hires /path/to/banners/assets
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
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

// Public images (C15c): enough to see the structure, not a template to copy.
// Page 1 is the hero; pages 2 to 8 keep only their top part and fade into
// blank paper. The full pages at 2400 px go to --hires (banners) only.
const PAGE_ONE_WIDTH = 560;
const PAGE_ONE_SHARP = 0.5; // page 1: top half sharp, then blurred
const CUT_WIDTH = 560;
const KEEP = 0.3; // share of the page height kept sharp
const FADE = 0.12; // then faded to white

// Page 1 sells the product: its top half (address, emergency number,
// contacts, the first two people) stays readable; the rest is blurred so the
// layout shows but the text cannot be read or copied.
function pageOne(src, target) {
  const small = `${target}.png`;
  execFileSync("convert", [src, "-resize", `${PAGE_ONE_WIDTH}x`, small]);
  const h = parseInt(execFileSync("identify", ["-format", "%h", small]).toString(), 10);
  const sharp = Math.round(h * PAGE_ONE_SHARP);
  const fade = Math.round(h * 0.06);
  execFileSync("convert", [
    small,
    "(", "+clone", "-blur", "0x5", ")",
    "(",
    "-size", `${PAGE_ONE_WIDTH}x${sharp}`, "xc:black",
    "-size", `${PAGE_ONE_WIDTH}x${fade}`, "gradient:black-white",
    "-size", `${PAGE_ONE_WIDTH}x${h - sharp - fade}`, "xc:white",
    "-append",
    ")",
    "-composite", "-strip", "-quality", "84", "-define", "webp:method=6", target,
  ]);
  rmSync(small);
  console.log(`${target}: ${Math.round(statSync(target).size / 1024)} KB (page 1)`);
}

function cutPage(src, target) {
  const small = `${target}.png`;
  execFileSync("convert", [src, "-resize", `${CUT_WIDTH}x`, small]);
  const h = parseInt(execFileSync("identify", ["-format", "%h", small]).toString(), 10);
  const keep = Math.round(h * KEEP);
  const fade = Math.round(h * FADE);
  // The mask is black where the page shows and white where it is covered.
  execFileSync("convert", [
    small,
    "(", "-size", `${CUT_WIDTH}x${h}`, "xc:white", ")",
    "(",
    "-size", `${CUT_WIDTH}x${keep}`, "xc:black",
    "-size", `${CUT_WIDTH}x${fade}`, "gradient:black-white",
    "-size", `${CUT_WIDTH}x${h - keep - fade}`, "xc:white",
    "-append",
    ")",
    "-composite", "-strip", "-quality", "84", "-define", "webp:method=6", target,
  ]);
  rmSync(small);
  console.log(`${target}: ${Math.round(statSync(target).size / 1024)} KB (cut)`);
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
    if (i === 0) pageOne(join(work, file), join(out, "page-1.webp"));
    else cutPage(join(work, file), join(out, `page-${i + 1}.webp`));
    // The fridge sheet as a hero (?angle=fridge, C15e), treated like page 1.
    if (i === 6) pageOne(join(work, file), join(out, "page-7-hero.webp"));
    if (big) webp(join(work, file), 2400, join(big, `page-${i + 1}.webp`), 90);
  });
}
