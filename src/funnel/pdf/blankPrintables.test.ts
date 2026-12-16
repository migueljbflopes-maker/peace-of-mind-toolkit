import { describe, expect, it } from "vitest";
import QRCode from "qrcode";
import { MIN_PT, PEN_GAP, penLog, textLog } from "./layout";
import { blankCardRects, buildBlankFridgeSheet, buildBlankIceCards, type PaperFormat } from "./blankPrintables";

// The free blank printables (D2) follow the v2 print rules of the folder
// (src/funnel/pdf/printRules.test.ts): no type under 8 pt, 8 mm to write,
// crop marks on every wallet card, one page, a link to /start.

const START = "https://am-i-ready.com/start?utm_source=printable";
const qrm = QRCode.create(START, { errorCorrectionLevel: "M" }).modules;
const qr = { size: qrm.size, get: (r: number, c: number) => Boolean(qrm.get(r, c)) };

const CASES = (["a4", "letter"] as PaperFormat[]).flatMap((format) => [
  { name: `fridge sheet, ${format}`, build: () => buildBlankFridgeSheet({ format, startUrl: START, qr, compress: false }) },
  { name: `ICE cards, ${format}`, build: () => buildBlankIceCards({ format, startUrl: START, qr, compress: false }) },
]);

describe("blank printables (D2) on the v2 print rules", () => {
  it.each(CASES)("$name: one page, nothing under 8 pt, the link to /start", ({ build }) => {
    const doc = build();
    expect(doc.getNumberOfPages()).toBe(1);
    expect(textLog(doc).filter((l) => l.size < MIN_PT)).toEqual([]);
    expect(textLog(doc).map((l) => l.text)).toContain("am-i-ready.com/start");
    expect(doc.output()).toContain(START);
    expect(textLog(doc).some((l) => /8-page|8 pages|six questions/i.test(l.text))).toBe(false);
  });

  it.each(CASES)("$name: lines to write on are at least 8 mm apart (wallet cards excepted)", ({ build }) => {
    const lines = penLog(build());
    const tooClose: string[] = [];
    for (const a of lines)
      for (const b of lines) {
        if (a === b || b.y <= a.y) continue;
        const overlap = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
        if (overlap > 1 && b.y - a.y < PEN_GAP - 0.05) tooClose.push(`y${a.y.toFixed(1)}→${b.y.toFixed(1)}`);
      }
    expect(tooClose).toEqual([]);
  });

  it.each(["a4", "letter"] as PaperFormat[])("ICE cards, %s: 3 cards of 54 × 85.6 mm, each with 8 crop marks, inside the page", (format) => {
    const doc = buildBlankIceCards({ format, startUrl: START, qr });
    const width = doc.internal.pageSize.getWidth();
    const cards = blankCardRects(doc);
    expect(cards).toHaveLength(3);
    for (const c of cards) {
      expect([c.w, c.h, c.marks]).toEqual([54, 85.6, 8]);
      expect(c.x - 4).toBeGreaterThan(0);
      expect(c.x + c.w + 4).toBeLessThan(width);
    }
  });
});
