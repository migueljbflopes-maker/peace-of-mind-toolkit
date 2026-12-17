import { describe, expect, it } from "vitest";
import { copiesUnlock, unlocks, type UnlockId } from "./unlocks";
import { planPages } from "../pdf/redFolderPdf";
import { buildRedFolderPdf, textLog } from "../pdf/redFolderPdf";
import { JANSEN_FOLDER } from "../pdf/jansenFixture";
import { MARKETS } from "../markets/registry";
import type { HouseholdCheck } from "../householdCheck";
import type { MarketId } from "../markets/types";

/**
 * The value unlocked while the visitor answers (/start, /folder): every line
 * is something the PDF really prints for that household, never a promise.
 */
const BASE: HouseholdCheck = { country: "GB", adults: 2, children: 0, pets: ["none"], medication: false, home: "house", hasGas: false, hasCar: false };
const FOLDER = { ...JANSEN_FOLDER, people: JANSEN_FOLDER.people.slice(0, 2), pets: [] };

function pdfText(check: HouseholdCheck, market: MarketId) {
  const folder = check.pets.some((p) => p !== "none") ? { ...FOLDER, pets: [{ name: "Bram", species: "Dog" }] } : FOLDER;
  return textLog(buildRedFolderPdf({ check, folder, market: MARKETS[market], updatedAt: new Date("2026-12-16T12:00:00Z") }, { compress: false }))
    .map((l) => l.text)
    .join("\n");
}
const ids = (check: HouseholdCheck, market: MarketId) => unlocks(check, MARKETS[market]).map((u) => u.id);

/** What the PDF prints when an unlock is on, and only then. */
const EVIDENCE: Record<Exclude<UnlockId, "calculated" | "copies">, { on: HouseholdCheck; market: MarketId; printed: string[] }> = {
  bilingual: { on: { ...BASE, country: "NL" }, market: "nl", printed: ["VOOR HULPVERLENERS", "GEËVACUEERD"] },
  pets: { on: { ...BASE, pets: ["dog"] }, market: "uk", printed: ["PETS & HOUSE QUICK CARD", "NAME & SPECIES"] },
  gas: { on: { ...BASE, hasGas: true }, market: "uk", printed: ["GAS SHUT-OFF (ONLY IF YOU SMELL GAS)", "Smell of gas"] },
  apartment: { on: { ...BASE, home: "apartment" }, market: "uk", printed: ["Stay on your floor or go higher; do not use the lift."] },
  children: { on: { ...BASE, children: 2 }, market: "uk", printed: ["WHO PICKS UP THE KIDS", "SCHOOL-BAG ICE CARDS: ONE PER CHILD, ON THE CUT-OUT KIT"] },
};

describe("unlocks", () => {
  for (const [id, { on, market, printed }] of Object.entries(EVIDENCE) as [UnlockId, (typeof EVIDENCE)["pets"]][]) {
    it(`${id}: shown exactly when the PDF prints it`, () => {
      expect(ids(on, market)).toContain(id);
      expect(ids(BASE, "uk")).not.toContain(id);
      const withIt = pdfText(on, market);
      const without = pdfText(BASE, "uk");
      for (const line of printed) {
        expect(withIt, line).toContain(line);
        expect(without, line).not.toContain(line);
      }
    });
  }

  for (const market of ["nl", "uk", "us"] as const) {
    it(`${market}: the calculated water, meals and cash are the PDF's own numbers`, () => {
      const check = { ...BASE, country: market === "nl" ? "NL" : market === "uk" ? "GB" : "US", adults: 2, children: 1 };
      const line = unlocks(check, MARKETS[market]).find((u) => u.id === "calculated")!;
      const pdf = pdfText(check, market);
      const m = MARKETS[market];
      const water = 3 * m.water.perPersonPerDay * 3;
      expect(line.text).toBe(
        `Calculated: ${water} ${m.water.unit} water · 27 meals${market === "nl" ? " · €170 cash" : ""}`,
      );
      expect(pdf).toContain(`${water} ${m.water.unit}`);
      expect(pdf).toContain("27 meals");
      if (market === "nl") expect(pdf).toContain("€170");
    });
  }

  it("nothing is calculated before the household size is known", () => {
    expect(ids({ ...BASE, adults: 0, children: 0 }, "uk")).not.toContain("calculated");
  });

  it("an unanswered gas question unlocks nothing yet", () => {
    expect(ids({ ...BASE, hasGas: null }, "uk")).not.toContain("gas");
  });

  it("keeps a fixed order, so a new line lands in the same place every time", () => {
    const all = unlocks({ ...BASE, country: "NL", children: 1, pets: ["cat"], home: "apartment", hasGas: true }, MARKETS.nl).map((u) => u.id);
    expect(all).toEqual(["calculated", "bilingual", "children", "pets", "apartment", "gas"]);
  });

  it("copies (/folder): the number of copies and appendix pages the PDF prints, and nothing without photos", () => {
    const photo = (n: number) => ({ id: `entry-${n}-abcdefgh`, title: "Passport", kept: "", expiry: "", photo: { w: 1200, h: 850, rotation: 0 as const } });
    expect(copiesUnlock(FOLDER)).toEqual([]);
    for (const n of [1, 2, 4, 7]) {
      const folder = { ...FOLDER, documents: { ...FOLDER.documents, catalog: Array.from({ length: n }, (_, i) => photo(i)) } };
      const [line] = copiesUnlock(folder);
      const plan = planPages({ folder, check: BASE, market: MARKETS.uk, updatedAt: new Date("2026-12-17T12:00:00Z") });
      const appendix = plan.pages.filter((p) => p.kind === "appendix").length;
      expect(plan.copies).toBe(n);
      expect(line.text).toBe(`+ ${n} printable document ${n === 1 ? "copy" : "copies"} (${appendix} appendix ${appendix === 1 ? "page" : "pages"})`);
    }
  });
});
