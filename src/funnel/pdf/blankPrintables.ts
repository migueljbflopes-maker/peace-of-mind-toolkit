import { jsPDF } from "jspdf";
import { COLOR, INSTRUCTION_PT, MIN_PT, PEN_GAP, caps, dashedBox, draw, fill, frameBox, frameOf, penLine, registerFonts, rule, text, wrap, type Frame } from "./layout";

/**
 * The free blank printables (SEO_MASTERPLAN decision D2): a fridge
 * emergency sheet and 3 ICE wallet cards, to fill in by hand. Built once
 * by `npm run printables` into public/printables/ and served as static
 * files: no email, no account, nothing about the reader is asked or sent.
 *
 * Same print grammar as the Red Folder v2 (docs/PDF_DESIGN_SPEC.md): white
 * paper, two inks, hairlines, signal red for the top bar only; no type
 * below 8 pt, instructions at 10 pt, 8 mm between lines to write on, crop
 * marks around each wallet card. English only: the A4 file serves the
 * Netherlands and the UK alike, and the Dutch labels of the v2 folder are
 * printed only in a Dutch household's own folder. A discreet
 * footer names am-i-ready.com, with a link and a QR code to /start.
 */

export type PaperFormat = "a4" | "letter";

/** A QR code as a square grid of modules (from the `qrcode` package's `create`). */
export interface QrMatrix {
  size: number;
  get(row: number, col: number): boolean;
}

export interface BlankOptions {
  format: PaperFormat;
  /** Where the link and the QR code go: /start with the campaign. */
  startUrl: string;
  qr: QrMatrix;
  compress?: boolean;
}

const FOOTER_H = 24;

function newDoc(o: BlankOptions, title: string): { doc: jsPDF; f: Frame } {
  const doc = new jsPDF({ unit: "mm", format: o.format, compress: o.compress ?? true });
  registerFonts(doc);
  doc.setProperties({ title, creator: "am-i-ready.com", subject: "Free blank printable from am-i-ready.com" });
  const f = frameOf(doc);
  // Content stops above the footer block, which holds the QR code.
  return { doc, f: { ...f, bottom: f.height - 13 - FOOTER_H } };
}

function drawQr(doc: jsPDF, qr: QrMatrix, x: number, y: number, size: number) {
  const cell = size / qr.size;
  fill(doc, COLOR.ink);
  for (let r = 0; r < qr.size; r++) {
    for (let c = 0; c < qr.size; c++) {
      // Slightly oversized cells so no hairline gaps show between modules.
      if (qr.get(r, c)) doc.rect(x + c * cell, y + r * cell, cell + 0.02, cell + 0.02, "F");
    }
  }
}

/** The quiet footer: what this is, the address, and a QR code to /start. */
function footer(doc: jsPDF, f: Frame, o: BlankOptions, line: string) {
  const qrSize = 16;
  const top = f.height - 13 - FOOTER_H + 4;
  rule(doc, f.x, f.right, top);
  const qx = f.right - qrSize;
  drawQr(doc, o.qr, qx, top + 3, qrSize);
  doc.link(qx, top + 3, qrSize, qrSize, { url: o.startUrl });
  text(doc, "am-i-ready.com", f.x, top + 7, { face: "monoBold", size: 8 });
  const lines = wrap(doc, line, f.contentWidth - qrSize - 10, "sans", MIN_PT);
  text(doc, lines, f.x, top + 11.4, { size: MIN_PT, color: COLOR.ink2 });
  const display = "am-i-ready.com/start";
  const dy = top + 11.4 + lines.length * 3.8 + 0.6;
  text(doc, display, f.x, dy, { face: "mono", size: MIN_PT, color: COLOR.ink2 });
  doc.link(f.x, dy - 2.8, doc.getTextWidth(display) + 1, 3.8, { url: o.startUrl });
}

function topBar(doc: jsPDF, f: Frame) {
  fill(doc, COLOR.red);
  doc.rect(0, 0, f.width, 2.5, "F");
}

function blockHead(doc: jsPDF, f: Frame, y: number, title: string, note = ""): number {
  rule(doc, f.x, f.right, y, "strong");
  text(doc, title.toUpperCase(), f.x, y + 5, { face: "sansBold", size: 9, charSpace: 0.3 });
  if (note) text(doc, note, f.right, y + 5, { size: MIN_PT, color: COLOR.ink2, align: "right" });
  return y + 9;
}

/** A label and a line to write on; returns the y of the next field. */
function field(doc: jsPDF, label: string, x: number, y: number, w: number, lines = 1): number {
  caps(doc, label, x, y);
  for (let i = 0; i < lines; i++) penLine(doc, x, y + 7 + i * PEN_GAP, w);
  return y + 7 + (lines - 1) * PEN_GAP + 5.6;
}

