import { describe, expect, it } from "vitest";
import { MARKETS } from "../markets/registry";
import { landingFaq, LANDING } from "../copy/en";
import { filledPages } from "../preview/IceCard";
import { emptyFolder } from "../folder";
import { JANSEN_FOLDER } from "../pdf/jansenFixture";
import { HUGHES_CHECK, HUGHES_FOLDER } from "../pdf/hughesFixture";
import { buildRedFolderPdf } from "../pdf/redFolderPdf";
import { textLog } from "../pdf/layout";

describe("landing copy by market", () => {
  it("names each market's own guidance, unit and paper", () => {
    expect(landingFaq(MARKETS.nl)[0].q).toBe("Is this the same as the government's 72-hour booklet?");
    expect(landingFaq(MARKETS.us)[0].a).toContain("sized in gallons");
    expect(landingFaq(MARKETS.us)[5].a).toContain("(US Letter)");
    // Post-launch CRO: the landing names no price; /preview shows it.
    for (const market of Object.values(MARKETS)) {
      expect(JSON.stringify(landingFaq(market)), market.id).not.toContain(market.price.label);
      expect(JSON.stringify(landingFaq(market)), market.id).not.toMatch(/no questions|within 14 days/i);
    }
  });

  it("asks about the Priority Services Register in the UK only", () => {
    expect(landingFaq(MARKETS.uk)).toHaveLength(8);
    expect(landingFaq(MARKETS.nl)).toHaveLength(7);
    expect(landingFaq(MARKETS.us)).toHaveLength(7);
  });

  it("lists the 8 printed sections (the page count depends on the household)", () => {
    expect(LANDING.contents).toHaveLength(8);
    expect(LANDING.pageCaptions).toHaveLength(8);
  });
});

describe("filledPages", () => {
  it("ticks the pages that hold answers, and always the calculated ones", () => {
    expect(filledPages(emptyFolder(2))).toEqual([false, false, false, true, false, false, true, true]);
    expect(filledPages(JANSEN_FOLDER)).toEqual(Array(8).fill(true));
  });
});

describe("the Hughes family (UK fixture)", () => {
  it("prints 13 A4 pages (cover, start here, 6 core with 03 on two pages, 07 pets, fridge, cut-out kit on 2 pages for four people) with 999 and British numbers", () => {
    const doc = buildRedFolderPdf({ folder: HUGHES_FOLDER, check: HUGHES_CHECK, market: MARKETS.uk, updatedAt: new Date("2026-12-15T12:00:00Z") });
    expect(doc.getNumberOfPages()).toBe(13);
    const text = textLog(doc).map((l) => l.text).join(" ");
    expect(text).toContain("999");
    expect(text).toContain("07700 900517");
    expect(text).toContain("The Hughes household");
  });
});
