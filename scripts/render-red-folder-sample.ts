// Writes a sample Red Folder PDF: the Jansen family (NL, A4) by default, or
// the Smith family (US, Letter) with --smith, or the Hughes family (UK, A4)
// with --hughes. Usage:
//   npx vite-node scripts/render-red-folder-sample.ts [out.pdf] [--smith|--hughes]
import { writeFileSync } from "node:fs";
import { buildRedFolderPdf } from "../src/funnel/pdf/redFolderPdf";
import { JANSEN_CHECK, JANSEN_FOLDER } from "../src/funnel/pdf/jansenFixture";
import { SMITH_CHECK, SMITH_FOLDER } from "../src/funnel/pdf/smithFixture";
import { HUGHES_CHECK, HUGHES_FOLDER } from "../src/funnel/pdf/hughesFixture";
import { MARKETS } from "../src/funnel/markets/registry";

const args = process.argv.slice(2);
const family = args.includes("--smith") ? "smith" : args.includes("--hughes") ? "hughes" : "jansen";
const out = args.find((a) => !a.startsWith("--")) ?? `/tmp/${family}.pdf`;
const updatedAt = new Date("2026-12-15T12:00:00Z");
const doc = buildRedFolderPdf(
  family === "smith"
    ? { folder: SMITH_FOLDER, check: SMITH_CHECK, market: MARKETS.us, updatedAt }
    : family === "hughes"
      ? { folder: HUGHES_FOLDER, check: HUGHES_CHECK, market: MARKETS.uk, updatedAt }
      : { folder: JANSEN_FOLDER, check: JANSEN_CHECK, market: MARKETS.nl, updatedAt },
);
writeFileSync(out, Buffer.from(doc.output("arraybuffer")));
console.log(`${out}: ${doc.getNumberOfPages()} pages`);
