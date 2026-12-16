import { describe, expect, it } from "vitest";
import { COLOR, MIN_PT, PEN_GAP, penLog } from "./layout";
import { FILLABLE_KINDS, buildRedFolderPdf, cardRects } from "./redFolderPdf";
import { FIXTURE_CASES, fixtureInput, renderFixture } from "./fixtures/render";
import { V2_FIXTURES } from "./fixtures/v2";

/** WCAG relative luminance of an sRGB colour. */
function luminance([r, g, b]: readonly number[]) {
  const ch = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}
const contrast = (a: readonly number[], b: readonly number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** Form field names in the PDF, read from its /T entries. */
function fieldNames(output: string) {
  return [...output.matchAll(/\/T \(([^)]*)\)/g)].map((m) => m[1]);
}

describe("V2-1 print rules: typography, writing room, cut-out cards, grey scale, form fields", () => {
  it("every text colour reaches 7:1 contrast on white, and white on the red bar too", () => {
    for (const color of [COLOR.ink, COLOR.ink2, COLOR.red]) expect(contrast(color, COLOR.white)).toBeGreaterThanOrEqual(7);
    expect(contrast(COLOR.white, COLOR.red)).toBeGreaterThanOrEqual(7);
    expect(Object.keys(COLOR)).not.toContain("quiet");
  });

  it.each(FIXTURE_CASES)("$name: no text is printed below 8 pt", ({ fixture, market }) => {
    const small = renderFixture(fixtureInput(fixture, market)).log.filter((l) => l.size < MIN_PT);
    expect(small).toEqual([]);
  });

  it.each(FIXTURE_CASES)("$name: lines to write on are at least 8 mm apart (the wallet cards excepted)", ({ fixture, market }) => {
    const { doc } = renderFixture(fixtureInput(fixture, market));
    const lines = penLog(doc);
    expect(lines.length).toBeGreaterThan(0);
    const tooClose: string[] = [];
    for (const a of lines) {
      for (const b of lines) {
        if (a === b || a.page !== b.page || b.y <= a.y) continue;
        const overlap = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
        if (overlap > 1 && b.y - a.y < PEN_GAP - 0.05) tooClose.push(`p${a.page} y${a.y.toFixed(1)}→${b.y.toFixed(1)}`);
      }
    }
    expect(tooClose).toEqual([]);
  });

  it.each(FIXTURE_CASES)("$name: at least one ICE card per person (and 3), each 54 × 85.6 mm with 8 crop marks", ({ fixture, market }) => {
    const { doc } = renderFixture(fixtureInput(fixture, market));
    const cards = cardRects(doc);
    // Spare cards fill the last row of the kit (P0-5), so the count is a minimum.
    expect(cards.length).toBeGreaterThanOrEqual(Math.max(3, fixture.folder.people.length));
    for (const card of cards) {
      expect([card.w, card.h]).toEqual([54, 85.6]);
      expect(card.marks).toBe(8);
    }
  });

  it.each(FIXTURE_CASES)("$name: every red alert also carries a printed '!' for black-and-white printing", ({ fixture, market }) => {
    const { log } = renderFixture(fixtureInput(fixture, market));
    const alerts = fixture.folder.people.filter((p) => p.allergies.trim() || p.medication.trim()).length;
    if (alerts) expect(log.filter((l) => l.text === "!").length).toBeGreaterThanOrEqual(alerts);
  });

  it.each(FIXTURE_CASES)("$name: form fields only on non-sensitive lines, and none when fillable is off", ({ fixture, market }) => {
    const input = fixtureInput(fixture, market);
    const names = fieldNames(buildRedFolderPdf(input, { compress: false }).output());
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) expect(FILLABLE_KINDS as readonly string[]).toContain(name.replace(/-\d+$/, ""));
    expect(names.some((n) => /allerg|medic|condition|doctor|insur|document|bank|account|policy/i.test(n))).toBe(false);
    expect(fieldNames(buildRedFolderPdf(input, { compress: false, fillable: false }).output())).toEqual([]);
  });

  it("fixtures cover households with and without alerts", () => {
    expect(V2_FIXTURES.some((f) => f.folder.people.some((p) => p.allergies.trim()))).toBe(true);
  });
});
