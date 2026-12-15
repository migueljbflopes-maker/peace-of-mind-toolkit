// Renders the fictional families' Red Folders to WebP images for the landing
// hero and /preview: the Jansen family (NL, A4) to public/mockup/page-1..8.webp
// and the Smith family (US, Letter) to public/mockup/us/page-1..8.webp.
// Needs pdftoppm (poppler) and ImageMagick.
//
//   npm run mockup
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;

for (const [name, flag, dir] of [
  ["jansen", null, "public/mockup"],
  ["smith", "--smith", "public/mockup/us"],
]) {
  const work = mkdtempSync(join(tmpdir(), `mockup-${name}-`));
  const pdf = join(work, `${name}.pdf`);
  execFileSync("npx", ["vite-node", join(root, "scripts/render-red-folder-sample.ts"), pdf, ...(flag ? [flag] : [])], { stdio: "inherit", cwd: root });
  execFileSync("pdftoppm", ["-r", "120", "-png", pdf, join(work, "page")]);
  const out = join(root, dir);
  mkdirSync(out, { recursive: true });
  const pages = readdirSync(work)
    .filter((f) => /^page-\d+\.png$/.test(f))
    .sort((a, b) => parseInt(a.slice(5)) - parseInt(b.slice(5)));
  if (pages.length !== 8) throw new Error(`${name}: expected 8 pages, got ${pages.length}`);
  pages.forEach((file, i) => {
    const target = join(out, `page-${i + 1}.webp`);
    execFileSync("convert", [join(work, file), "-resize", "900x", "-strip", "-quality", "84", "-define", "webp:method=6", target]);
    console.log(`${target}: ${Math.round(statSync(target).size / 1024)} KB`);
  });
}
