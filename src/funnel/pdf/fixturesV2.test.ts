import { describe, expect, it } from "vitest";
import { householdSize } from "../supplyList";
import { MARKETS } from "../markets/registry";
import { FIXTURE_CASES, fixtureInput, renderFixture } from "./fixtures/render";

/**
 * Red Folder v2 acceptance (docs/red-folder-v2-plan.md): the four test
 * households A–D in the three markets. Rules that depend on a v2 change are
 * added with that change.
 */
describe("Red Folder v2 fixtures A–D × NL, UK, US", () => {
  it.each(FIXTURE_CASES)("$name renders on the market's paper, with nothing undefined", ({ fixture, market }) => {
    const { doc, all } = renderFixture(fixtureInput(fixture, market));
    const { width } = doc.internal.pageSize;
    expect(Math.round(width)).toBe(market === "us" ? 216 : 210);
    expect(all).not.toMatch(/undefined|NaN|null|\[object/);
  });

  it.each(FIXTURE_CASES)("$name: water stays at the official rule × people × 3 days", ({ fixture, market }) => {
    const m = MARKETS[market];
    const total = householdSize(fixture.check) * m.water.perPersonPerDay * 3;
    expect(renderFixture(fixtureInput(fixture, market)).all).toContain(`${total} ${m.water.unit}`);
  });
});

/** The UK's Priority Services Register box quotes the scheme's own eligibility ("has young children"). */
const withoutPsr = (text: string) => text.split(MARKETS.uk.prioritySupport!.text).join(" ");

/** Page numbers of the fridge sheet and the cut-out kit pages. */
function bonusPages(r: ReturnType<typeof renderFixture>) {
  const pages = Array.from({ length: r.pages }, (_, i) => i + 1);
  const fridge = pages.find((n) => r.page(n).includes("STICK THIS SHEET ON YOUR FRIDGE"))!;
  const cutOut = pages.filter((n) => n > fridge && r.page(n).includes("CUT-OUT KIT"));
  return { fridge, cutOut, core: pages.filter((n) => n < fridge) };
}

const personLabel = (name: string, i: number) => name.trim() || `Person ${i + 1}`;

describe("P0 fixes (V1-2)", () => {
  it.each(FIXTURE_CASES)("P0-1 $name: the fridge sheet has one row per person, then Visitor / other", ({ fixture, market }) => {
    const r = renderFixture(fixtureInput(fixture, market));
    const { fridge } = bonusPages(r);
    const rows = r.log.filter((l) => l.page === fridge).map((l) => l.text);
    fixture.folder.people.forEach((p, i) => expect(rows, personLabel(p.name, i)).toContain(personLabel(p.name, i)));
    const visitor = rows.indexOf("Visitor / other:");
    expect(visitor).toBeGreaterThan(rows.indexOf(personLabel(fixture.folder.people.at(-1)!.name, fixture.folder.people.length - 1)));
  });

  it.each(FIXTURE_CASES)("P0-2 $name: the red-bar legend shows only when a row has a red bar", ({ fixture, market }) => {
    const r = renderFixture(fixtureInput(fixture, market));
    const alerts = fixture.folder.people.some((p) => /penicillin|bee|cow|peanut|iodine|sulfa|apixaban|salbutamol/i.test(p.allergies + p.medication));
    expect(r.page(bonusPages(r).fridge).includes("Red bar"), fixture.id).toBe(alerts);
  });

  it.each(FIXTURE_CASES.filter((c) => c.fixture.id === "A"))("P0-3 $name: no line for children, school or pets anywhere", ({ fixture, market }) => {
    const all = withoutPsr(renderFixture(fixtureInput(fixture, market)).flat);
    expect(all).not.toMatch(/child|school|kids/i);
    expect(all).not.toMatch(/\bpets?\b|pet-friendly|animals/i);
  });

  it.each(FIXTURE_CASES)("P0-4 $name: every core page says its real number out of the real total", ({ fixture, market }) => {
    const r = renderFixture(fixtureInput(fixture, market));
    const { core } = bonusPages(r);
    // Page 1 is the cover, unnumbered; every page after it up to the fridge sheet is numbered.
    expect(r.page(1)).not.toMatch(/PAGE \d\d \//);
    const numbered = core.filter((n) => n > 1);
    numbered.forEach((n, i) => {
      expect(r.page(n), `page ${n}`).toMatch(new RegExp(`PAGE ${String(i + 1).padStart(2, "0")} / ${String(numbered.length).padStart(2, "0")} · `));
    });
  });

  it.each(FIXTURE_CASES)("P0-5 $name: one ICE card per person at least, each naming its holder", ({ fixture, market }) => {
    const r = renderFixture(fixtureInput(fixture, market));
    const { cutOut } = bonusPages(r);
    const cards = r.log.filter((l) => cutOut.includes(l.page) && l.text === "ICE · EMERGENCY CARD");
    expect(cards.length).toBeGreaterThanOrEqual(Math.max(3, fixture.folder.people.length));
    const text = cutOut.map((n) => r.page(n)).join(" ");
    for (const p of fixture.folder.people) if (p.name.trim()) expect(text).toContain(p.name.trim());
    // V2-2: in the Netherlands the blank name line reads "Naam / Name".
    if (fixture.folder.people.some((p) => !p.name.trim())) expect(text).toContain(market === "nl" ? "Naam / Name" : "NAME");
    expect(text).not.toContain("Our household ICE");
  });

  it.each(FIXTURE_CASES)("P0-6 $name: never tells anyone to use Airplane mode", ({ fixture, market }) => {
    const r = renderFixture(fixtureInput(fixture, market));
    expect(r.flat).not.toMatch(/airplane mode/i);
    expect(r.flat).toContain(market === "nl" ? "NL-Alert still arrives" : market === "uk" ? "Emergency Alerts still arrive" : "Wireless Emergency Alerts still arrive");
  });

  // V2-1: with 10 pt instructions and 8 mm writing lines, 03 Plans takes two pages. Its second page is
  // planned: it starts with the whole "If this happens" cards. No other core section continues.
  it.each(FIXTURE_CASES.filter((c) => c.fixture.id !== "D"))("N-1 $name: no core section spills onto a continuation page, except 03's planned second page", ({ fixture, market }) => {
    const r = renderFixture(fixtureInput(fixture, market));
    const continued = bonusPages(r).core.filter((n) => r.page(n).includes("(CONTINUED)"));
    expect(continued).toHaveLength(1);
    const page = r.log.filter((l) => l.page === continued[0]).map((l) => l.text);
    expect(page.join(" ")).toContain("PLANS (CONTINUED)");
    // First thing under the running header and its page label: the cards' title.
    expect(page.find((t) => !t.startsWith("THE RED FOLDER") && !t.startsWith("PAGE "))).toBe("IF THIS HAPPENS");
  });

  it("the cut-out kit says school-bag cards only when there are children", () => {
    const [a, b] = ["A", "B"].map((id) => renderFixture(fixtureInput(FIXTURE_CASES.find((c) => c.fixture.id === id)!.fixture, "nl")).all);
    expect(a).toContain("WALLET ICE CARDS");
    expect(b).toContain("WALLET & SCHOOL-BAG ICE CARDS");
  });
});

describe("v2 structure: cover, Start here, core, modules, bonus (V1-5)", () => {
  const EXPECTED: Record<string, { pages: number; modules: string | null }> = {
    // V2-1: one page more each, 03 Plans' planned second page (larger type, 8 mm writing lines).
    A: { pages: 11, modules: null },
    B: { pages: 13, modules: "07 CHILDREN & PETS" },
    C: { pages: 12, modules: "07 PETS & SUPPORT NEEDS" },
    // V1-6: five person cards with a medication table need three rows, so 01 continues.
    D: { pages: 14, modules: "07 SUPPORT NEEDS" },
  };

  it.each(FIXTURE_CASES)("$name: cover, then Start here, then only the modules that apply", ({ fixture, market }) => {
    const r = renderFixture(fixtureInput(fixture, market));
    const want = EXPECTED[fixture.id];
    // The Netherlands adds the two Dutch sheets (2026-12-25).
    expect(r.pages).toBe(want.pages + (market === "nl" ? 2 : 0));
    expect(r.page(1)).toContain("72-hour household emergency plan");
    expect(r.page(2)).toContain("00 START HERE: 20 MINUTES");
    if (want.modules) expect(r.flat).toContain(want.modules);
    else expect(r.flat).not.toMatch(/\b07 [A-Z]{2}/);
  });

  it.each(FIXTURE_CASES)("$name: every page reference on the cover and in Start here points at the page with that header", ({ fixture, market }) => {
    const r = renderFixture(fixtureInput(fixture, market));
    const refs = r.log.filter((l) => l.page <= 2 && /^(p\. |page )\d\d$|^bonus \d$/.test(l.text)).map((l) => l.text);
    expect(refs.length).toBeGreaterThanOrEqual(10);
    for (const ref of refs) {
      const [, word, n] = /^(p\.|page|bonus) (\d+)$/.exec(ref)!;
      const label = word === "bonus" ? `BONUS ${Number(n)} / ` : `PAGE ${n} / `;
      const target = Array.from({ length: r.pages }, (_, i) => i + 1).filter((p) => r.page(p).includes(label));
      expect(target, ref).toHaveLength(1);
    }
  });

  it("Start here says which of the ten things are already filled in", () => {
    const d = renderFixture(fixtureInput(FIXTURE_CASES.find((c) => c.fixture.id === "D")!.fixture, "nl"));
    const a = renderFixture(fixtureInput(FIXTURE_CASES.find((c) => c.fixture.id === "A")!.fixture, "nl"));
    const count = (r: typeof d, s: string) => r.log.filter((l) => l.page === 2 && l.text === s).length;
    expect(count(a, "Filled in")).toBe(0);
    expect(count(d, "Filled in")).toBeGreaterThanOrEqual(6);
    expect(count(d, "Filled in") + count(d, "Write by hand")).toBe(10);
  });
});

describe("v2 content per page (V1-6)", () => {
  const get = (id: string, market: "nl" | "uk" | "us") => renderFixture(fixtureInput(FIXTURE_CASES.find((c) => c.fixture.id === id)!.fixture, market));

  it.each(FIXTURE_CASES.filter((c) => c.fixture.id === "A"))("$name: no gas anywhere for a household without gas", ({ fixture, market }) => {
    const r = renderFixture(fixtureInput(fixture, market));
    expect(r.flat).not.toMatch(/gas shut-off|smell of gas/i);
    expect(r.flat).toContain("HEATING: HOW TO SWITCH OFF");
    expect(r.flat).toContain("Life insurance");
    expect(r.flat).not.toContain("Car and life insurance");
    expect(r.flat).not.toMatch(/tank at least half full/);
  });

  it.each(FIXTURE_CASES.filter((c) => c.fixture.id === "B"))("$name: gas and car lines for a household with both", ({ fixture, market }) => {
    const r = renderFixture(fixtureInput(fixture, market));
    expect(r.flat).toContain("GAS SHUT-OFF");
    expect(r.flat).toContain("Smell of gas");
    expect(r.flat).toContain("Car and life insurance");
    expect(r.flat).toContain("tank at least half full");
  });

  it("NL cash: the official €70 per adult and €30 per child; no amount in the UK or US", () => {
    expect(get("A", "nl").flat).toContain("Cash in small notes and coins: €140 · official advice");
    expect(get("B", "nl").flat).toContain("Cash in small notes and coins: €200 · official advice");
    for (const m of ["uk", "us"] as const) for (const id of ["A", "B", "C", "D"]) expect(get(id, m).flat).not.toContain("€");
  });

  it("the siren line and the noodsteunpunt are printed in the Netherlands only", () => {
    const nl = get("A", "nl").flat;
    expect(nl).toContain("Siren: go inside, close windows and doors, turn on the regional radio. Test: first Monday of the month at 12:00.");
    expect(nl).toContain("NOODSTEUNPUNT");
    for (const m of ["uk", "us"] as const) {
      const r = get("A", m).flat;
      expect(r).not.toMatch(/siren|noodsteunpunt|veiligheidsregio/i);
      expect(r).toContain("WHERE OFFICIAL INFORMATION COMES FROM");
    }
  });

  it("flood advice follows the home; neighbours are printed from the folder", () => {
    expect(get("A", "nl").flat).toContain("do not use the lift");
    expect(get("B", "nl").flat).toContain("Move people, medication, this folder and chargers upstairs");
    const d = get("D", "nl");
    const nb = FIXTURE_CASES.find((c) => c.fixture.id === "D")!.fixture.folder.neighbours.weCheckOn[0];
    expect(d.flat).toContain(nb.name);
  });

  it("supplies: baby things only for a child under 2, warm clothing and a 2-minute grab list for everyone", () => {
    expect(get("B", "nl").flat).toContain("Baby food, formula and nappies");
    expect(get("D", "nl").flat).not.toContain("Baby food");
    for (const id of ["A", "B", "C", "D"]) {
      const r = get(id, "uk");
      expect(r.flat).toContain("GRAB IN 2 MINUTES");
      expect(r.flat).toMatch(/warm cloth/i);
    }
  });

  it("page 01 has a medication table per person; page 06 checks the public alerts and keeps six reviews", () => {
    const b = get("B", "us");
    expect(b.flat).toContain("WHERE IT IS KEPT");
    expect(b.flat).toContain("DOCTOR (NAME & PHONE)");
    expect(get("B", "nl").flat).toContain("GP / HUISARTS (NAME & PHONE)");
    expect(b.flat).toContain("CHECK: WIRELESS EMERGENCY ALERTS ARE SWITCHED ON");
    expect(get("A", "nl").flat).toContain("CHECK: NL-ALERT IS SWITCHED ON");
    expect(b.flat.match(/Date ____-__-__/g)).toHaveLength(6);
  });
});

describe("every character printed has a glyph in the embedded fonts", () => {
  // The Unicode set of scripts/build-pdf-fonts.py: Basic Latin, Latin-1 and a few signs.
  const SIGNS = [0x2013, 0x2014, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2026, 0x2032, 0x2033, 0x2192, 0x2212, 0x2122, 0x20ac];
  const inFont = (cp: number) => (cp >= 0x20 && cp < 0x7f) || (cp >= 0xa0 && cp < 0x100) || SIGNS.includes(cp);
  it.each(FIXTURE_CASES)("$name", ({ fixture, market }) => {
    const missing = [...new Set([...renderFixture(fixtureInput(fixture, market)).flat].filter((ch) => !inFont(ch.codePointAt(0)!)))];
    expect(missing).toEqual([]);
  });
});
