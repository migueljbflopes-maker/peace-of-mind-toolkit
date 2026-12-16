import type jsPDF from "jspdf";
import { PLEX_FACES } from "./fonts/plex";

/**
 * Print layout of the Red Folder (docs/PDF_DESIGN_SPEC.md): Swiss field
 * manual. White paper, two inks, hairlines, one signal red used only for
 * the top bar, section badges, the emergency number and real allergy or
 * medication alerts. Millimetres throughout; A4 or US Letter.
 */

/** Ring-binder margins: room for the punch on the left. */
export const MARGIN = { left: 20, right: 14, top: 13, bottom: 13 } as const;

export interface Frame {
  width: number;
  height: number;
  x: number;
  right: number;
  contentWidth: number;
  /** Where content may end, above the footer. */
  bottom: number;
}

export function frameOf(doc: jsPDF): Frame {
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  return {
    width,
    height,
    x: MARGIN.left,
    right: width - MARGIN.right,
    contentWidth: width - MARGIN.left - MARGIN.right,
    bottom: height - MARGIN.bottom - 8,
  };
}

type RGB = readonly [number, number, number];

export const COLOR = {
  ink: [24, 24, 27] as RGB, // #18181B
  ink2: [82, 82, 91] as RGB, // #52525B
  hair: [212, 212, 216] as RGB, // #D4D4D8
  band: [244, 244, 245] as RGB, // #F4F4F5
  red: [153, 27, 27] as RGB, // #991B1B, signal red: 8.3:1 on white (P2: text contrast at least 7:1)
  white: [255, 255, 255] as RGB,
};

export const STROKE = { strong: 0.45, hair: 0.22 } as const;

export type Face = "sans" | "sansSemi" | "sansBold" | "mono" | "monoBold";

const FACE: Record<Face, [family: string, style: string]> = {
  sans: ["FolderSans", "normal"],
  sansSemi: ["FolderSans", "semibold"],
  sansBold: ["FolderSans", "bold"],
  mono: ["FolderMono", "normal"],
  monoBold: ["FolderMono", "bold"],
};

/** Embeds the five font faces (Latin subsets) in this document. */
export function registerFonts(doc: jsPDF) {
  for (const face of PLEX_FACES) {
    doc.addFileToVFS(face.file, face.data);
    doc.addFont(face.file, face.family, face.style);
  }
}

export const fill = (doc: jsPDF, c: RGB) => doc.setFillColor(c[0], c[1], c[2]);
export const draw = (doc: jsPDF, c: RGB) => doc.setDrawColor(c[0], c[1], c[2]);

export function type(doc: jsPDF, face: Face, size: number, color: RGB = COLOR.ink) {
  doc.setFont(FACE[face][0], FACE[face][1]);
  doc.setFontSize(size);
  doc.setTextColor(color[0], color[1], color[2]);
}

/** Line height in mm for a size in pt. */
export const lh = (size: number) => size * 0.3528 * 1.32;

// Every string drawn, by page, so tests can read the text back (the
// embedded fonts write glyph ids, not plain strings, into the PDF).
export interface LoggedText {
  page: number;
  text: string;
  size: number;
  /** Where it was drawn (mm): the anchor x as given (see `align`) and the baseline. */
  x: number;
  y: number;
  align?: "left" | "right" | "center";
  /** The drawn width in mm, for tests that check text stays inside a frame. */
  width: number;
}
const LOG = new WeakMap<jsPDF, LoggedText[]>();

export function textLog(doc: jsPDF): LoggedText[] {
  return LOG.get(doc) ?? [];
}

export interface TextOptions {
  face?: Face;
  size?: number;
  color?: RGB;
  align?: "left" | "right" | "center";
  charSpace?: number;
  /** Degrees, counter-clockwise: 90 runs the text up the page (binder spine). */
  angle?: number;
}

export function text(doc: jsPDF, value: string | string[], x: number, y: number, o: TextOptions = {}) {
  type(doc, o.face ?? "sans", o.size ?? 9, o.color ?? COLOR.ink);
  doc.text(value, x, y, { align: o.align, charSpace: o.charSpace, lineHeightFactor: 1.32, angle: o.angle });
  const log = LOG.get(doc) ?? [];
  const page = doc.getCurrentPageInfo().pageNumber;
  const lines = Array.isArray(value) ? value : [value];
  lines.forEach((line, i) => {
    const width = o.angle ? 0 : doc.getTextWidth(line) + Math.max(0, line.length - 1) * (o.charSpace ?? 0);
    log.push({ page, text: line, size: o.size ?? 9, x, y: y + i * lh(o.size ?? 9), align: o.align, width });
  });
  LOG.set(doc, log);
}

export function wrap(doc: jsPDF, value: string, width: number, face: Face = "sans", size = 9): string[] {
  type(doc, face, size);
  return doc.splitTextToSize(value, width) as string[];
}

