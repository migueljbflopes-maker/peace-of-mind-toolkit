import { describe, it, expect } from "vitest";
import { buildRedFolderPdf, SECTION_TITLES, textLog } from "./redFolderPdf";
import { JANSEN_CHECK, JANSEN_FOLDER } from "./jansenFixture";
import { SMITH_CHECK, SMITH_FOLDER } from "./smithFixture";
import { emptyFolder, emptyPerson } from "../folder";
import { MARKETS } from "../markets/registry";
import { composition, emergencyNumber, householdName, isAlert, nextReview } from "./content";

const DATE = new Date("2026-12-15T12:00:00Z");
const JANSEN = { folder: JANSEN_FOLDER, check: JANSEN_CHECK, updatedAt: DATE, market: MARKETS.nl };
const SMITH = { folder: SMITH_FOLDER, check: SMITH_CHECK, updatedAt: DATE, market: MARKETS.us };

/** The PDF and every string drawn on it, by page. */
function render(input: Parameters<typeof buildRedFolderPdf>[0]) {
  const doc = buildRedFolderPdf(input, { compress: false });
  const log = textLog(doc);
  // Wrapped lines are joined with a space, so a sentence reads whole.
  const page = (n: number) => log.filter((l) => l.page === n).map((l) => l.text).join(" ");
  return { doc, log, all: log.map((l) => l.text).join("\n"), page };
}

