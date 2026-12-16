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
