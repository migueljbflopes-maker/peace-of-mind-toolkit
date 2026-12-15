import type jsPDF from "jspdf";

/**
 * Print layout for the Red Folder PDF: A4, millimetres, Helvetica only (it
 * ships inside every PDF reader, so the file stays small and prints the
 * same everywhere). One sober red, used for structure, never for body text.
 */
export const PAGE = { width: 210, height: 297, margin: 18 } as const;
export const CONTENT_WIDTH = PAGE.width - 2 * PAGE.margin;
export const TOP = 34; // below the running header
export const BOTTOM = PAGE.height - 20; // above the footer

export const COLOR = {
  red: [168, 32, 26] as const, // dossier red
  redTint: [251, 238, 236] as const,
  ink: [28, 30, 33] as const,
  muted: [96, 100, 106] as const,
  rule: [210, 212, 215] as const,
  paper: [255, 255, 255] as const,
};

type RGB = readonly [number, number, number];
export const fill = (doc: jsPDF, c: RGB) => doc.setFillColor(c[0], c[1], c[2]);
export const stroke = (doc: jsPDF, c: RGB) => doc.setDrawColor(c[0], c[1], c[2]);
export const ink = (doc: jsPDF, c: RGB) => doc.setTextColor(c[0], c[1], c[2]);

export function font(doc: jsPDF, size: number, weight: "normal" | "bold" = "normal", color: RGB = COLOR.ink) {
  doc.setFont("helvetica", weight);
  doc.setFontSize(size);
  ink(doc, color);
}

/** Line height in mm for a font size in pt. */
export const lineHeight = (size: number) => size * 0.3528 * 1.35;

/** A small-caps style label: spaced capitals. */
export function label(doc: jsPDF, text: string, x: number, y: number, color: RGB = COLOR.muted, size = 7) {
  font(doc, size, "bold", color);
  doc.text(text.toUpperCase(), x, y, { charSpace: 0.35 });
}

/** Wrapped text; returns the y below it. */
export function paragraph(doc: jsPDF, text: string, x: number, y: number, width: number, size = 10, color: RGB = COLOR.ink, weight: "normal" | "bold" = "normal") {
  font(doc, size, weight, color);
  const lines = doc.splitTextToSize(text, width) as string[];
  doc.text(lines, x, y);
  return y + lines.length * lineHeight(size);
}

export function wrappedHeight(doc: jsPDF, text: string, width: number, size: number) {
  doc.setFontSize(size);
  return (doc.splitTextToSize(text, width) as string[]).length * lineHeight(size);
}

/** A labelled value. An empty value prints writing lines to fill in by hand. */
export function field(doc: jsPDF, caption: string, value: string, x: number, y: number, width: number, blankLines = 1) {
  label(doc, caption, x, y);
  const top = y + 4.6;
  if (value.trim()) return paragraph(doc, value.trim(), x, top, width, 10.5) + 2.2;
  stroke(doc, COLOR.rule);
  doc.setLineWidth(0.25);
  for (let i = 0; i < blankLines; i++) doc.line(x, top + 1.5 + i * 7, x + width, top + 1.5 + i * 7);
  return top + 1.5 + (blankLines - 1) * 7 + 5;
}

export function fieldHeight(doc: jsPDF, value: string, width: number, blankLines = 1) {
  if (value.trim()) return 4.6 + wrappedHeight(doc, value.trim(), width, 10.5) + 2.2;
  return 4.6 + 1.5 + (blankLines - 1) * 7 + 5;
}

/** A thin bordered box. */
export function box(doc: jsPDF, x: number, y: number, w: number, h: number, tinted = false) {
  doc.setLineWidth(0.3);
  stroke(doc, tinted ? COLOR.red : COLOR.rule);
  if (tinted) {
    fill(doc, COLOR.redTint);
    doc.roundedRect(x, y, w, h, 1.5, 1.5, "FD");
  } else {
    doc.roundedRect(x, y, w, h, 1.5, 1.5, "S");
  }
}

/** A real, empty tick box. */
export function checkbox(doc: jsPDF, x: number, y: number, size = 4) {
  doc.setLineWidth(0.35);
  stroke(doc, COLOR.ink);
  doc.rect(x, y, size, size, "S");
}