// ---- fridge sheet ---------------------------------------------------------

export function buildBlankFridgeSheet(o: BlankOptions): jsPDF {
  const { doc, f } = newDoc(o, "Blank fridge emergency sheet");
  const w = f.contentWidth;
  topBar(doc, f);

  // Banner.
  const bannerH = 17;
  frameBox(doc, f.x, 9, w, bannerH, "strong");
  fill(doc, COLOR.red);
  doc.rect(f.x, 9, 3, bannerH, "F");
  text(doc, "EMERGENCY SHEET · STICK IT ON THE FRIDGE", f.x + 7, 16.2, { face: "sansBold", size: 12.5, charSpace: 0.2 });
  text(doc, `For paramedics, babysitters, ${o.format === "letter" ? "neighbors" : "neighbours"} or family stepping in. Fill it in by hand, in pen.`, f.x + 7, 22, { size: MIN_PT + 0.4, color: COLOR.ink2 });

  // Address and emergency number.
  const boxW = 62;
  const leftW = w - boxW - 8;
  caps(doc, "Home address, with postcode or ZIP code", f.x, 34);
  penLine(doc, f.x, 42, leftW);
  penLine(doc, f.x, 42 + PEN_GAP, leftW);
  caps(doc, "How to find the door (floor, flat, landmark)", f.x, 56);
  penLine(doc, f.x, 63, leftW);
  const bx = f.right - boxW;
  frameBox(doc, bx, 30, boxW, 36, "strong");
  caps(doc, "Emergency number", bx + 4, 35.4);
  penLine(doc, bx + 4, 45, boxW - 8);
  text(doc, wrap(doc, "112 in the EU, 999 or 112 in the UK, 911 in the US. Address first, then what happened.", boxW - 8, "sans", MIN_PT), bx + 4, 50.4, { size: MIN_PT, color: COLOR.ink2 });

  // Medical snapshot.
  let y = blockHead(doc, f, 72, "Household medical snapshot", "One row per person. Leave blood type blank rather than guess.");
  const cols = [0, w * 0.25, w * 0.38, w * 0.47, w * 0.735];
  ["Name", "Born", "Blood", "Allergies", "Medication & dose"].forEach((h, i) => caps(doc, h, f.x + cols[i], y));
  y += 2.4;
  rule(doc, f.x, f.right, y);
  for (let row = 0; row < 5; row++) {
    const base = y + 7.4;
    cols.forEach((cx, i) => penLine(doc, f.x + cx, base, (i === 4 ? w : cols[i + 1]) - cx - 3));
    y += 9;
    rule(doc, f.x, f.right, y);
  }

  // Call first, and the house.
  const gap = 10;
  const half = (w - gap) / 2;
  y = blockHead(doc, f, y + 6, "Call first");
  const top = y;
  let ly = field(doc, "Out-of-area contact: name and phone", f.x, top, half);
  ly = field(doc, "Nearby: name and phone", f.x, ly, half, 2);
  ly = field(doc, "Family doctor or GP: name and phone", f.x, ly, half);
  let ry = field(doc, "Nearest hospital or urgent care", f.x + half + gap, top, half);
  ry = field(doc, "Spare key with", f.x + half + gap, ry, half);
  ry = field(doc, "Who picks up the children", f.x + half + gap, ry, half);
  y = Math.max(ly, ry);

  y = blockHead(doc, f, y + 2, "House and pets");
  const htop = y;
  ly = field(doc, "Water shut-off", f.x, htop, half);
  ly = field(doc, "Gas shut-off (only if you smell gas)", f.x, ly, half);
  ry = field(doc, "Fuse box or breaker panel", f.x + half + gap, htop, half);
  ry = field(doc, "Pets: names, food, vet's phone", f.x + half + gap, ry, half);
  y = Math.max(ly, ry);

  // Notes to the bottom of the content area, when at least one line fits (US Letter is shorter).
  if (y + 2 + 9 + 7 <= f.bottom - 2) {
    y = blockHead(doc, f, y + 2, "For whoever is stepping in", "Routines, bedtimes, medication times");
    for (let ny = y + 7; ny <= f.bottom - 2; ny += PEN_GAP) penLine(doc, f.x, ny, w);
  }

  footer(doc, f, o, "Free blank sheet, filled in on ______________. Check it once a year and whenever a dose or a number changes. To fill it in on screen for the whole household and print a folder sized to it, start at:");
  return doc;
}

// ---- ICE wallet cards -----------------------------------------------------

const CARD_W = 54;
const CARD_H = 85.6;

/** Every wallet card drawn, with its crop marks, so tests can measure them. */
const CARD_LOG = new WeakMap<jsPDF, { x: number; y: number; w: number; h: number; marks: number }[]>();

