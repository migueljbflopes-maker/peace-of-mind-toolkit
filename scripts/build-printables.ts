// The free blank printables (SEO_MASTERPLAN decision D2), written to
// public/printables/ and committed: a fridge emergency sheet and 3 ICE wallet
// cards, each on A4 and US Letter. Rerun after changing
// src/funnel/pdf/blankPrintables.ts:
//   npm run printables
import { mkdirSync, writeFileSync } from "node:fs";
import QRCode from "qrcode";
import { buildBlankFridgeSheet, buildBlankIceCards, type PaperFormat } from "../src/funnel/pdf/blankPrintables";
import { ORIGIN } from "../src/seo/routes";

const out = new URL("../public/printables/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });

const SHEETS = [
  ["blank-fridge-emergency-sheet", buildBlankFridgeSheet],
  ["blank-ice-wallet-cards", buildBlankIceCards],
] as const;

for (const [name, build] of SHEETS) {
  for (const format of ["a4", "letter"] as PaperFormat[]) {
    // US Letter is the US paper: start in the US market. A4 starts in the
    // visitor's market (the Netherlands by default).
    const q = new URLSearchParams({ ...(format === "letter" ? { m: "us" } : {}), utm_source: "printable", utm_medium: "pdf", utm_campaign: name });
    const startUrl = `${ORIGIN}/start?${q}`;
    const qr = QRCode.create(startUrl, { errorCorrectionLevel: "M" }).modules;
    const doc = build({ format, startUrl, qr: { size: qr.size, get: (r, c) => Boolean(qr.get(r, c)) } });
    const file = `${out}${name}-${format}.pdf`;
    writeFileSync(file, Buffer.from(doc.output("arraybuffer")));
    console.log(`${file}: ${doc.getNumberOfPages()} page(s)`);
  }
}
