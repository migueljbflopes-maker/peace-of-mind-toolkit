import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { COPY_NOTE, COPY_PREVIEW_MARK, PREVIEW_WATERMARK, buildRedFolderPdf, buildRedFolderPreview, containBox, planPages, textLog, type RedFolderInput } from "./redFolderPdf";
import { JANSEN_CHECK, JANSEN_FOLDER } from "./jansenFixture";
import { SMITH_CHECK, SMITH_FOLDER } from "./smithFixture";
import { HUGHES_CHECK, HUGHES_FOLDER } from "./hughesFixture";
import { MARKETS } from "../markets/registry";
import type { CatalogEntry, Folder } from "../folder";

/**
 * Document copies (owner decision of 2026-12-17): photos attached in 05
 * Documents print in an appendix after the bonus sheets, two per page,
 * numbered on their own. Without photos the PDF keeps today's pages.
 */
const DATE = new Date("2026-12-17T12:00:00Z");
const PHOTOS = join(__dirname, "fixtures/photos");
const LANDSCAPE = new Uint8Array(readFileSync(join(PHOTOS, "landscape.jpg")));
const PORTRAIT = new Uint8Array(readFileSync(join(PHOTOS, "portrait.jpg")));

const entry = (n: number, photo = true, rotation: 0 | 90 | 180 | 270 = 0): CatalogEntry => ({
  id: `entry-${String(n).padStart(4, "0")}-copy`,
  title: ["Passport", "Health insurance", "Home insurance", "ID / Residence permit"][n % 4],
  kept: "Grey box, bedroom wardrobe",
  expiry: n % 2 ? "2031-04" : "",
  photo: photo ? (n % 2 ? { w: 1200, h: 850, rotation } : { w: 850, h: 1200, rotation }) : null,
});

const withCatalog = (catalog: CatalogEntry[], base: Folder = JANSEN_FOLDER): Folder => ({ ...base, documents: { ...base.documents, catalog } });
const FIXTURE = { nl: [JANSEN_FOLDER, JANSEN_CHECK], uk: [HUGHES_FOLDER, HUGHES_CHECK], us: [SMITH_FOLDER, SMITH_CHECK] } as const;
const input = (catalog: CatalogEntry[] | null, market: keyof typeof MARKETS = "nl"): RedFolderInput => ({
  folder: catalog ? withCatalog(catalog, FIXTURE[market][0]) : FIXTURE[market][0],
  check: FIXTURE[market][1],
  updatedAt: DATE,
  market: MARKETS[market],
});
const bytesFor = (catalog: CatalogEntry[]) => new Map(catalog.filter((e) => e.photo).map((e) => [e.id, e.photo!.w > e.photo!.h ? LANDSCAPE : PORTRAIT]));

