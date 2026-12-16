// Writes a sample Red Folder PDF: the Jansen family (NL, A4) by default, or
// the Smith family (US, Letter) with --smith, or the Hughes family (UK, A4)
// with --hughes, or a Red Folder v2 test household with --fixture=A..D
// --market=nl|uk|us. Usage:
//   npx vite-node scripts/render-red-folder-sample.ts [out.pdf] [--smith|--hughes]
//   npx vite-node scripts/render-red-folder-sample.ts out.pdf --fixture=B --market=us
// --watermark adds the PREVIEW mark that /preview paints (scripts/preview-goldens.mjs).
import { writeFileSync } from "node:fs";
import { buildRedFolderPdf } from "../src/funnel/pdf/redFolderPdf";
import { JANSEN_CHECK, JANSEN_FOLDER } from "../src/funnel/pdf/jansenFixture";
import { SMITH_CHECK, SMITH_FOLDER } from "../src/funnel/pdf/smithFixture";
import { HUGHES_CHECK, HUGHES_FOLDER } from "../src/funnel/pdf/hughesFixture";
import { MARKETS } from "../src/funnel/markets/registry";
import { V2_FIXTURES } from "../src/funnel/pdf/fixtures/v2";
import { fixtureInput } from "../src/funnel/pdf/fixtures/render";
import type { MarketId } from "../src/funnel/markets/types";

const args = process.argv.slice(2);
const option = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
const fixture = V2_FIXTURES.find((f) => f.id === option("fixture"));
const family = fixture ? `fixture-${fixture.id}-${option("market") ?? "nl"}` : args.includes("--smith") ? "smith" : args.includes("--hughes") ? "hughes" : "jansen";
const out = args.find((a) => !a.startsWith("--")) ?? `/tmp/${family}.pdf`;
const updatedAt = new Date("2026-12-15T12:00:00Z");
const doc = buildRedFolderPdf(
  fixture
    ? fixtureInput(fixture, (option("market") ?? "nl") as MarketId)
    : family === "smith"
    ? { folder: SMITH_FOLDER, check: SMITH_CHECK, market: MARKETS.us, updatedAt }
    : family === "hughes"
      ? { folder: HUGHES_FOLDER, check: HUGHES_CHECK, market: MARKETS.uk, updatedAt }
      : { folder: JANSEN_FOLDER, check: JANSEN_CHECK, market: MARKETS.nl, updatedAt },
  { previewWatermark: args.includes("--watermark") },
);
writeFileSync(out, Buffer.from(doc.output("arraybuffer")));
console.log(`${out}: ${doc.getNumberOfPages()} pages`);
