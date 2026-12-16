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
    const numbered = core.filter((n) => !r.page(n).includes("THE RED FOLDER · COVER"));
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
    if (fixture.folder.people.some((p) => !p.name.trim())) expect(text).toContain("NAME");
    expect(text).not.toContain("Our household ICE");
  });

  it.each(FIXTURE_CASES)("P0-6 $name: never tells anyone to use Airplane mode", ({ fixture, market }) => {
    const r = renderFixture(fixtureInput(fixture, market));
    expect(r.flat).not.toMatch(/airplane mode/i);
    expect(r.flat).toContain(market === "nl" ? "NL-Alert still arrives" : market === "uk" ? "Emergency Alerts still arrive" : "Wireless Emergency Alerts still arrive");
  });

  it.each(FIXTURE_CASES.filter((c) => c.fixture.id !== "D"))("N-1 $name: no core section spills onto a continuation page", ({ fixture, market }) => {
    const r = renderFixture(fixtureInput(fixture, market));
    for (const n of bonusPages(r).core) expect(r.page(n), `page ${n}`).not.toContain("(CONTINUED)");
  });

  it("the cut-out kit says school-bag cards only when there are children", () => {
    const [a, b] = ["A", "B"].map((id) => renderFixture(fixtureInput(FIXTURE_CASES.find((c) => c.fixture.id === id)!.fixture, "nl")).all);
    expect(a).toContain("WALLET ICE CARDS");
    expect(b).toContain("WALLET & SCHOOL-BAG ICE CARDS");
  });
});
