// Writes a sample Red Folder PDF: the Jansen family (NL, A4) by default, or
// the Smith family (US, Letter) with --smith. Usage:
//   npx vite-node scripts/render-red-folder-sample.ts [out.pdf] [--smith]
import { writeFileSync } from "node:fs";
import { buildRedFolderPdf } from "../src/funnel/pdf/redFolderPdf";
import { JANSEN_CHECK, JANSEN_FOLDER } from "../src/funnel/pdf/jansenFixture";
import { SMITH_CHECK, SMITH_FOLDER } from "../src/funnel/pdf/smithFixture";
import { MARKETS } from "../src/funnel/markets/registry";

const args = process.argv.slice(2);
const smith = args.includes("--smith");
const out = args.find((a) => !a.startsWith("--")) ?? (smith ? "/tmp/smith.pdf" : "/tmp/jansen.pdf");
const doc = buildRedFolderPdf(
  smith
    ? { folder: SMITH_FOLDER, check: SMITH_CHECK, market: MARKETS.us, updatedAt: new Date("2026-12-15T12:00:00Z") }
    : { folder: JANSEN_FOLDER, check: JANSEN_CHECK, market: MARKETS.nl, updatedAt: new Date("2026-12-15T12:00:00Z") },
);
writeFileSync(out, Buffer.from(doc.output("arraybuffer")));
console.log(`${out}: ${doc.getNumberOfPages()} pages`);
