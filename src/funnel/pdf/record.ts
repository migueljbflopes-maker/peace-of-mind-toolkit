import type { jsPDF } from "jspdf";

/**
 * Records what a Red Folder PDF draws, page by page, so /preview can paint
 * the very same pages on a canvas (src/funnel/preview/paintPage.ts) without
 * a PDF reader. The PDF code calls a small part of jsPDF; every drawing call
 * of that part is wrapped here on one document instance and stored with the
 * drawing state it ran with. Positions are in mm, as jsPDF computed them,
 * so the canvas shows the PDF's own layout.
 *
 * Built and kept in this browser only.
 */

type RGB = [number, number, number];

export interface DrawState {
  family: string;
  style: string;
  /** Font size in pt. */
  size: number;
  textColor: RGB;
  drawColor: RGB;
  fillColor: RGB;
  lineWidth: number;
  dash: number[];
}

export type DrawOp =
  | { kind: "text"; state: DrawState; lines: string[]; x: number; y: number; align?: "left" | "right" | "center"; charSpace: number; angle: number; lineHeightFactor: number }
  | { kind: "rect"; state: DrawState; x: number; y: number; w: number; h: number; fill: boolean; stroke: boolean }
  | { kind: "line"; state: DrawState; x1: number; y1: number; x2: number; y2: number }
  /**
   * A document photo (appendix, 2026-12-17): only its id and its box, already
   * fitted. The bytes are never part of a recording; /preview paints a
   * 16 px blur of the thumbnail there (paintPage.ts).
   */
  | { kind: "image"; photoId: string; x: number; y: number; w: number; h: number; rotation: 0 | 90 | 180 | 270 };

export interface Recording {
  /** Page size in mm. */
  width: number;
  height: number;
  /** Index 0 is page 1. */
  pages: DrawOp[][];
  /**
   * Per page, the index in `pages[i]` where the preview marks start (the
   * diagonal PREVIEW mark and the DOCUMENT COPY labels). /preview blurs the
   * lower part of the page before painting them, so they stay sharp.
   * Missing: the page has no marks.
   */
  overlayFrom: (number | undefined)[];
}

/** jsPDF colours arrive as (r, g, b) numbers or a single grey/hex value. */
function rgb(args: unknown[]): RGB {
  const [a, b, c] = args;
  if (typeof a === "number" && typeof b === "number" && typeof c === "number") return [a, b, c];
  if (typeof a === "number") return [a, a, a];
  if (typeof a === "string" && /^#?[0-9a-f]{6}$/i.test(a)) {
    const hex = a.replace("#", "");
    return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
  }
  return [0, 0, 0];
}

export interface Recorder {
  /** Every page's drawing; call once the PDF is finished. */
  finish(): Recording;
  /** Marks where a document photo goes on the current page. */
  image(photoId: string, x: number, y: number, w: number, h: number, rotation: 0 | 90 | 180 | 270): void;
  /** Everything drawn on the current page from now on is a preview mark, painted over the blur. */
  overlay(): void;
}

/** Starts recording `doc`. */
export function recordDrawing(doc: jsPDF): Recorder {
  const pages: DrawOp[][] = [];
  const overlayFrom: (number | undefined)[] = [];
  const state: DrawState = { family: "FolderSans", style: "normal", size: 9, textColor: [0, 0, 0], drawColor: [0, 0, 0], fillColor: [0, 0, 0], lineWidth: 0.2, dash: [] };
  const snapshot = (): DrawState => ({ ...state, textColor: [...state.textColor] as RGB, drawColor: [...state.drawColor] as RGB, fillColor: [...state.fillColor] as RGB, dash: [...state.dash] });
  const push = (op: DrawOp) => {
    const n = doc.getCurrentPageInfo().pageNumber - 1;
    (pages[n] ??= []).push(op);
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d = doc as any;
  const wrap = (name: string, before: (...args: unknown[]) => void) => {
    const original = d[name].bind(doc);
    d[name] = (...args: unknown[]) => {
      before(...args);
      return original(...args);
    };
  };

  wrap("setFont", (family, style) => {
    if (typeof family === "string") state.family = family;
    if (typeof style === "string") state.style = style;
  });
  wrap("setFontSize", (size) => {
    if (typeof size === "number") state.size = size;
  });
  wrap("setTextColor", (...args) => (state.textColor = rgb(args)));
  wrap("setDrawColor", (...args) => (state.drawColor = rgb(args)));
  wrap("setFillColor", (...args) => (state.fillColor = rgb(args)));
  wrap("setLineWidth", (w) => {
    if (typeof w === "number") state.lineWidth = w;
  });
  wrap("setLineDashPattern", (pattern) => (state.dash = Array.isArray(pattern) ? (pattern as number[]).slice() : []));
  wrap("text", (value, x, y, options) => {
    const o = (options ?? {}) as { align?: "left" | "right" | "center"; charSpace?: number; angle?: number; lineHeightFactor?: number };
    const lines = (Array.isArray(value) ? value : [value]).map(String);
    push({ kind: "text", state: snapshot(), lines, x: Number(x), y: Number(y), align: o.align, charSpace: o.charSpace ?? 0, angle: o.angle ?? 0, lineHeightFactor: o.lineHeightFactor ?? 1.15 });
  });
  wrap("rect", (x, y, w, h, style) => {
    const s = typeof style === "string" ? style.toUpperCase() : "S";
    push({ kind: "rect", state: snapshot(), x: Number(x), y: Number(y), w: Number(w), h: Number(h), fill: s.includes("F"), stroke: s === "S" || s.includes("D") });
  });
  wrap("line", (x1, y1, x2, y2) => push({ kind: "line", state: snapshot(), x1: Number(x1), y1: Number(y1), x2: Number(x2), y2: Number(y2) }));

  return {
    finish() {
      const total = doc.getNumberOfPages();
      return {
        width: doc.internal.pageSize.getWidth(),
        height: doc.internal.pageSize.getHeight(),
        pages: Array.from({ length: total }, (_, i) => pages[i] ?? []),
        overlayFrom: Array.from({ length: total }, (_, i) => overlayFrom[i]),
      };
    },
    image(photoId, x, y, w, h, rotation) {
      push({ kind: "image", photoId, x, y, w, h, rotation });
    },
    overlay() {
      const n = doc.getCurrentPageInfo().pageNumber - 1;
      overlayFrom[n] = (pages[n] ??= []).length;
    },
  };
}