describe("document copies appendix", () => {
  for (const market of ["nl", "uk", "us"] as const) {
    it(`${market}: no photos means today's pages, with up to 5 text-only entries listed on page 5`, () => {
      const today = planPages(input(null, market));
      expect(planPages(input([], market)).pages).toEqual(today.pages);
      const textOnly = planPages(input([1, 2, 3, 4, 5].map((n) => entry(n, false)), market));
      expect(textOnly.pages).toEqual(today.pages);
      expect(textOnly.copies).toBe(0);
    });
  }

  for (const [photos, pages] of [
    [1, 1],
    [2, 1],
    [3, 2],
    [8, 4],
  ] as const) {
    it(`${photos} photo${photos > 1 ? "s" : ""}: ${pages} appendix page${pages > 1 ? "s" : ""} at the end, core and bonus numbering unchanged`, () => {
      const catalog = Array.from({ length: photos }, (_, i) => entry(i + 1));
      const today = planPages(input(null));
      const plan = planPages(input(catalog));
      expect(plan.copies).toBe(photos);
      expect(plan.pages.filter((p) => p.kind === "appendix")).toHaveLength(pages);
      expect(plan.pages.slice(-pages).every((p) => p.kind === "appendix" && p.badge === "A")).toBe(true);
      // More than 5 typed documents: their rows continue page 5 onto one more page; that is the only other change.
      const longIndex = photos > 5 ? 1 : 0;
      expect(plan.pages.length).toBe(today.pages.length + pages + longIndex);
      if (!longIndex) expect(plan.pages.slice(0, today.pages.length)).toEqual(today.pages);

      const doc = buildRedFolderPdf(input(catalog), { compress: false });
      const log = textLog(doc);
      const labels = log.map((t) => t.text).filter((t) => /^(PAGE|BONUS|APPENDIX) /.test(t));
      const todayLabels = textLog(buildRedFolderPdf(input(null), { compress: false }))
        .map((t) => t.text)
        .filter((t) => /^(PAGE|BONUS) /.test(t));
      if (!longIndex) expect(labels.filter((t) => !t.startsWith("APPENDIX"))).toEqual(todayLabels);
      else expect(labels.filter((t) => t.startsWith("BONUS"))).toEqual(todayLabels.filter((t) => t.startsWith("BONUS")));
      expect(labels.filter((t) => t.startsWith("APPENDIX"))).toEqual(Array.from({ length: pages }, (_, i) => `APPENDIX ${i + 1} / ${pages} · DOCUMENT COPIES`));
    });
  }

  it("prints title, where the original is, expiry and the reference note at 8 pt or more", () => {
    const doc = buildRedFolderPdf({ ...input([entry(1), entry(2)]), photos: bytesFor([entry(1), entry(2)]) }, { compress: false });
    const last = doc.getNumberOfPages();
    const page = textLog(doc).filter((t) => t.page === last);
    const words = page.map((t) => t.text);
    expect(words).toContain("A1");
    expect(words).toContain("A2");
    expect(words).toContain(entry(1).title.toUpperCase());
    expect(words).toContain("Original: Grey box, bedroom wardrobe · Expires 2031-04");
    expect(words.filter((t) => t === COPY_NOTE)).toHaveLength(2);
    expect(page.find((t) => t.text === COPY_NOTE)!.size).toBe(8);
    expect(Math.min(...page.map((t) => t.size))).toBeGreaterThanOrEqual(8);
    // The paid PDF never carries the preview mark.
    expect(words).not.toContain(COPY_PREVIEW_MARK);
  });

  it("lists the catalog at the top of 05 Documents and points Start here to the appendix", () => {
    const catalog = [entry(1), entry(2, false)];
    const words = textLog(buildRedFolderPdf(input(catalog), { compress: false })).map((t) => t.text);
    expect(words).toContain("YOUR DOCUMENTS");
    expect(words).toContain(`${entry(1).title} · expires 2031-04`);
    expect(words).toContain(entry(2).title);
    expect(words).toContain("Copy: appendix A1");
    expect(words).toContain("Copies of 1 document: printed in the appendix");
    expect(words).toContain("Document copies");
  });

  it("8 photos: the JPEGs go in as they are, and the file stays under 2.5 MB", () => {
    const catalog = Array.from({ length: 8 }, (_, i) => entry(i + 1));
    const photos = bytesFor(catalog);
    const base = buildRedFolderPdf(input(null)).output("arraybuffer").byteLength;
    const size = buildRedFolderPdf({ ...input(catalog), photos }).output("arraybuffer").byteLength;
    const jpegs = [...photos.values()].reduce((n, b) => n + b.length, 0);
    expect(size).toBeGreaterThan(base + jpegs);
    expect(size - base - jpegs).toBeLessThan(40_000);
    expect(size).toBeLessThan(2.5 * 1024 * 1024);
  });

  it("US Letter: the appendix fits two copies a page too", () => {
    const catalog = Array.from({ length: 3 }, (_, i) => entry(i + 1));
    const plan = planPages(input(catalog, "us"));
    expect(plan.pages.filter((p) => p.kind === "appendix")).toHaveLength(2);
  });

  it("fits a photo inside its frame without stretching it", () => {
    const box = containBox(1200, 850, 20, 40, 176, 100);
    expect(box.w / box.h).toBeCloseTo(1200 / 850, 6);
    expect(box.h).toBeCloseTo(100, 6);
    expect(box.x).toBeGreaterThanOrEqual(20);
    expect(box.x + box.w).toBeLessThanOrEqual(196.0001);
    const tall = containBox(850, 1200, 20, 40, 176, 100);
    expect(tall.w / tall.h).toBeCloseTo(850 / 1200, 6);
    expect(tall.y).toBeCloseTo(40, 6);
  });

  it("/preview: a recorded box per photo, upright size, with the mark on top, and no image bytes", () => {
    const catalog = [entry(1, true, 90), entry(2), entry(3)];
    const { recording, plan } = buildRedFolderPreview(input(catalog));
    const appendix = plan.pages.filter((p) => p.kind === "appendix").map((p) => recording.pages[p.n - 1]);
    expect(appendix).toHaveLength(2);
    const ops = appendix.flat();
    const images = ops.flatMap((op) => (op.kind === "image" ? [op] : []));
    expect(images.map((i) => i.photoId)).toEqual(catalog.map((e) => e.id));
    // Rotated a quarter turn: the 1200 × 850 photo stands upright in its box.
    expect(images[0].rotation).toBe(90);
    expect(images[0].h / images[0].w).toBeCloseTo(1200 / 850, 4);
    for (const image of images) {
      const after = ops.slice(ops.indexOf(image));
      expect(after.some((op) => op.kind === "text" && op.lines.includes(COPY_PREVIEW_MARK) && op.angle === 0)).toBe(true);
    }
    // The page's diagonal mark goes under each copy's label: the label and its white strip are painted last.
    for (const page of appendix) {
      const lastDiagonal = page.map((op) => op.kind === "text" && op.lines.includes(PREVIEW_WATERMARK)).lastIndexOf(true);
      const labels = page.flatMap((op, i) => (op.kind === "text" && op.lines.includes(COPY_PREVIEW_MARK) ? [i] : []));
      expect(lastDiagonal).toBeGreaterThan(-1);
      expect(labels.length).toBeGreaterThan(0);
      for (const i of labels) {
        expect(i).toBeGreaterThan(lastDiagonal);
        const strip = page[i - 1];
        expect(strip.kind === "rect" && strip.fill).toBe(true);
      }
    }
    expect(JSON.stringify(recording).length).toBeLessThan(2_000_000);
    expect(JSON.stringify(recording)).not.toMatch(/\/9j\/|JFIF/);
  });
});
