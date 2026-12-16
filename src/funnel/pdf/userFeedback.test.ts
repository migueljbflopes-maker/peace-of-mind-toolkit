import { describe, expect, it } from "vitest";
import { buildRedFolderPdf, textLog, type RedFolderInput } from "./redFolderPdf";
import { shapeLog } from "./layout";
import { FIXTURE_CASES, fixtureInput } from "./fixtures/render";
import { JANSEN_CHECK, JANSEN_FOLDER } from "./jansenFixture";
import { MARKETS } from "../markets/registry";
import { composition } from "./content";

/**
 * Feedback from real users on the v2 PDF in production (2026-12-16):
 * 1. animals' names missing from the fridge sheet,
 * 2. Plan A and Plan B not clearly separated,
 * 3. the front-door notice: a dedicated emergency-contact field and long
 *    phone numbers running into the cut line.
 */
const DATE = new Date("2026-12-16T12:00:00Z");
const JANSEN: RedFolderInput = { folder: JANSEN_FOLDER, check: JANSEN_CHECK, updatedAt: DATE, market: MARKETS.nl };

function render(input: RedFolderInput) {
  const doc = buildRedFolderPdf(input, { compress: false });
  const log = textLog(doc);
  const physical = (n: number) => log.filter((l) => l.page === n).map((l) => l.text).join(" ");
  const pages = Array.from({ length: doc.getNumberOfPages() }, (_, i) => i + 1);
  const find = (marker: string) => pages.find((p) => physical(p).includes(marker))!;
  return {
    doc,
    log,
    shapes: shapeLog(doc),
    pageOf: find,
    physical,
    all: log.map((l) => l.text).join(" "),
    fridge: () => physical(find("STICK THIS SHEET ON YOUR FRIDGE")),
    cover: () => physical(1),
    plans: () => physical(find("03 PLAN A, PLAN B & CRISIS PROTOCOLS")),
    modules: () => physical(find("07 CHILDREN & PETS")),
  };
}

describe("1 · animals' names on every page that lists them", () => {
  it("the fridge sheet prints each animal's species and real name, never 'names ____' when a name is filled in", () => {
    const fridge = render(JANSEN).fridge();
    expect(fridge).toContain("ANIMALS");
    expect(fridge).toContain("Dog: Bram");
    expect(fridge).not.toContain("names");
  });

  it("several animals: one line each, a hand-writing line only for the one without a name", () => {
    const input = {
      ...JANSEN,
      check: { ...JANSEN_CHECK, pets: ["dog", "cat"] as const },
      folder: { ...JANSEN_FOLDER, pets: [{ name: "Bram", species: "Dog" }, { name: "", species: "Cat" }] },
    } as RedFolderInput;
    const r = render(input);
    expect(r.fridge()).toContain("Dog: Bram");
    expect(r.fridge()).toContain("Cat:");
    expect(r.fridge()).not.toContain("Cat: Bram");
    expect(r.fridge()).not.toContain("names");
  });

  it("no names typed: one line per species ticked on /start, with room to write the name", () => {
    const r = render({ ...JANSEN, folder: { ...JANSEN_FOLDER, pets: [] } });
    expect(r.fridge()).toContain("Dog:");
    expect(r.fridge()).not.toContain("names");
  });

  it("the cover, the plans page and section 07 name the animals the same way", () => {
    const r = render(JANSEN);
    expect(r.cover()).toContain("2 Adults · 2 Kids · Dog (Bram)");
    expect(r.plans()).toContain("Account for everyone, and the pets: Bram.");
    expect(r.plans()).toContain("Takes the pets: Bram");
    expect(r.modules()).toContain("Bram · Dog");
  });

  it("composition() keeps the species alone when no names are given", () => {
    expect(composition({ ...JANSEN_CHECK, adults: 1, children: 1, pets: ["dog", "cat"] })).toBe("1 Adult · 1 Kid · Dog · Cat");
    expect(composition({ ...JANSEN_CHECK, adults: 1, children: 0, pets: ["dog", "cat"] }, [{ name: "Bram", species: "Dog" }, { name: "", species: "Cat" }])).toBe(
      "1 Adult · Dog (Bram) · Cat",
    );
  });
});

describe("2 · Plan A and Plan B in two clearly bounded columns", () => {
  const inside = (t: { x: number; y: number; width: number }, b: { x: number; y: number; w: number; h: number }) =>
    t.x >= b.x && t.x + t.width <= b.x + b.w && t.y > b.y && t.y < b.y + b.h;

  it.each(FIXTURE_CASES)("$name: each plan sits in its own framed box, side by side, of the same height", ({ fixture, market }) => {
    const r = render(fixtureInput(fixture, market));
    const page = r.pageOf("03 PLAN A, PLAN B & CRISIS PROTOCOLS");
    const titleA = r.log.find((l) => l.page === page && l.text === "PLAN A · STAY HOME")!;
    const titleB = r.log.find((l) => l.page === page && l.text === "PLAN B · LEAVE")!;
    const boxes = r.shapes.filter((s) => s.page === page && s.kind === "box");
    const boxA = boxes.find((b) => inside(titleA, b))!;
    const boxB = boxes.find((b) => inside(titleB, b))!;
    expect(boxA, "box around Plan A").toBeDefined();
    expect(boxB, "box around Plan B").toBeDefined();
    expect(boxA).not.toBe(boxB);
    // Side by side, a clear gap between them, the same top and the same height.
    expect(boxB.x).toBeGreaterThanOrEqual(boxA.x + boxA.w + 4);
    expect(boxB.y).toBeCloseTo(boxA.y, 3);
    expect(boxB.h).toBeCloseTo(boxA.h, 3);
    // Every field label of each plan is inside its own box.
    for (const label of ["MEETING POINT IF WE ARE APART"]) expect(inside(r.log.find((l) => l.page === page && l.text === label)!, boxA), label).toBe(true);
    for (const label of ["MEETING POINT OUTSIDE THE AREA", "DESTINATION", "ROUTE OUT OF THE AREA"])
      expect(inside(r.log.find((l) => l.page === page && l.text === label)!, boxB), label).toBe(true);
  });

  it.each(FIXTURE_CASES)("$name: a vertical divider runs between FIRST 5 MINUTES and the neighbours", ({ fixture, market }) => {
    const r = render(fixtureInput(fixture, market));
    const page = r.pageOf("03 PLAN A, PLAN B & CRISIS PROTOCOLS");
    const first = r.log.find((l) => l.page === page && l.text === "FIRST 5 MINUTES")!;
    const nb = r.log.find((l) => l.page === page && /^NEIGHBOU?RS$/.test(l.text))!;
    const divider = r.shapes.find((s) => s.page === page && s.kind === "vline" && s.x > first.x + first.width && s.x < nb.x && s.y <= first.y && s.y + s.h > first.y + 30);
    expect(divider).toBeDefined();
  });
});
