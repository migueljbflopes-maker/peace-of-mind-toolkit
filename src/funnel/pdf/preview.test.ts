import { describe, expect, it } from "vitest";
import { buildRedFolderPdf, buildRedFolderPreview, COPY_PREVIEW_MARK, planPages, PREVIEW_WATERMARK, textLog, type RedFolderInput } from "./redFolderPdf";
import { blurRows, SHARP_TOP } from "../preview/paintPage";
import { JANSEN_CHECK, JANSEN_FOLDER } from "./jansenFixture";
import { MARKETS } from "../markets/registry";
import type { DrawOp } from "./record";

/**
 * /preview shows the household's real pages, painted from a recording of the
 * very PDF code that makes the paid file, with a PREVIEW mark across every
 * page. The paid PDF never carries that mark.
 */
const DATE = new Date("2026-12-16T12:00:00Z");
const input = (market: keyof typeof MARKETS): RedFolderInput => ({ folder: JANSEN_FOLDER, check: JANSEN_CHECK, updatedAt: DATE, market: MARKETS[market] });

const texts = (ops: DrawOp[]) => ops.flatMap((op) => (op.kind === "text" ? op.lines : []));

describe("preview recording", () => {
  for (const market of ["nl", "uk", "us"] as const) {
    it(`${market}: has the paid PDF's pages and words, plus the PREVIEW mark on every page`, () => {
      const paid = buildRedFolderPdf(input(market), { compress: false });
      const { recording } = buildRedFolderPreview(input(market));

      expect(recording.pages.length).toBe(paid.getNumberOfPages());
      expect(recording.width).toBeCloseTo(paid.internal.pageSize.getWidth(), 3);
      expect(recording.height).toBeCloseTo(paid.internal.pageSize.getHeight(), 3);

      const log = textLog(paid);
      recording.pages.forEach((ops, i) => {
        const painted = texts(ops);
        expect(painted.filter((t) => t === PREVIEW_WATERMARK).length, `page ${i + 1}`).toBeGreaterThanOrEqual(2);
        const words = painted.filter((t) => t !== PREVIEW_WATERMARK).join(" ").split(/\s+/).filter(Boolean).sort();
        const printed = log.filter((l) => l.page === i + 1).map((l) => l.text).join(" ").split(/\s+/).filter(Boolean).sort();
        expect(words, `page ${i + 1}`).toEqual(printed);
      });
    });
  }

  it("the household's own answers are what the preview paints", () => {
    const all = buildRedFolderPreview(input("nl")).recording.pages.flatMap(texts).join(" ");
    expect(all).toContain("Bram");
    expect(all).toContain("Lindengracht 42");
    expect(all).toContain("Sanne Jansen");
  });
});

describe("/preview blurs the lower 55 % of every page (2026-12-17)", () => {
  for (const market of ["nl", "uk", "us"] as const) {
    it(`${market}: every page marks where its preview marks start, and only the marks come after`, () => {
      const { recording, plan } = buildRedFolderPreview(input(market));
      // Cover, sections 01–06, modules, fridge sheet, cut-out kit: no page is left out.
      expect(plan.pages.map((p) => p.kind)).toEqual(expect.arrayContaining(["cover", "start", "core", "fridge", "cutout"]));
      recording.pages.forEach((ops, i) => {
        const from = recording.overlayFrom[i];
        expect(from, `page ${i + 1}`).toBeTypeOf("number");
        // Everything of the page itself comes before the blur; after it, only the marks.
        expect(ops.slice(0, from).some((op) => op.kind === "text" && op.lines.includes(PREVIEW_WATERMARK)), `page ${i + 1}`).toBe(false);
        const marks = ops.slice(from);
        expect(texts(marks).filter((t) => t === PREVIEW_WATERMARK).length, `page ${i + 1}`).toBe(2);
        expect(texts(marks).every((t) => t === PREVIEW_WATERMARK || t === COPY_PREVIEW_MARK), `page ${i + 1}`).toBe(true);
      });
    });
  }

  it("keeps the top 45 % sharp and blurs every row from there down, after a short fade", () => {
    expect(SHARP_TOP).toBe(0.45);
    for (const height of [130, 425, 1273, 1800]) {
      const { fadeTop, top } = blurRows(height);
      expect(top).toBe(Math.round(height * 0.45));
      expect(top - fadeTop).toBeGreaterThanOrEqual(0);
      expect(top - fadeTop).toBeLessThanOrEqual(Math.ceil(height * 0.02));
      expect((height - top) / height).toBeGreaterThanOrEqual(0.55 - 1 / height);
    }
  });
});

describe("the paid PDF", () => {
  for (const market of ["nl", "uk", "us"] as const) {
    it(`${market}: never carries the PREVIEW mark`, () => {
      const paid = buildRedFolderPdf(input(market), { compress: false });
      expect(textLog(paid).some((l) => l.text.includes("PREVIEW"))).toBe(false);
      expect(paid.output()).not.toContain("PREVIEW");
    });
  }
});

describe("planPages", () => {
  it("lists the household's real pages, in print order", () => {
    const plan = planPages(input("nl"));
    expect(plan.pages.map((p) => p.kind)).toEqual(["cover", "start", "core", "core", "core", "core", "core", "core", "core", "modules", "fridge", "cutout", "cutout", "dutch", "shopping"]);
    expect(plan.pages.map((p) => p.n)).toEqual(plan.pages.map((_, i) => i + 1));
    expect(plan.corePages).toBe(7);
    expect(plan.modules).toBe("Children & pets");
    expect(plan.iceCards).toBe(6);
    expect(plan.pages.filter((p) => p.badge === "03").map((p) => p.continued)).toEqual([false, true]);
  });

  it("matches the page count of the PDF it describes, in every market", () => {
    for (const market of ["nl", "uk", "us"] as const) {
      expect(planPages(input(market)).pages.length).toBe(buildRedFolderPdf(input(market), { compress: false }).getNumberOfPages());
    }
  });

  it("shows a module page only when the plan names a module, and still matches the PDF", () => {
    const plan = planPages({ ...input("uk"), check: { ...JANSEN_CHECK, children: 0, pets: [], medication: false }, folder: { ...JANSEN_FOLDER, pets: [] } });
    expect(plan.pages.some((p) => p.kind === "modules")).toBe(plan.modules !== "");
    expect(plan.pages.length).toBe(buildRedFolderPdf({ ...input("uk"), check: { ...JANSEN_CHECK, children: 0, pets: [], medication: false }, folder: { ...JANSEN_FOLDER, pets: [] } }, { compress: false }).getNumberOfPages());
  });
});
