import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { householdCapabilities } from "./capabilities";
import { EMPTY_CHECK, type HouseholdCheck } from "./householdCheck";
import { emptyFolder, emptyPerson } from "./folder";
import { V2_FIXTURES } from "./pdf/fixtures/v2";

const AT = new Date("2026-12-16T12:00:00Z");
const check = (over: Partial<HouseholdCheck>): HouseholdCheck => ({ ...EMPTY_CHECK, adults: 2, children: 0, pets: ["none"], medication: false, home: "apartment", hasGas: false, hasCar: false, ...over });
const fixture = (id: string) => V2_FIXTURES.find((f) => f.id === id)!;

describe("householdCapabilities: one object for every conditional line (V1-1)", () => {
  it("fixture A: two adults and nothing else", () => {
    const a = fixture("A");
    expect(householdCapabilities(a.check, a.folder, "nl", AT)).toEqual({
      market: "nl",
      adults: 2,
      children: 0,
      people: 2,
      hasChildren: false,
      babySupplies: false,
      hasPets: false,
      hasGas: false,
      hasCar: false,
      homeType: "apartment",
      needsSupport: false,
      hasMedication: false,
    });
  });

  it("fixture B: children with a baby, a dog, gas and a car", () => {
    const b = fixture("B");
    const cap = householdCapabilities(b.check, b.folder, "uk", AT);
    expect(cap).toMatchObject({ market: "uk", people: 4, hasChildren: true, babySupplies: true, hasPets: true, hasGas: true, hasCar: true, homeType: "house" });
  });

  it("fixture C: one adult who needs mobility support, with a cat", () => {
    const c = fixture("C");
    expect(householdCapabilities(c.check, c.folder, "us", AT)).toMatchObject({ people: 1, needsSupport: true, hasPets: true, hasGas: true, hasCar: false });
  });

  it("baby lines show only for a child under 2, or when no child's date of birth is known", () => {
    const folder = emptyFolder(3);
    const kids = check({ children: 1 });
    expect(householdCapabilities(kids, folder, "nl", AT).babySupplies).toBe(true);
    folder.people[2] = { ...emptyPerson(), dateOfBirth: "2018-01-01" };
    expect(householdCapabilities(kids, folder, "nl", AT).babySupplies).toBe(false);
    folder.people[2] = { ...emptyPerson(), dateOfBirth: "2025-12-01" };
    expect(householdCapabilities(kids, folder, "nl", AT).babySupplies).toBe(true);
    expect(householdCapabilities(check({}), null, "nl", AT).babySupplies).toBe(false);
  });

  it("a check saved before v2 (gas and car unanswered) keeps the gas and car lines", () => {
    const cap = householdCapabilities(check({ hasGas: null, hasCar: null }), null, "nl", AT);
    expect(cap.hasGas).toBe(true);
    expect(cap.hasCar).toBe(true);
  });

  it("the PDF and the supply list read children, pets and medication only through it", () => {
    for (const file of ["src/funnel/pdf/redFolderPdf.ts", "src/funnel/supplyList.ts", "src/funnel/live/LivePanel.tsx"]) {
      const src = readFileSync(file, "utf8");
      expect(src, file).not.toMatch(/check\.children(\s*\?\? 0\))?\s*>|check\.pets\.some|check\.medication\b|check\.hasGas|check\.hasCar/);
    }
  });
});
