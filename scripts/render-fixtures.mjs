// Renders the Red Folder v2 test households A–D in NL, UK and US to PDF and
// PNG, for the visual check in docs/PDF_DESIGN_SPEC.md section 7. Needs
// pdftoppm (poppler) and ImageMagick. Usage:
//   npm run fixtures:render [-- out-dir]      (default /tmp/red-folder-fixtures)
// Writes <id>-<market>.pdf, its pages as PNG, and <id>-<market>-sheet.png
// with every page side by side.
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const out = process.argv[2] ?? "/tmp/red-folder-fixtures";
mkdirSync(out, { recursive: true });

for (const id of ["A", "B", "C", "D"]) {
  for (const market of ["nl", "uk", "us"]) {
    const name = `${id}-${market}`;
    const pdf = join(out, `${name}.pdf`);
    execFileSync("npx", ["vite-node", join(root, "scripts/render-red-folder-sample.ts"), pdf, `--fixture=${id}`, `--market=${market}`], { stdio: "inherit", cwd: root });
    execFileSync("pdftoppm", ["-r", "70", "-png", pdf, join(out, name)]);
    const pages = readdirSync(out)
      .filter((f) => f.startsWith(`${name}-`) && /-\d+\.png$/.test(f))
      .sort((a, b) => parseInt(a.match(/(\d+)\.png$/)[1]) - parseInt(b.match(/(\d+)\.png$/)[1]))
      .map((f) => join(out, f));
    execFileSync("convert", [...pages, "-bordercolor", "#999", "-border", "1", "+append", join(out, `${name}-sheet.png`)]);
  }
}
console.log(`Fixtures written to ${out}`);