describe("Red Folder PDF, Swiss field manual (C9c)", () => {
  it("is six A4 pages for the Jansen family, one section per page, in order", () => {
    const { doc, page } = render(JANSEN);
    expect(doc.getNumberOfPages()).toBe(6);
    const { width, height } = doc.internal.pageSize;
    expect([Math.round(width), Math.round(height)]).toEqual([210, 297]);
    SECTION_TITLES.forEach((title, i) => expect(page(i + 1), title).toContain(title.toUpperCase()));
  });

  it("is six US Letter pages for the Smith family, in gallons and with 911", () => {
    const { doc, page, all } = render(SMITH);
    expect(doc.getNumberOfPages()).toBe(6);
    const { width, height } = doc.internal.pageSize;
    expect([Math.round(width * 10) / 10, Math.round(height * 10) / 10]).toEqual([215.9, 279.4]);
    expect(page(4)).toContain("9 gal");
    expect(page(4)).toContain("Drinking water: 9 gallons");
    expect(all).not.toMatch(/litres/);
    expect(page(1)).toContain("911");
    expect(page(2)).toContain("1-800-222-1222");
    expect(page(4)).toContain("Ready.gov: Build a Kit");
  });

  it("puts the identity, address and household on page 1", () => {
    const p1 = render(JANSEN).page(1);
    for (const expected of [
      "THE RED FOLDER",
      "72-Hour Household Emergency Plan · The Jansen household",
      "Lindengracht 42, 1015 KK Amsterdam",
      "112",
      "2 Adults · 2 Kids · Dog",
      "2026-12-15",
      "Tante Marloes Visser",
      "+31 6 1234 5603",
      "Eva Jansen",
      "DOB 1986-04-12",
      "BLOOD A+",
      "Penicillin",
      "Peanuts (carries an EpiPen in her school bag)",
      "ANIMALS",
      "MICROCHIP #",
    ]) {
      expect(p1, expected).toContain(expected);
    }
  });

  it("pre-fills each market's official numbers on page 2, with the wallet cards", () => {
    const nl = render(JANSEN).page(2);
    expect(nl).toContain("0900-8844");
    expect(nl).toContain("0800-9009");
    expect(nl).toContain("Text first, don't call.");
    expect(nl).toContain("EMERGENCY CARD");
    expect(nl).toContain("Eva: Penicillin, Levothyroxine 75 mcg · Sanne: Peanuts, EpiPen Jr 0.15 mg if needed");
    const uk = render({ ...JANSEN, market: MARKETS.uk, check: { ...JANSEN_CHECK, country: "GB" } }).page(2);
    for (const n of ["999 / 112", "101", "111", "105", "0800 111 999"]) expect(uk).toContain(n);
  });

  it("carries the plans, protocols, supplies, documents and house pages", () => {
    const { page } = render(JANSEN);
    expect(page(3)).toContain("Opa Kees, Kerkstraat 8, Zwolle");
    expect(page(3)).toContain("FIRST 5 MINUTES");
    expect(page(3)).toContain("switch off mechanical ventilation (WTW). Follow NL-Alert");
    expect(page(4)).toContain("36 L");
    expect(page(4)).toContain("36 meals");
    expect(page(4)).toContain("our estimate");
    expect(page(4)).toContain("EXP __/__");
    expect(page(5)).toContain("Grey fireproof box, top shelf of the bedroom wardrobe");
    expect(page(5)).toContain("Never write passwords or PINs here.");
    expect(page(6)).toContain("Under the stairs, blue tap. Turn clockwise");
    expect(page(6)).toContain("SET UP YOUR PHONE'S BUILT-IN EMERGENCY SOS");
    expect(page(6)).toContain("SEMI-ANNUAL REVIEW LOG");
  });

  it("orders the house shut-offs water, gas, fuse box", () => {
    const p6 = render(JANSEN).page(6);
    const order = ["WATER SHUT-OFF", "GAS SHUT-OFF", "FUSE BOX / BREAKER"].map((t) => p6.indexOf(t));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("prints the same header and footer on every page", () => {
    const { page } = render(JANSEN);
    for (let n = 1; n <= 6; n++) {
      expect(page(n)).toContain("Keep printed with your 72-hour kit · Generated offline 2026-12-15");
      expect(page(n)).toContain("Next review: 2027-06-15 · Emergency: 112");
      if (n > 1) expect(page(n)).toContain(`0${n} / 06 · `);
    }
  });

  it("prints an empty folder with writing lines, never 'undefined', still six pages", () => {
    const { doc, all } = render({ ...JANSEN, folder: emptyFolder(1), check: { ...JANSEN_CHECK, adults: 1, children: 0, pets: ["none"], medication: false } });
    expect(doc.getNumberOfPages()).toBe(6);
    expect(all).not.toMatch(/undefined|NaN|null|\[object/);
    expect(all).toContain("Person 1");
    expect(all).toContain("Our household");
    expect(all).toContain("HOME ADDRESS (WRITE BY HAND)");
    expect(all).not.toContain("ANIMALS");
  });

  it("adds pages when the content needs them", () => {
    const folder = emptyFolder(1);
    folder.people = Array.from({ length: 12 }, (_, i) => ({ ...emptyPerson(), name: `Person Number${i}`, medication: "x ".repeat(120) }));
    const { doc, all } = render({ ...JANSEN, folder });
    expect(doc.getNumberOfPages()).toBeGreaterThan(6);
    expect(all).toContain("01 / 06 · HOUSEHOLD (CONTINUED)");
  });
});

describe("Red Folder content helpers", () => {
  it("only real allergies and medication are alerts", () => {
    for (const quiet of ["", "None", "none known", "None.", "No", "n/a", "-", "No known allergies"]) expect(isAlert(quiet), quiet).toBe(false);
    for (const alert of ["Penicillin", "EpiPen Jr 0.15 mg", "Nuts"]) expect(isAlert(alert), alert).toBe(true);
  });

  it("emergency numbers, household names, composition and review date", () => {
    expect(emergencyNumber("NL")).toBe("112");
    expect(emergencyNumber("US")).toBe("911");
    expect(emergencyNumber("GB")).toBe("999");
    expect(householdName("Anna de Boer")).toBe("The de Boer household");
    expect(householdName("Eva")).toBe("Our household");
    expect(composition({ ...JANSEN_CHECK, adults: 1, children: 1, pets: ["dog", "cat"] })).toBe("1 Adult · 1 Kid · Dog · Cat");
    expect(nextReview(new Date("2026-08-31T12:00:00Z")).toISOString().slice(0, 10)).toBe("2027-02-28");
  });
});
