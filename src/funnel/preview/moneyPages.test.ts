import { describe, expect, it } from "vitest";
import { planPages } from "../pdf/redFolderPdf";
import { JANSEN_CHECK, JANSEN_FOLDER } from "../pdf/jansenFixture";
import { MARKETS } from "../markets/registry";
import { moneyPages } from "./moneyPages";

const plan = planPages({ folder: JANSEN_FOLDER, check: JANSEN_CHECK, updatedAt: new Date("2026-12-16T12:00:00Z"), market: MARKETS.nl });

describe("the three opening tabs of /preview", () => {
  it("point at the household's own fridge sheet, cut-out kit and plan pages", () => {
    const title = (n: number) => plan.pages[n - 1];
    expect(moneyPages(plan, "fridge").map((n) => title(n).kind)).toEqual(["fridge"]);
    expect(moneyPages(plan, "cutout").map((n) => title(n).kind)).toEqual(["cutout", "cutout"]);
    expect(moneyPages(plan, "plans").map((n) => title(n).badge)).toEqual(["03", "03", "04"]);
  });
});