/** The smallest type on paper (P2): labels and footnotes. Instructions are 10 pt (INSTRUCTION_PT). */
export const MIN_PT = 8;
export const INSTRUCTION_PT = 10;

/** Spaced capitals: the label style. */
export function caps(doc: jsPDF, value: string, x: number, y: number, o: { color?: RGB; size?: number; align?: "left" | "right" } = {}) {
  text(doc, value.toUpperCase(), x, y, { face: "sansSemi", size: Math.max(o.size ?? 8, MIN_PT), color: o.color ?? COLOR.ink2, charSpace: 0.22, align: o.align });
}

export function rule(doc: jsPDF, x1: number, x2: number, y: number, kind: "strong" | "hair" = "hair") {
  draw(doc, kind === "strong" ? COLOR.ink : COLOR.hair);
  doc.setLineWidth(kind === "strong" ? STROKE.strong : STROKE.hair);
  doc.line(x1, y, x2, y);
}

const PEN_LOG = new WeakMap<jsPDF, { page: number; x: number; y: number; width: number }[]>();

/** Every line drawn to write on, by page, so tests can check the room left for handwriting. */
export function penLog(doc: jsPDF) {
  return PEN_LOG.get(doc) ?? [];
}

/** Room between two lines to write on (P2): at least 8 mm. */
export const PEN_GAP = 8;

/** A line to write on by hand. */
export function penLine(doc: jsPDF, x: number, y: number, width: number, o: { onCard?: boolean } = {}) {
  // Lines on the wallet card are not logged: an 85.6 × 54 mm card cannot keep 8 mm between lines.
  if (!o.onCard) {
    const lines = PEN_LOG.get(doc) ?? [];
    lines.push({ page: doc.getCurrentPageInfo().pageNumber, x, y, width });
    PEN_LOG.set(doc, lines);
  }
  draw(doc, COLOR.ink2);
  doc.setLineWidth(0.18);
  doc.setLineDashPattern([0.35, 0.9], 0);
  doc.line(x, y, x + width, y);
  doc.setLineDashPattern([], 0);
}

export function band(doc: jsPDF, x: number, y: number, w: number, h: number) {
  fill(doc, COLOR.band);
  doc.rect(x, y, w, h, "F");
}

// Frames, dividers and cut lines, by page, so tests can check the layout (feedback 2026-12-16).
export type Shape = { page: number; kind: "box" | "vline" | "cut"; x: number; y: number; w: number; h: number };
const SHAPE_LOG = new WeakMap<jsPDF, Shape[]>();

export function shapeLog(doc: jsPDF): Shape[] {
  return SHAPE_LOG.get(doc) ?? [];
}

function logShape(doc: jsPDF, shape: Omit<Shape, "page">) {
  const shapes = SHAPE_LOG.get(doc) ?? [];
  shapes.push({ page: doc.getCurrentPageInfo().pageNumber, ...shape });
  SHAPE_LOG.set(doc, shapes);
}

/** A vertical divider between two columns. */
export function vrule(doc: jsPDF, x: number, y1: number, y2: number, kind: "strong" | "hair" = "hair") {
  logShape(doc, { kind: "vline", x, y: y1, w: 0, h: y2 - y1 });
  draw(doc, kind === "strong" ? COLOR.ink : COLOR.hair);
  doc.setLineWidth(kind === "strong" ? STROKE.strong : STROKE.hair);
  doc.line(x, y1, x, y2);
}

export function frameBox(doc: jsPDF, x: number, y: number, w: number, h: number, kind: "strong" | "hair" = "hair") {
  logShape(doc, { kind: "box", x, y, w, h });
  draw(doc, kind === "strong" ? COLOR.ink : COLOR.hair);
  doc.setLineWidth(kind === "strong" ? STROKE.strong : STROKE.hair);
  doc.rect(x, y, w, h, "S");
}

/** A printable 3 mm tick box, sitting on the text baseline it belongs to. */
export function checkbox(doc: jsPDF, x: number, baseline: number, size = 3) {
  draw(doc, COLOR.ink);
  doc.setLineWidth(0.3);
  doc.rect(x, baseline - size + 0.55, size, size, "S");
}

/** A cut line; `heavy` is the thick frame of the door sign. */
export function dashedBox(doc: jsPDF, x: number, y: number, w: number, h: number, heavy = false) {
  logShape(doc, { kind: "cut", x, y, w, h });
  draw(doc, heavy ? COLOR.ink : COLOR.ink2);
  doc.setLineWidth(heavy ? 0.9 : 0.2);
  doc.setLineDashPattern(heavy ? [3.2, 2] : [1.6, 1.2], 0);
  doc.rect(x, y, w, h, "S");
  doc.setLineDashPattern([], 0);
}
