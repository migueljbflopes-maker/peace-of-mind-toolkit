// Writes the Jansen sample PDF to the path given (default /tmp/jansen.pdf).
import { writeFileSync } from "node:fs";
import { buildRedFolderPdf } from "../src/funnel/pdf/redFolderPdf";
import { JANSEN_CHECK, JANSEN_FOLDER } from "../src/funnel/pdf/jansenFixture";

const out = process.argv[2] ?? "/tmp/jansen.pdf";
const doc = buildRedFolderPdf({ folder: JANSEN_FOLDER, check: JANSEN_CHECK, updatedAt: new Date("2026-12-15T12:00:00Z") });
writeFileSync(out, Buffer.from(doc.output("arraybuffer")));
console.log(`${out}: ${doc.getNumberOfPages()} pages`);
