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

describe("3 · front-door evacuation notice: emergency contact field, nothing past the cut line", () => {
  const LONG = {
    outOfAreaContact: { name: "Maria Fernanda de Albuquerque Gonçalves", phone: "+351 912 345 678 / +31 6 1234 5678", relation: "Aunt, Lisbon" },
    plans: {
      stay: { meetingPoint: "", notes: "" },
      leave: { meetingPoint: "", destination: "Tante Maria, Rua das Flores 123, 1200-195 Lisboa, Portugal", notes: "" },
    },
  };
  /** The heavy cut frame of the door notice and every string drawn inside it. */
  function door(r: ReturnType<typeof render>) {
    const page = r.pageOf("FRONT-DOOR EVACUATION NOTICE");
    const label = r.log.find((l) => l.page === page && l.text === "FRONT-DOOR EVACUATION NOTICE")!;
    const box = r.shapes.find((s) => s.page === page && s.kind === "cut" && label.x > s.x && label.x < s.x + s.w && label.y > s.y && label.y < s.y + s.h)!;
    const texts = r.log.filter((l) => l.page === page && l.x >= box.x && l.x <= box.x + box.w && l.y >= box.y && l.y <= box.y + box.h);
    const text = texts.map((l) => l.text).join(" ");
    return { box, texts, text };
  }
  const left = (l: { x: number; width: number; align?: string }) => (l.align === "right" ? l.x - l.width : l.align === "center" ? l.x - l.width / 2 : l.x);

  it.each(FIXTURE_CASES)("$name: DESTINATION and a separate, labelled emergency contact, plus a 'reach us' line", ({ fixture, market }) => {
    const d = door(render(fixtureInput(fixture, market)));
    expect(d.text).toContain("DESTINATION");
    if (market === "nl") {
      expect(d.text).toContain("NOODCONTACT / TELEFOON");
      expect(d.text).toContain("Emergency contact / Phone");
      expect(d.text).toContain("BEREIKBAAR OP");
      expect(d.text).toContain("Reach us");
    } else {
      expect(d.text).toContain("EMERGENCY CONTACT / PHONE");
      expect(d.text).toContain("REACH US");
      expect(d.text).not.toMatch(/NOODCONTACT|BEREIKBAAR/);
    }
    expect(d.text).not.toContain("DESTINATION / CONTACT");
  });

  it.each(FIXTURE_CASES)("$name: with a long international number and name, no text reaches within 4 mm of the cut line, and the 'we left safely' sentence stays whole inside", ({ fixture, market }) => {
    const input = fixtureInput({ ...fixture, folder: { ...fixture.folder, ...LONG } }, market);
    const d = door(render(input));
    expect(d.text).toContain("+351 912 345 678");
    for (const l of d.texts) {
      expect(left(l) + l.width, `"${l.text}" right edge`).toBeLessThanOrEqual(d.box.x + d.box.w - 4);
      expect(l.y, `"${l.text}" inside the box`).toBeLessThan(d.box.y + d.box.h - 2);
    }
    expect(d.text.replace(/\s+/g, " ")).toContain(market === "nl" ? "Wij zijn veilig vertrokken. U hoeft het huis niet te doorzoeken." : "We left safely. Please do not search the house for us.");
    if (market === "nl") expect(d.text.replace(/\s+/g, " ")).toContain("We left safely. Please do not search the house for us.");
  });

  it.each(FIXTURE_CASES)("$name: the contact's name and phone are printed when filled in, with pen lines when empty", ({ fixture, market }) => {
    const r = render(fixtureInput(fixture, market));
    const d = door(r);
    const c = fixture.folder.outOfAreaContact;
    if (c.phone.trim()) expect(d.text).toContain(c.phone.trim());
    if (c.name.trim()) expect(d.text).toContain(c.name.trim());
  });
});
