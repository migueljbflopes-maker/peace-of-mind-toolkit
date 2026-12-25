import { describe, it, expect } from "vitest";
import { ALL_PAGE_TITLES, buildRedFolderPdf, SECTION_TITLES, textLog } from "./redFolderPdf";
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
  const physical = (n: number) => log.filter((l) => l.page === n).map((l) => l.text).join(" ");
  const pages = Array.from({ length: doc.getNumberOfPages() }, (_, i) => i + 1);
  /**
   * Since v2 the cover and "Start here" come first and optional sections can
   * follow 06, so tests name a page by what it is: 1–6 the core sections,
   * 7 the fridge sheet, 8 the first cut-out kit page.
   */
  const where = (n: number) =>
    n <= 6
      ? pages.find((p) => physical(p).includes(`${String(n).padStart(2, "0")} ${SECTION_TITLES[n - 1].toUpperCase()}`))!
      : n === 7
        ? pages.find((p) => physical(p).includes("STICK THIS SHEET ON YOUR FRIDGE"))!
        : pages.find((p) => physical(p).includes("CUT-OUT KIT & EVACUATION SIGN"))!;
  const page = (n: number) => physical(where(n));
  return { doc, log, all: log.map((l) => l.text).join("\n"), page, physical, where };
}

describe("Red Folder PDF, Swiss field manual (C9c) with two bonus sheets (C9d)", () => {
  it("is fifteen A4 pages for the Jansen family: cover, start here, six core sections (03 on two pages, V2-1), children & pets, the fridge sheet, and the cut-out kit on two pages (4 ICE cards, P0-5), then the two Dutch sheets", () => {
    const { doc, page, physical } = render(JANSEN);
    expect(doc.getNumberOfPages()).toBe(15);
    expect(physical(1)).toContain("72-hour household emergency plan");
    expect(physical(2)).toContain("00 START HERE: 20 MINUTES");
    expect(physical(10)).toContain("07 CHILDREN & PETS");
    const { width, height } = doc.internal.pageSize;
    expect([Math.round(width), Math.round(height)]).toEqual([210, 297]);
    expect(ALL_PAGE_TITLES).toHaveLength(8);
    SECTION_TITLES.forEach((title, i) => expect(page(i + 1), title).toContain(title.toUpperCase()));
    expect(page(7)).toContain("PRINT TWICE — STICK THIS SHEET ON YOUR FRIDGE");
    expect(page(8)).toContain("CUT-OUT KIT & EVACUATION SIGN");
    expect(physical(13)).toContain("EVACUATED");
    expect(physical(14)).toContain("B3 ALERTS & 112 IN DUTCH");
    expect(physical(15)).toContain("B4 72-HOUR SHOPPING LIST IN DUTCH");
  });

  it("is twelve US Letter pages for the Smith family, in gallons and with 911", () => {
    const { doc, page, all, physical } = render(SMITH);
    expect(doc.getNumberOfPages()).toBe(12);
    const { width, height } = doc.internal.pageSize;
    expect([Math.round(width * 10) / 10, Math.round(height * 10) / 10]).toEqual([215.9, 279.4]);
    expect(page(4)).toContain("9 gal");
    expect(page(4)).toContain("Drinking water: 9 gallons");
    expect(all).not.toMatch(/litres/);
    expect(physical(1)).toContain("911");
    expect(page(2)).toContain("1-800-222-1222");
    expect(page(4)).toContain("Ready.gov: Build a Kit");
  });

  it("puts the identity and address on the cover, and the people on 01 Household & medical", () => {
    const { page, physical } = render(JANSEN);
    const cover = physical(1);
    for (const expected of ["THE RED FOLDER", "72-hour household emergency plan", "The Jansen household", "Lindengracht 42, 1015 KK Amsterdam", "112", "2 Adults · 2 Kids · Dog", "Created 2026-12-15"]) {
      expect(cover, expected).toContain(expected);
    }
    const p1 = page(1);
    for (const expected of [
      "Tante Marloes Visser",
      "+31 6 1234 5603",
      "Eva Jansen",
      "DOB 1986-04-12",
      "Blood A+",
      "Penicillin",
      "Peanuts (carries an EpiPen in her school bag)",
    ]) {
      expect(p1, expected).toContain(expected);
    }
    // Animals moved to their own section, 07.
    expect(p1).not.toContain("ANIMALS");
    expect(physical(10)).toContain("Bram · Dog");
    expect(physical(10)).toContain("MICROCHIP #");
  });

  it("pre-fills each market's official numbers on page 2, with pen-only service lines and no cards", () => {
    const nl = render(JANSEN).page(2);
    expect(nl).toContain("0900-8844");
    expect(nl).toContain("0800-9009");
    expect(nl).toContain("Text first, don't call.");
    expect(nl).toContain("Bank, card-block line");
    expect(nl).toContain("Nearest urgent care / ER (address & hours)");
    // v2: the pet-friendly place and the school pickup moved to section 07.
    const p07 = render(JANSEN).physical(10);
    expect(p07).toContain("PET-FRIENDLY PLACE TO STAY IF WE HAVE TO LEAVE");
    expect(p07).toContain("AUTHORISED TO COLLECT THE CHILDREN");
    expect(nl).not.toContain("EMERGENCY CARD");
    expect(nl).not.toContain("PRIORITY SERVICES REGISTER");
    const uk = render({ ...JANSEN, market: MARKETS.uk, check: { ...JANSEN_CHECK, country: "GB" } });
    for (const n of ["999 / 112", "101", "111", "105", "0800 111 999"]) expect(uk.page(2)).toContain(n);
    // The UK's Priority Services Register, on page 2 only in the UK. v2 (V1-6): no longer
    // repeated on page 6, which now holds the alert check and a six-row review log.
    expect(uk.page(2)).toContain("PRIORITY SERVICES REGISTER");
    expect(uk.page(6)).not.toContain("PRIORITY SERVICES REGISTER");
    expect(render(SMITH).all).not.toContain("PRIORITY SERVICES REGISTER");
  });

  it("page 7 is the fridge sheet: address, number, medical snapshot, call first, pets and house", () => {
    const p7 = render(JANSEN).page(7);
    for (const expected of [
      "For paramedics, babysitters, neighbours or family stepping in",
      "Lindengracht 42, 1015 KK Amsterdam",
      "112",
      // V2-2: in the Netherlands the responder table is headed in Dutch first.
      "VOOR HULPVERLENERS",
      "FOR RESPONDERS",
      "Sanne Jansen",
      "2015-06-21",
      "Peanuts (carries an EpiPen in her school bag)",
      "CALL FIRST",
      "Tante Marloes Visser",
      "NEAREST ER / URGENT CARE",
      "WHO PICKS UP THE KIDS",
      "ALARM CODE LOCATION (NEVER THE CODE ITSELF)",
      "PETS & HOUSE QUICK CARD",
      "VET (NAME & PHONE)",
      "Under the stairs, blue tap. Turn clockwise",
    ]) {
      expect(p7, expected).toContain(expected);
    }
    expect(render(SMITH).page(7)).toContain("babysitters, neighbors or family");
  });

  it("the cut-out kit has an ICE card per person (P0-5), then the door sign with the out-of-area contact, and the binder labels", () => {
    const { page, log, where, physical } = render(JANSEN);
    const p8 = page(8) + " " + physical(where(8) + 1);
    // Four people, three cards a row: six cards, two of them spare.
    expect(log.filter((l) => l.page === where(8) && l.text === "ICE · EMERGENCY CARD")).toHaveLength(6);
    for (const name of ["Eva Jansen", "Mark Jansen", "Sanne Jansen", "Daan Jansen", "DOB 1986-04-12"]) expect(p8, name).toContain(name);
    expect(p8).toContain("Penicillin · Levothyroxine 75 mcg");
    expect(p8).toContain("Peanuts · EpiPen Jr 0.15 mg if needed");
    expect(p8).toContain("WALLET & SCHOOL-BAG ICE CARDS · ONE PER PERSON");
    expect(p8).toContain("Paramedic tip: tuck this directly behind your ID or driving licence.");
    expect(p8).toContain("EVACUATED");
    expect(p8).toContain("All people out");
    expect(p8).toContain("All pets out");
    expect(p8).toContain("Tante Marloes Visser");
    expect(p8).toContain("THE RED FOLDER · THE JANSEN HOUSEHOLD · EMERGENCY");
    expect(render(SMITH).log.map((l) => l.text).join(" ")).toContain("behind your ID or driver's license.");
  });

  it("speaks American English in the US", () => {
    const { all } = render(SMITH);
    // v2 (V1-6): baby supplies only for a child under 2 or of unknown age; Smith's children are older.
    const toddler = { ...SMITH, folder: { ...SMITH_FOLDER, people: SMITH_FOLDER.people.map((p, i) => (i === 2 ? { ...p, dateOfBirth: "" } : p)) } };
    expect(render(toddler).page(4)).toContain("diapers");
    for (const us of [ "Driver's licenses", "BREAKER PANEL / FUSE BOX", "Power outage"]) {
      expect(all, us).toContain(us);
    }
    for (const uk of ["nappies", "licence", "Power cut", "FUSE BOX / BREAKER", "small notes"]) expect(all, uk).not.toContain(uk);
    // Without a doctor among the contacts, page 2 asks for one in US words.
    expect(render({ ...SMITH, folder: emptyFolder(2) }).page(2)).toContain("Doctor / Pediatrician");
    // One line for bags and ties: Ready.gov's own, not ours as well.
    expect(render(SMITH).page(4).match(/plastic ties|bags and ties/g)).toHaveLength(1);
  });

  it("prints a long home address whole on the cover and the fridge sheet", () => {
    const address = "Flat 4B, The Old Granary Building, 117 Long Meadow Lane, Little Snoring on the Marsh, Fakenham, Norfolk NR21 0AB, United Kingdom (side door by the bins, ring twice)";
    const { doc, page, physical } = render({ ...JANSEN, folder: { ...JANSEN_FOLDER, homeAddress: address } });
    expect(doc.getNumberOfPages()).toBe(15);
    expect(physical(1)).toContain(address);
    expect(page(7)).toContain(address);
  });

  it("adds the utility bill and the Wi-Fi / alarm line to page 5", () => {
    const p5 = render(JANSEN).page(5);
    expect(p5).toContain("Recent utility bill (proof of residence to re-enter an evacuated area)");
    expect(p5).toContain("WI-FI NETWORK / HOME ALARM INSTRUCTIONS: WHERE");
  });

  it("carries the plans, protocols, supplies, documents and house pages", () => {
    const { page, physical, where } = render(JANSEN);
    expect(page(3)).toContain("Opa Kees, Kerkstraat 8, Zwolle");
    expect(page(3)).toContain("FIRST 5 MINUTES");
    // V2-1: the scenario cards fill 03's second page.
    expect(physical(where(3) + 1)).toContain("switch off mechanical ventilation (WTW). Follow NL-Alert");
    expect(page(4)).toContain("36 L");
    expect(page(4)).toContain("36 meals");
    expect(page(4)).toContain("our estimate");
    expect(page(4)).toContain("EXP __/__");
    expect(page(5)).toContain("Grey fireproof box, top shelf of the bedroom wardrobe");
    expect(page(5)).toContain("Never write passwords or PINs here.");
    expect(page(6)).toContain("Under the stairs, blue tap. Turn clockwise");
    expect(page(6)).toContain("SET UP YOUR PHONE'S BUILT-IN EMERGENCY SOS");
    // V2-1: the review log closes Start here.
    expect(physical(2)).toContain("SEMI-ANNUAL REVIEW LOG");
  });

  it("orders the house shut-offs water, gas, fuse box", () => {
    const p6 = render(JANSEN).page(6);
    const order = ["WATER SHUT-OFF", "GAS SHUT-OFF", "FUSE BOX / BREAKER"].map((t) => p6.indexOf(t));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("prints the same header and footer on every page, numbered by the real number of pages (P0-4)", () => {
    const { physical } = render(JANSEN);
    for (let n = 1; n <= 15; n++) {
      expect(physical(n)).toContain("Keep printed with your 72-hour kit · Generated offline 2026-12-15");
      expect(physical(n)).toContain("Next review: 2027-06-15 · Emergency: 112");
      // The cover has no number; "Start here" is page 01 of 09, 03 Plans pages 04–05, 07 Children & pets page 09.
      if (n >= 2 && n <= 10) expect(physical(n)).toContain(`PAGE 0${n - 1} / 09 · `);
    }
    expect(physical(1)).not.toMatch(/PAGE \d\d \//);
    expect(physical(11)).toContain("BONUS 1 / 5 · FRIDGE SHEET");
    expect(physical(12)).toContain("BONUS 2 / 5 · CUT-OUT KIT");
    expect(physical(13)).toContain("BONUS 3 / 5 · CUT-OUT KIT (CONTINUED)");
    expect(physical(14)).toContain("BONUS 4 / 5 · DUTCH IN AN EMERGENCY");
    expect(physical(15)).toContain("BONUS 5 / 5 · SHOPPING LIST");
  });

  it("prints an empty folder with writing lines, never 'undefined', in thirteen pages", () => {
    const { doc, all, page } = render({ ...JANSEN, folder: emptyFolder(1), check: { ...JANSEN_CHECK, adults: 1, children: 0, pets: ["none"], medication: false } });
    expect(doc.getNumberOfPages()).toBe(13);
    expect(all).not.toMatch(/undefined|NaN|null|\[object/);
    expect(all).toContain("Person 1");
    expect(all).toContain("Our household");
    expect(all).toContain("HOME ADDRESS (WRITE BY HAND)");
    expect(page(1)).not.toContain("ANIMALS");
    // P0-3: no pets, no pet lines at all.
    expect(page(7)).toContain("HOUSE QUICK CARD");
    expect(page(7)).not.toMatch(/pets?\b/i);
  });

  it("adds pages when the content needs them", () => {
    const folder = emptyFolder(1);
    folder.people = Array.from({ length: 12 }, (_, i) => ({ ...emptyPerson(), name: `Person Number${i}`, medication: "x ".repeat(120) }));
    const { doc, all } = render({ ...JANSEN, folder });
    expect(doc.getNumberOfPages()).toBeGreaterThan(12);
    expect(all).toMatch(/PAGE 03 \/ \d\d · HOUSEHOLD \(CONTINUED\)/);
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
