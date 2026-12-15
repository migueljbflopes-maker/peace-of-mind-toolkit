import { describe, it, expect } from "vitest";
import { buildRedFolderPdf, SECTION_TITLES } from "./redFolderPdf";
import { JANSEN_CHECK, JANSEN_FOLDER } from "./jansenFixture";
import { emptyFolder, emptyPerson } from "../folder";
import { emergencyNumber, householdName } from "./content";

const DATE = new Date("2026-12-15T12:00:00Z");

/** The PDF source, uncompressed, so its text can be searched. */
function source(input: Parameters<typeof buildRedFolderPdf>[0]) {
  const doc = buildRedFolderPdf(input, { compress: false });
  const raw = doc.output();
  // The text drawn on the pages: every "(...) Tj" string.
  const strings = [...raw.matchAll(/\(((?:\\.|[^\\)])*)\) Tj/g)].map((m) => m[1].replace(/\\(.)/g, "$1"));
  return { doc, text: raw, strings, joined: strings.join("\n") };
}

describe("Red Folder PDF v2", () => {
  it("is six A4 pages for the Jansen family, one section each, in the Board's order", () => {
    const { doc, text } = source({ folder: JANSEN_FOLDER, check: JANSEN_CHECK, updatedAt: DATE });
    expect(doc.getNumberOfPages()).toBe(6);
    const { width, height } = doc.internal.pageSize;
    expect([Math.round(width), Math.round(height)]).toEqual([210, 297]);
    const positions = SECTION_TITLES.map((t) => text.indexOf(`(${t})`));
    expect(positions.every((p) => p > 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(text).toContain("(Page 6 of 6)");
  });

  it("carries the builder and check data", () => {
    const { text } = source({ folder: JANSEN_FOLDER, check: JANSEN_CHECK, updatedAt: DATE });
    for (const expected of [
      "Eva Jansen",
      "Born 12 April 1986",
      "Penicillin",
      "Tante Marloes Visser",
      "Opa Kees, Kerkstraat 8, Zwolle",
      "36 litres",
      "36 meals",
      "Food and water for your dog for 3 days",
      "Grey fireproof box",
      "Under the stairs, blue tap",
      "Set up your phone's built-in emergency SOS",
      "The Jansen household",
      "Last updated 15 December 2026",
      "(112)",
    ]) {
      expect(text, expected).toContain(expected);
    }
  });

  it("prints an empty folder with writing lines, never 'undefined'", () => {
    const { doc, text, joined } = source({ folder: emptyFolder(1), check: { ...JANSEN_CHECK, adults: 1, children: 0, pets: ["none"], medication: false }, updatedAt: DATE });
    expect(doc.getNumberOfPages()).toBe(6);
    expect(joined.length).toBeGreaterThan(500);
    expect(joined).not.toMatch(/undefined|NaN|null|\[object/);
    expect(text).toContain("Person 1");
    expect(text).toContain("Our household");
    expect(text).not.toContain("Food and water for your");
  });

  it("adds pages when the content needs them, and counts them all", () => {
    const folder = emptyFolder(1);
    folder.people = Array.from({ length: 12 }, (_, i) => ({ ...emptyPerson(), name: `Person Number${i}`, medication: "x ".repeat(120) }));
    const { doc, text } = source({ folder, check: JANSEN_CHECK, updatedAt: DATE });
    const total = doc.getNumberOfPages();
    expect(total).toBeGreaterThan(6);
    expect(text).toContain(`(Page ${total} of ${total})`);
    expect(text).toContain("PEOPLE  \\(CONTINUED\\)");
  });

  it("uses the right emergency number and household name", () => {
    expect(emergencyNumber("NL")).toBe("112");
    expect(emergencyNumber("US")).toBe("911");
    expect(emergencyNumber("GB")).toBe("999 or 112");
    expect(householdName("Eva Jansen")).toBe("The Jansen household");
    expect(householdName("Eva")).toBe("Our household");
    expect(householdName("Anna de Boer")).toBe("The de Boer household");
    expect(householdName("Pieter van der Berg")).toBe("The van der Berg household");
    expect(householdName("Mary Ann Smith")).toBe("The Smith household");
  });
});