export function blankCardRects(doc: jsPDF) {
  return CARD_LOG.get(doc) ?? [];
}

/** Crop marks at the four corners, 1 mm off the card, 3 mm long (as on the v2 folder's cards). */
function cropMarks(doc: jsPDF, x: number, y: number, w: number, h: number): number {
  const off = 1;
  const len = 3;
  draw(doc, COLOR.ink);
  doc.setLineWidth(0.2);
  let n = 0;
  for (const [cx, sx] of [[x, -1], [x + w, 1]] as const) {
    for (const [cy, sy] of [[y, -1], [y + h, 1]] as const) {
      doc.line(cx + sx * off, cy, cx + sx * (off + len), cy);
      doc.line(cx, cy + sy * off, cx, cy + sy * (off + len));
      n += 2;
    }
  }
  return n;
}

/** A bank-card size ICE card, upright, blank: 54 × 85.6 mm. */
function blankIceCard(doc: jsPDF, x: number, y: number) {
  const ix = x + 4;
  const iw = CARD_W - 8;
  const marks = cropMarks(doc, x, y, CARD_W, CARD_H);
  const log = CARD_LOG.get(doc) ?? [];
  log.push({ x, y, w: CARD_W, h: CARD_H, marks });
  CARD_LOG.set(doc, log);
  dashedBox(doc, x, y, CARD_W, CARD_H);
  fill(doc, COLOR.red);
  doc.rect(x, y, CARD_W, 1.4, "F");
  caps(doc, "ICE · Emergency card", ix, y + 6.6, { color: COLOR.ink });
  rule(doc, ix, ix + iw, y + 9);
  // 8 pt labels (P2); a wallet card cannot keep 8 mm between lines, as in the folder.
  const rows: [string, number][] = [
    ["Name", 1],
    ["Born · Blood type", 1],
    ["Contact 1 · relation", 1],
    ["Contact 1 phone", 1],
    ["Contact 2 · relation", 1],
    ["Contact 2 phone", 1],
    ["Allergies", 1],
    ["Medication & dose", 2],
    ["Doctor · phone", 1],
  ];
  let fy = y + 13.4;
  for (const [label, lines] of rows) {
    caps(doc, label, ix, fy);
    for (let i = 0; i < lines; i++) penLine(doc, ix, fy + 4 + i * 4.4, iw, { onCard: true });
    fy += 4 + (lines - 1) * 4.4 + 3;
  }
}

export function buildBlankIceCards(o: BlankOptions): jsPDF {
  const { doc, f } = newDoc(o, "3 blank ICE wallet cards");
  topBar(doc, f);
  const w = f.contentWidth;

  rule(doc, f.x, f.right, 13, "strong");
  text(doc, "3 BLANK ICE WALLET CARDS", f.x, 20, { face: "sansBold", size: 12.5, charSpace: 0.2 });
  text(doc, "Cut along the crop marks. One card per person: wallet, school bag, coat.", f.x, 26.4, { size: INSTRUCTION_PT, color: COLOR.ink2 });

  // 10 mm between cards keeps their crop marks apart; the row is centred on the sheet.
  const gap = 10;
  const left = (f.width - 3 * CARD_W - 2 * gap) / 2;
  const top = 35;
  for (let k = 0; k < 3; k++) blankIceCard(doc, left + k * (CARD_W + gap), top);

  let y = blockHead(doc, f, top + CARD_H + 10, "How to fill it in");
  const tips = [
    "Write in pen, not pencil. Pencil fades in a wallet.",
    "Two contacts who don't live together, so one can still answer if the other is with you.",
    "Phone numbers with the country code: +31, +44 or +1. A hospital abroad can't dial them otherwise.",
    "A name and a relation, not \"Mum\": the nurse doesn't know who Mum is.",
    "Medication with the dose and how often. Leave blood type blank rather than guess.",
    "Fold it or cover both sides with clear tape. Write a new card every year, or when a number or dose changes.",
    "Tell the two contacts they are on the card, and that a hospital may call them.",
  ];
  for (const tip of tips) {
    const lines = wrap(doc, tip, w - 8, "sans", INSTRUCTION_PT);
    text(doc, "—", f.x, y + 1, { face: "mono", size: INSTRUCTION_PT, color: COLOR.ink2 });
    text(doc, lines, f.x + 8, y + 1, { size: INSTRUCTION_PT });
    y += lines.length * 4.7 + 2.6;
    if (y > f.bottom) break;
  }

  footer(doc, f, o, "Free blank cards. A phone's lock-screen medical ID helps too, but paper still works when the phone is flat or broken. To fill in a card for each person on screen and print a folder sized to your household, start at:");
  return doc;
}
