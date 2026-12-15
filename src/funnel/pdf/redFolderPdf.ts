import { jsPDF } from "jspdf";
import type { Folder, Person } from "../folder";
import type { HouseholdCheck } from "../householdCheck";
import { DAYS, MEALS_PER_PERSON_PER_DAY, householdSize, supplyList, waterTotal } from "../supplyList";
import { MARKETS } from "../markets/registry";
import type { Market } from "../markets/types";
import {
  COLOR,
  band,
  caps,
  checkbox,
  dashedBox,
  draw,
  fill,
  frameBox,
  frameOf,
  lh,
  penLine,
  registerFonts,
  rule,
  text,
  textLog,
  wrap,
  type Frame,
} from "./layout";
import {
  CONTACT_PRESETS,
  DOCUMENT_GROUPS,
  FIRST_FIVE_MINUTES,
  PERISHABLE,
  PHONE_SOS,
  PRACTICAL_EXTRAS,
  SECTIONS,
  SECTION_TITLES,
  SUPPLY_GROUPS,
  SUPPLY_GROUP_OF,
  composition,
  emergencyNumber,
  householdName,
  isAlert,
  isoDate,
  nextReview,
  shelterRules,
} from "./content";

/**
 * The Red Folder PDF (docs/PDF_DESIGN_SPEC.md), built entirely in the
 * browser from the household check and the builder: nothing is sent
 * anywhere. Six pages, one section each; A4 in NL and the UK, Letter in
 * the US. Content that does not fit continues on an extra page.
 *
 * Load it through src/funnel/pdf/lazy.ts so jsPDF and the fonts
 * stay out of the first page load.
 */

export interface RedFolderInput {
  folder: Folder;
  check: HouseholdCheck;
  updatedAt: Date;
  /** Units, sources, numbers and paper size. Default: the Netherlands. */
  market?: Market;
}

export { SECTION_TITLES, textLog };

interface Ctx {
  doc: jsPDF;
  f: Frame;
  input: RedFolderInput;
  market: Market;
  household: string;
  emergency: string;
  /** Section shown in the running header (0-based). */
  section: number;
  y: number;
}

const X = (c: Ctx) => c.f.x;
const W = (c: Ctx) => c.f.contentWidth;

// ---- page furniture ---------------------------------------------------------

function topBar(c: Ctx, height: number) {
  fill(c.doc, COLOR.red);
  c.doc.rect(0, 0, c.f.width, height, "F");
}

function runningHeader(c: Ctx, continued: boolean) {
  topBar(c, 1);
  const s = SECTIONS[c.section];
  text(c.doc, `THE RED FOLDER · ${c.household.toUpperCase()}`, X(c), 15.5, { face: "mono", size: 7.5, color: COLOR.ink2 });
  text(c.doc, `${pad(c.section + 1)} / 06 · ${s.short.toUpperCase()}${continued ? " (CONTINUED)" : ""}`, c.f.right, 15.5, {
    face: "mono",
    size: 7.5,
    color: COLOR.ink2,
    align: "right",
  });
  rule(c.doc, X(c), c.f.right, 18);
}

/** "01" in a red badge, then the title on the same line. Returns the y below. */
function sectionHead(c: Ctx, y: number): number {
  const { doc } = c;
  rule(doc, X(c), c.f.right, y, "strong");
  const base = y + 6.6;
  fill(doc, COLOR.red);
  doc.rect(X(c), base - 4.1, 8, 5.4, "F");
  text(doc, pad(c.section + 1), X(c) + 4, base, { face: "monoBold", size: 8.5, color: COLOR.white, align: "center" });
  text(doc, SECTIONS[c.section].title.toUpperCase(), X(c) + 11, base, { face: "sansBold", size: 11, charSpace: 0.35 });
  return base + 6;
}

function newSection(c: Ctx, index: number) {
  c.doc.addPage();
  c.section = index;
  runningHeader(c, false);
  c.y = sectionHead(c, 22);
}

/** Makes room for `height` mm, continuing on a new page if needed. */
function ensure(c: Ctx, height: number) {
  if (c.y + height <= c.f.bottom) return;
  c.doc.addPage();
  runningHeader(c, true);
  c.y = 25;
}

function footers(c: Ctx) {
  const { doc, f } = c;
  const total = doc.getNumberOfPages();
  for (let page = 1; page <= total; page++) {
    doc.setPage(page);
    const y = f.height - MARGIN_BOTTOM;
    rule(doc, X(c), f.right, y - 3.6);
    text(doc, `Keep printed with your 72-hour kit · Generated offline ${isoDate(c.input.updatedAt)}`, X(c), y, { size: 6.8, color: COLOR.ink2 });
    text(doc, `Next review: ${isoDate(nextReview(c.input.updatedAt))} · Emergency: ${c.emergency}`, f.right, y, {
      size: 6.8,
      color: COLOR.ink2,
      align: "right",
    });
  }
}

const MARGIN_BOTTOM = 13;

function vline(doc: jsPDF, x: number, y1: number, y2: number) {
  draw(doc, COLOR.hair);
  doc.setLineWidth(0.22);
  doc.line(x, y1, x, y2);
}
const pad = (n: number) => String(n).padStart(2, "0");

// ---- small blocks -------------------------------------------------------------

/** Label over a value; an empty value gives `lines` writing lines. Returns the y below. */
function labelled(c: Ctx, label: string, value: string, x: number, y: number, width: number, o: { lines?: number; size?: number; face?: "sans" | "sansSemi" | "mono"; maxLines?: number } = {}) {
  caps(c.doc, label, x, y);
  const size = o.size ?? 9;
  if (value.trim()) {
    let lines = wrap(c.doc, value.trim(), width, o.face ?? "sans", size);
    if (o.maxLines && lines.length > o.maxLines) lines = [...lines.slice(0, o.maxLines - 1), `${lines[o.maxLines - 1].replace(/\s*\S*$/, "")}…`];
    text(c.doc, lines, x, y + 4.4, { face: o.face ?? "sans", size });
    return y + 4.4 + (lines.length - 1) * lh(size) + 5;
  }
  const n = o.lines ?? 1;
  for (let i = 0; i < n; i++) penLine(c.doc, x, y + 5.4 + i * 6.2, width);
  return y + 5.4 + (n - 1) * 6.2 + 5;
}

function labelledHeight(c: Ctx, value: string, width: number, o: { lines?: number; size?: number; face?: "sans" | "sansSemi" | "mono"; maxLines?: number } = {}) {
  const size = o.size ?? 9;
  if (value.trim()) {
    const n = Math.min(wrap(c.doc, value.trim(), width, o.face ?? "sans", size).length, o.maxLines ?? 99);
    return 4.4 + (n - 1) * lh(size) + 5;
  }
  return 5.4 + ((o.lines ?? 1) - 1) * 6.2 + 5;
}

// ---- page 1: household & medical ---------------------------------------------

const ALERT_INDENT = 3;

/** An allergy or medication entry: red bar for a real alert, grey for "None", a line when empty. */
function medicalRow(c: Ctx, label: string, value: string, x: number, y: number, width: number): number {
  const { doc } = c;
  caps(doc, label, x, y);
  const v = value.trim();
  if (!v) {
    penLine(doc, x, y + 5.4, width);
    return y + 10;
  }
  if (!isAlert(v)) {
    text(doc, v, x, y + 4.4, { size: 8.8, color: COLOR.quiet });
    return y + 9.2;
  }
  const lines = wrap(doc, v, width - ALERT_INDENT, "sansSemi", 8.8);
  const h = (lines.length - 1) * lh(8.8);
  fill(doc, COLOR.red);
  doc.rect(x, y + 1.3, 1, h + 3.9, "F");
  text(doc, lines, x + ALERT_INDENT, y + 4.4, { face: "sansSemi", size: 8.8 });
  return y + 4.4 + h + 4.8;
}

function medicalRowHeight(c: Ctx, value: string, width: number) {
  const v = value.trim();
  if (!v) return 10;
  if (!isAlert(v)) return 9.2;
  return 4.4 + (wrap(c.doc, v, width - ALERT_INDENT, "sansSemi", 8.8).length - 1) * lh(8.8) + 4.8;
}

const personHeight = (c: Ctx, p: Person, w: number) => 15.4 + medicalRowHeight(c, p.allergies, w) + medicalRowHeight(c, p.medication, w) + 9;

function personCard(c: Ctx, p: Person, index: number, x: number, y: number, w: number) {
  const { doc } = c;
  rule(doc, x, x + w, y, "strong");
  const name = wrap(doc, p.name.trim() || `Person ${index + 1}`, w - 26, "sansBold", 11)[0];
  text(doc, name, x, y + 6, { face: "sansBold", size: 12 });
  const blood = p.bloodType || "____";
  text(doc, `BLOOD ${blood}`, x + w - 1.5, y + 5.4, { face: "monoBold", size: 7, align: "right", color: p.bloodType ? COLOR.ink : COLOR.ink2 });
  const bw = doc.getTextWidth(`BLOOD ${blood}`) + 3;
  frameBox(doc, x + w - bw, y + 2.3, bw, 4.4, "strong");
  text(doc, `DOB ${p.dateOfBirth || "____-__-__"}`, x, y + 10.6, { face: "mono", size: 7.6, color: COLOR.ink2 });
  let ry = y + 16.4;
  ry = medicalRow(c, "Allergies", p.allergies, x, ry, w);
  ry = medicalRow(c, "Medication & dose", p.medication, x, ry, w);
  caps(doc, "Conditions & notes (by hand)", x, ry);
  penLine(doc, x, ry + 5.4, w);
}

function pageOne(c: Ctx) {
  const { doc, input, f } = c;
  const { folder, check } = input;
  c.section = 0;
  topBar(c, 2.5);

  // Identity band.
  const cardW = 60;
  const leftW = W(c) - cardW - 8;
  text(doc, "THE RED FOLDER", X(c), 20, { face: "sansBold", size: 19, charSpace: 0.4 });
  text(doc, `72-Hour Household Emergency Plan · ${c.household}`, X(c), 26, { size: 9, color: COLOR.ink2 });
  let y = 32.5;
  if (folder.homeAddress.trim()) {
    caps(doc, "Home address", X(c), y);
    const lines = wrap(doc, folder.homeAddress.trim().replace(/\s*\n\s*/g, ", "), leftW, "sansSemi", 11).slice(0, 2);
    text(doc, lines, X(c), y + 5, { face: "sansSemi", size: 11 });
    y += 5 + (lines.length - 1) * lh(11);
  } else {
    caps(doc, "Home address (write by hand)", X(c), y);
    penLine(doc, X(c), y + 6.5, leftW);
    y += 6.5;
  }

  const cx = f.right - cardW;
  frameBox(doc, cx, 13, cardW, 29, "strong");
  caps(doc, "Emergency", cx + 4, 18.5);
  text(doc, c.emergency, cx + 4, 26.2, { face: "monoBold", size: 14, color: COLOR.red });
  rule(doc, cx + 4, cx + cardW - 4, 29.4);
  caps(doc, "Household", cx + 4, 33.6);
  // Shrinks to fit beside its label: "2 Adults · 3 Kids · Dog · Cat · Pets".
  const comp = composition(check);
  let compSize = 6.8;
  doc.setFont("FolderMono", "normal");
  while (compSize > 5 && (doc.setFontSize(compSize), doc.getTextWidth(comp)) > cardW - 8 - 15) compSize -= 0.2;
  text(doc, comp, cx + cardW - 4, 33.6, { face: "mono", size: compSize, align: "right" });
  caps(doc, "Updated", cx + 4, 38.4);
  text(doc, isoDate(input.updatedAt), cx + cardW - 4, 38.4, { face: "mono", size: 6.6, align: "right" });

  c.y = sectionHead(c, Math.max(y + 6, 47));

  // Coordination band.
  const bandH = 17;
  band(doc, X(c), c.y, W(c), bandH);
  const half = W(c) / 2;
  const away = folder.outOfAreaContact;
  caps(doc, "Out-of-area contact", X(c) + 4, c.y + 5.2);
  if (away.name.trim() || away.phone.trim()) {
    text(doc, wrap(doc, away.name.trim() || "—", half - 8, "sansSemi", 9.5)[0], X(c) + 4, c.y + 10.2, { face: "sansSemi", size: 9.5 });
    text(doc, away.phone.trim(), X(c) + 4, c.y + 14.4, { face: "monoBold", size: 9 });
  } else {
    penLine(doc, X(c) + 4, c.y + 10.5, half - 10);
    penLine(doc, X(c) + 4, c.y + 14.8, half - 10);
  }
  vline(doc, X(c) + half, c.y + 3, c.y + bandH - 3);
  caps(doc, "Primary meeting point", X(c) + half + 4, c.y + 5.2);
  const meet = folder.plans.stay.meetingPoint.trim() || folder.plans.leave.meetingPoint.trim();
  if (meet) text(doc, wrap(doc, meet, half - 8, "sansSemi", 9.5).slice(0, 2), X(c) + half + 4, c.y + 10.2, { face: "sansSemi", size: 9.5 });
  else penLine(doc, X(c) + half + 4, c.y + 10.5, half - 10);
  c.y += bandH + 6;

  // People, two per row.
  const gap = 8;
  const colW = (W(c) - gap) / 2;
  const people = folder.people;
  const pets = check.pets.filter((p) => p !== "none");
  const petsH = pets.length ? 30 : 0;
  const footH = 19;
  const rowHeights: number[] = [];
  for (let i = 0; i < people.length; i += 2) rowHeights.push(Math.max(...people.slice(i, i + 2).map((p) => personHeight(c, p, colW))));
  // Spread spare room on the page between the rows, up to 9 mm a gap.
  const free = f.bottom - footH - 2 - petsH - c.y - rowHeights.reduce((s, h) => s + h + 4, 0);
  const extra = Math.max(0, Math.min(8, free / (rowHeights.length + 1)));
  for (let i = 0; i < people.length; i += 2) {
    const pair = people.slice(i, i + 2);
    const h = rowHeights[i / 2];
    ensure(c, h);
    pair.forEach((p, j) => personCard(c, p, i + j, X(c) + j * (colW + gap), c.y, colW));
    c.y += h + 4 + extra;
  }

  // Animals.
  if (pets.length) {
    const h = petsH;
    ensure(c, h);
    rule(doc, X(c), f.right, c.y, "strong");
    caps(doc, "Animals", X(c), c.y + 4.8, { color: COLOR.ink });
    const species = pets.map((p) => (p === "other" ? "Other" : p[0].toUpperCase() + p.slice(1))).join(", ");
    const y0 = c.y + 10;
    const qW = (W(c) - 3 * 6) / 4;
    const col = (k: number) => X(c) + k * (qW + 6);
    labelled(c, "Name & species", `${species}: `, col(0), y0, qW);
    penLine(doc, col(0) + 14, y0 + 4.6, qW - 14);
    labelled(c, "Vet (name & phone)", "", col(1), y0, qW, { lines: 2 });
    labelled(c, "Food & medication", "", col(2), y0, qW, { lines: 2 });
    labelled(c, "Microchip #", "", col(3), y0, qW, { lines: 2 });
    c.y += h;
  }

  // Pen-only lines at the foot of the page.
  notesFill(c, f.bottom - footH - 6, "For responders: devices, mobility, languages (write by hand)");
  ensure(c, footH);
  c.y = Math.max(c.y + 2, f.bottom - footH);
  rule(doc, X(c), f.right, c.y, "strong");
  caps(doc, "Health insurer & policy # (write by hand)", X(c), c.y + 7.4);
  penLine(doc, X(c) + 74, c.y + 7.6, W(c) - 74);
  caps(doc, "Nearest hospital with an emergency department", X(c), c.y + 14.6);
  penLine(doc, X(c) + 74, c.y + 14.8, W(c) - 74);
  c.y += footH;
}

// ---- page 2: contacts & wallet cards ------------------------------------------

function officialNumbers(c: Ctx) {
  const { doc, market } = c;
  const cols = 3;
  const rows = Math.ceil(market.officialNumbers.length / cols);
  const h = 9 + rows * 11;
  band(doc, X(c), c.y, W(c), h);
  caps(doc, `Official numbers · ${market.shortName}`, X(c) + 4, c.y + 5.4, { color: COLOR.ink });
  const cw = (W(c) - 8) / cols;
  market.officialNumbers.forEach((n, i) => {
    const x = X(c) + 4 + (i % cols) * cw;
    const y = c.y + 12 + Math.floor(i / cols) * 11;
    caps(doc, n.label, x, y);
    if (n.number) {
      text(doc, n.number, x, y + 5.2, { face: "monoBold", size: i === 0 ? 12 : 10.5, color: i === 0 ? COLOR.red : COLOR.ink });
    } else {
      penLine(doc, x, y + 5.6, cw - (n.unit ? 18 : 8));
      if (n.unit) text(doc, n.unit, x + cw - 16, y + 5.2, { face: "mono", size: 8, color: COLOR.ink2 });
    }
  });
  c.y += h + 6;
}

function outOfAreaBox(c: Ctx) {
  const { doc } = c;
  const away = c.input.folder.outOfAreaContact;
  const h = 23;
  fill(doc, COLOR.red);
  doc.rect(X(c), c.y, 1.5, h, "F");
  frameBox(doc, X(c), c.y, W(c), h);
  const x = X(c) + 6;
  const leftW = W(c) * 0.58;
  caps(doc, "Out-of-area contact · contact them first", x, c.y + 5.6, { color: COLOR.ink });
  if (away.name.trim() || away.phone.trim()) {
    text(doc, wrap(doc, away.name.trim() || "—", leftW - 6, "sansBold", 11)[0], x, c.y + 11.4, { face: "sansBold", size: 11 });
    if (away.relation.trim()) text(doc, wrap(doc, away.relation.trim(), leftW - 6, "sans", 8.5)[0], x, c.y + 15.4, { size: 8.5, color: COLOR.ink2 });
    text(doc, away.phone.trim() || "", x, c.y + 20.2, { face: "monoBold", size: 12 });
  } else {
    for (const [i, label] of ["Name", "Relation", "Phone"].entries()) {
      caps(doc, label, x, c.y + 11 + i * 4.6);
      penLine(doc, x + 16, c.y + 11.2 + i * 4.6, leftW - 22);
    }
  }
  const rx = X(c) + leftW + 6;
  vline(doc, rx - 4, c.y + 4, c.y + h - 4);
  text(doc, "Text first, don't call.", rx, c.y + 9.6, { face: "sansSemi", size: 9 });
  text(doc, wrap(doc, "SMS gets through when voice lines jam. Tell them where you are and where you are going.", c.f.right - rx - 4, "sans", 8.2), rx, c.y + 14, {
    size: 8.2,
    color: COLOR.ink2,
  });
  c.y += h + 7;
}

function contactsTable(c: Ctx, reserveBelow: number) {
  const { doc, input } = c;
  const w = W(c);
  const cols = [0, w * 0.37, w * 0.7];
  const row = 8.2;
  caps(doc, "Local contacts & services", X(c), c.y, { color: COLOR.ink });
  c.y += 3;
  rule(doc, X(c), c.f.right, c.y, "strong");
  c.y += 4.6;
  ["Name", "Role / relation", "Phone"].forEach((h, i) => caps(doc, h, X(c) + cols[i], c.y));
  c.y += 2.4;
  rule(doc, X(c), c.f.right, c.y);

  const filled = input.folder.localContacts.filter((k) => k.name.trim() || k.phone.trim() || k.relation.trim());
  const known = filled.map((k) => `${k.name} ${k.relation}`).join(" | ");
  const presets = CONTACT_PRESETS.filter((p) => !p.match.test(known) && (!("children" in p) || (input.check.children ?? 0) > 0));
  const rows: { cells: string[]; preset: boolean }[] = [
    ...filled.map((k) => ({ cells: [k.name.trim(), k.relation.trim(), k.phone.trim()], preset: false })),
    ...presets.map((p) => ({ cells: ["", p.role, ""], preset: true })),
  ];
  for (const r of rows) {
    if (c.y + row > c.f.bottom - reserveBelow) {
      ensure(c, c.f.bottom);
    }
    const base = c.y + row - 2.3;
    r.cells.forEach((cell, i) => {
      if (!cell) return;
      const width = (i === 2 ? w : cols[i + 1]) - cols[i] - 3;
      const face = i === 2 ? "mono" : r.preset ? "sans" : i === 0 ? "sansSemi" : "sans";
      const line = wrap(doc, cell, width, face, 8.6)[0];
      text(doc, line, X(c) + cols[i], base, { face, size: 8.6, color: r.preset ? COLOR.ink2 : COLOR.ink });
    });
    c.y += row;
    rule(doc, X(c), c.f.right, c.y);
  }
  // Spare rows to write in, down to the cards.
  for (let k = 0; k < 4 && c.y + row + 6 <= c.f.bottom - reserveBelow; k++) {
    c.y += row;
    rule(doc, X(c), c.f.right, c.y);
  }
  c.y += 6;
}

function walletCards(c: Ctx) {
  const { doc, input } = c;
  const cw = 85;
  const ch = 54;
  const gap = 6;
  const top = c.f.bottom - ch;
  const x0 = X(c) + (W(c) - (2 * cw + gap)) / 2;
  caps(doc, "Cut out · wallet and school-bag cards", x0, top - 3.2, { color: COLOR.ink });
  text(doc, "Cut along the dashed line", x0 + 2 * cw + gap, top - 3.2, { size: 6.6, color: COLOR.ink2, align: "right" });

  const away = input.folder.outOfAreaContact;
  const meet = input.folder.plans.stay.meetingPoint.trim() || input.folder.plans.leave.meetingPoint.trim();
  const alerts = input.folder.people
    .map((p) => {
      const first = p.name.trim().split(/\s+/)[0];
      const items = [p.allergies, p.medication].filter((v) => isAlert(v)).map((v) => v.trim().split(/[(,;]/)[0].trim());
      return first && items.length ? `${first}: ${items.join(", ")}` : "";
    })
    .filter(Boolean)
    .join(" · ");

  for (let k = 0; k < 2; k++) {
    const x = x0 + k * (cw + gap);
    dashedBox(doc, x, top, cw, ch);
    const ix = x + 4;
    const iw = cw - 8;
    fill(doc, COLOR.red);
    doc.rect(x, top, cw, 1.2, "F");
    caps(doc, "Emergency card", ix, top + 6, { color: COLOR.ink, size: 6.6 });
    text(doc, wrap(doc, c.household, iw - 26, "sans", 6.6)[0], x + cw - 4, top + 6, { size: 6.6, color: COLOR.ink2, align: "right" });
    rule(doc, ix, ix + iw, top + 8);
    caps(doc, "Call first (out of area)", ix, top + 12, { size: 5.6 });
    if (away.name.trim() || away.phone.trim()) {
      text(doc, wrap(doc, away.name.trim(), iw - 34, "sansSemi", 7.6)[0] ?? "", ix, top + 15.6, { face: "sansSemi", size: 7.6 });
      text(doc, away.phone.trim(), ix + iw, top + 15.6, { face: "monoBold", size: 7.6, align: "right" });
    } else penLine(doc, ix, top + 16, iw);
    caps(doc, "Meeting point", ix, top + 20.6, { size: 5.6 });
    if (meet) text(doc, wrap(doc, meet, iw, "sans", 7.2).slice(0, 2), ix, top + 24, { size: 7.2 });
    else penLine(doc, ix, top + 24.4, iw);
    caps(doc, "Critical allergies / medication", ix, top + 32.4, { size: 5.6 });
    if (alerts) text(doc, wrap(doc, alerts, iw, "sansSemi", 6.8).slice(0, 2), ix, top + 35.8, { face: "sansSemi", size: 6.8 });
    else penLine(doc, ix, top + 36.2, iw);
    rule(doc, ix, ix + iw, top + 43);
    caps(doc, "Emergency", ix, top + 49.6, { size: 5.6 });
    text(doc, c.emergency, ix + 16, top + 50, { face: "monoBold", size: 11, color: COLOR.red });
  }
  c.y = c.f.bottom;
}

function pageTwo(c: Ctx) {
  newSection(c, 1);
  officialNumbers(c);
  outOfAreaBox(c);
  contactsTable(c, 54 + 12);
  if (c.y > c.f.bottom - 60) {
    c.doc.addPage();
    runningHeader(c, true);
  }
  walletCards(c);
}

// ---- page 3: plans & protocols ----------------------------------------------

function pageThree(c: Ctx) {
  const { doc, input, market } = c;
  newSection(c, 2);
  const { stay, leave } = input.folder.plans;
  const gap = 8;
  const colW = (W(c) - gap) / 2;
  const plans = [
    {
      title: "Plan A · Stay home",
      sub: "Shelter in place",
      fields: [
        { label: "Meeting point if we are apart", value: stay.meetingPoint, lines: 1 },
        { label: "Notes", value: stay.notes, lines: 3 },
      ],
    },
    {
      title: "Plan B · Leave",
      sub: "Evacuation",
      fields: [
        { label: "Meeting point outside the area", value: leave.meetingPoint, lines: 1 },
        { label: "Destination", value: leave.destination, lines: 1 },
        { label: "Notes", value: leave.notes, lines: 2 },
      ],
    },
  ];
  const heights = plans.map((p) => 12 + p.fields.reduce((s, fd) => s + labelledHeight(c, fd.value, colW, { lines: fd.lines }), 0));
  const h = Math.max(...heights);
  plans.forEach((p, i) => {
    const x = X(c) + i * (colW + gap);
    rule(doc, x, x + colW, c.y, "strong");
    text(doc, p.title.toUpperCase(), x, c.y + 5.6, { face: "sansBold", size: 9.5, charSpace: 0.25 });
    text(doc, p.sub, x + colW, c.y + 5.6, { size: 8, color: COLOR.ink2, align: "right" });
    let y = c.y + 11.4;
    for (const fd of p.fields) y = labelled(c, fd.label, fd.value, x, y, colW, { lines: fd.lines });
  });
  c.y += h + 2;

  const when = `Stay (Plan A) unless officials tell you to leave or your home is unsafe. Leave (Plan B) when ${market.alertSystem}, the police or the fire service tell you to.`;
  const whenLines = wrap(doc, when, W(c) - 8, "sans", 8.4);
  band(doc, X(c), c.y, W(c), 5 + whenLines.length * lh(8.4));
  text(doc, whenLines, X(c) + 4, c.y + 5, { size: 8.4 });
  c.y += 5 + whenLines.length * lh(8.4) + 8;

  // Protocols.
  const left = X(c);
  const right = X(c) + colW + gap;
  ensure(c, 70);
  rule(doc, left, left + colW, c.y, "strong");
  rule(doc, right, right + colW, c.y, "strong");
  text(doc, "FIRST 5 MINUTES", left, c.y + 5.6, { face: "sansBold", size: 9.5, charSpace: 0.25 });
  text(doc, "If told to leave", left + colW, c.y + 5.6, { size: 8, color: COLOR.ink2, align: "right" });
  text(doc, "BLACKOUT & SHELTER RULES", right, c.y + 5.6, { face: "sansBold", size: 9.5, charSpace: 0.25 });
  let ly = c.y + 12.4;
  FIRST_FIVE_MINUTES.forEach((step, i) => {
    text(doc, String(i + 1), left, ly, { face: "monoBold", size: 11 });
    const lines = wrap(doc, step, colW - 9, "sans", 9);
    text(doc, lines, left + 8, ly, { size: 9 });
    ly += (lines.length - 1) * lh(9) + 6.4;
  });
  let ry = c.y + 12.4;
  for (const r of shelterRules(market)) {
    text(doc, r.title, right, ry, { face: "sansSemi", size: 9 });
    const lines = wrap(doc, r.text, colW, "sans", 8.4);
    text(doc, lines, right, ry + 4.2, { size: 8.4, color: COLOR.ink });
    ry += 4.2 + (lines.length - 1) * lh(8.4) + 5.6;
  }
  c.y = Math.max(ly, ry) + 4;

  // Who does what, by hand.
  const roles = ["Grabs this folder and the go-bag", "Collects the children", "Takes the pets", "Checks on people nearby who need help"];
  ensure(c, 10 + roles.length * 7.4);
  rule(doc, X(c), c.f.right, c.y, "strong");
  caps(doc, "Who does what (write by hand)", X(c), c.y + 4.8, { color: COLOR.ink });
  caps(doc, "Name", X(c) + W(c) * 0.5, c.y + 4.8);
  caps(doc, "Back-up", X(c) + W(c) * 0.76, c.y + 4.8);
  c.y += 6.4;
  for (const role of roles) {
    text(doc, role, X(c), c.y + 5, { size: 8.6 });
    c.y += 7.4;
    rule(doc, X(c), c.f.right, c.y);
  }
  c.y += 4;

  // Routes, by hand.
  const routesH = 26;
  ensure(c, routesH);
  c.y += 4;
  rule(doc, X(c), c.f.right, c.y, "strong");
  caps(doc, "Ways out of the area (write by hand)", X(c), c.y + 4.8, { color: COLOR.ink });
  for (const [i, label] of ["Route 1", "Route 2", "If roads are closed"].entries()) {
    caps(doc, label, X(c), c.y + 11.4 + i * 6.4);
    penLine(doc, X(c) + 30, c.y + 11.6 + i * 6.4, W(c) - 30);
  }
  c.y += routesH;
  notesFill(c, c.f.bottom, "Notes");
}

/** Ruled lines to write on, filling the room left down to `until`, when there is enough of it. */
function notesFill(c: Ctx, until: number, title: string, withBoxes = false) {
  const top = c.y + 6;
  const rows = Math.floor((until - top - 14) / 7.2) + 1;
  if (rows < 2) return;
  rule(c.doc, X(c), c.f.right, top, "strong");
  caps(c.doc, title, X(c), top + 4.8, { color: COLOR.ink });
  for (let i = 0; i < rows; i++) {
    const y = top + 12 + i * 7.2;
    if (withBoxes) {
      checkbox(c.doc, X(c), y);
      penLine(c.doc, X(c) + 5.5, y + 0.4, W(c) - 5.5 - EXP_W);
      text(c.doc, "EXP __/__", c.f.right, y, { face: "mono", size: 6.8, color: COLOR.ink2, align: "right" });
    } else penLine(c.doc, X(c), y + 0.4, W(c));
  }
  c.y = top + 12 + (rows - 1) * 7.2 + 2;
}

// ---- page 4: supplies -----------------------------------------------------------

interface Item {
  id: string;
  text: string;
  extra?: boolean;
}

function supplyItems(c: Ctx): Item[][] {
  const { check } = c.input;
  const groups: Item[][] = SUPPLY_GROUPS.map(() => []);
  const list = supplyList(check, c.market);
  for (const line of list) {
    const g = SUPPLY_GROUP_OF[line.id] ?? 3;
    const amount = line.amount?.replace(/ \(.*\)$/, "");
    const label =
      line.id === "water" ? `Drinking water: ${amount}` : line.id === "food" ? `Food that needs no cooking: ${amount}` : line.id === "cash" ? "Cash in small notes and coins" : line.item;
    groups[g].push({ id: line.id, text: label });
  }
  for (const extra of PRACTICAL_EXTRAS) {
    if (list.some((l) => l.id === extra.id)) continue;
    groups[SUPPLY_GROUP_OF[extra.id]].push({ id: extra.id, text: extra.item, extra: true });
  }
  if ((check.children ?? 0) > 0) groups[4].push({ id: "children", text: "Children: snacks, a comfort item, nappies or formula if needed", extra: true });
  return groups;
}

const ROW = 6.8;
const EXP_W = 17;

function itemHeight(c: Ctx, item: Item, colW: number) {
  return (wrap(c.doc, itemLabel(item), colW - 5.5 - EXP_W, "sans", 8.8).length - 1) * lh(8.8) + ROW;
}

const itemLabel = (item: Item) => `${item.text}${item.extra ? " *" : ""}`;

function groupHeight(c: Ctx, items: Item[], colW: number) {
  return 10.4 + (items.length ? items.reduce((s, it) => s + itemHeight(c, it, colW), 0) : 2 * ROW);
}

function drawGroup(c: Ctx, index: number, items: Item[], x: number, y: number, colW: number) {
  const { doc } = c;
  caps(doc, `${index + 1}. ${SUPPLY_GROUPS[index]}`, x, y + 3.6, { color: COLOR.ink });
  rule(doc, x, x + colW, y + 5.4);
  let ry = y + 11.4;
  if (!items.length) {
    for (let i = 0; i < 2; i++) {
      checkbox(doc, x, ry);
      penLine(doc, x + 5.5, ry + 0.4, colW - 5.5 - EXP_W);
      ry += ROW;
    }
    return;
  }
  for (const item of items) {
    checkbox(doc, x, ry);
    const lines = wrap(doc, itemLabel(item), colW - 5.5 - EXP_W, "sans", 8.8);
    text(doc, lines, x + 5.5, ry, { size: 8.8 });
    if (PERISHABLE.has(item.id)) text(doc, "EXP __/__", x + colW, ry, { face: "mono", size: 6.8, color: COLOR.ink2, align: "right" });
    ry += (lines.length - 1) * lh(8.8) + ROW;
  }
}

function pageFour(c: Ctx) {
  const { doc, input, market } = c;
  newSection(c, 3);
  const people = householdSize(input.check);
  const water = waterTotal(people, market);
  const meals = people * MEALS_PER_PERSON_PER_DAY * DAYS;

  // Summary band.
  const h = 22;
  band(doc, X(c), c.y, W(c), h);
  const bw = W(c) / 3;
  const blocks = [
    { label: "Water, total", value: `${water} ${market.water.unit}`, sub: `${market.water.perPersonPerDay} ${market.water.unit} × ${people} × ${DAYS} days · official rule` },
    { label: "Meals, total", value: `${meals} meals`, sub: `${MEALS_PER_PERSON_PER_DAY} a day × ${people} × ${DAYS} days · our estimate` },
    { label: "Household", value: composition(input.check), sub: "Last kit check: ___/___/20___" },
  ];
  blocks.forEach((b, i) => {
    const x = X(c) + 4 + i * bw;
    caps(doc, b.label, x, c.y + 5.4);
    const size = i === 2 ? 9.5 : 14;
    text(doc, wrap(doc, b.value, bw - 8, "monoBold", size)[0], x, c.y + 12.6, { face: "monoBold", size });
    text(doc, b.sub, x, c.y + 18, { face: i === 2 ? "mono" : "sans", size: 6.8, color: COLOR.ink2 });
    if (i > 0) vline(doc, x - 4, c.y + 4, c.y + h - 4);
  });
  c.y += h + 6;

  // Two balanced columns of groups.
  const gap = 10;
  const colW = (W(c) - gap) / 2;
  const groups = supplyItems(c);
  const heights = groups.map((g) => groupHeight(c, g, colW));
  const total = heights.reduce((s, v) => s + v, 0);
  let split = 0;
  let acc = 0;
  while (split < groups.length && acc + heights[split] / 2 < total / 2) acc += heights[split++];
  let ly = c.y;
  let ry = c.y;
  groups.forEach((items, i) => {
    if (i < split) {
      drawGroup(c, i, items, X(c), ly, colW);
      ly += heights[i] + 5;
    } else {
      drawGroup(c, i, items, X(c) + colW + gap, ry, colW);
      ry += heights[i] + 5;
    }
  });
  c.y = Math.max(ly, ry) + 2;

  const note =
    `Official guidance (${market.sources.map((s) => s.label).join("; ")}): be ready for 72 hours, with ${market.water.officialRule}; ` +
    `the kit items come from the same source. The number of meals (${MEALS_PER_PERSON_PER_DAY} a day per person) and the items marked * are our practical additions. ` +
    "Check expiry dates when you review the folder.";
  const lines = wrap(doc, note, W(c), "sans", 7.4);
  notesFill(c, c.f.bottom - lines.length * lh(7.4) - 6, "Extra items for our household (write by hand)", true);
  ensure(c, lines.length * lh(7.4) + 6);
  c.y = Math.max(c.y + 2, c.f.bottom - lines.length * lh(7.4) - 3);
  rule(doc, X(c), c.f.right, c.y);
  text(doc, lines, X(c), c.y + 4.6, { size: 7.4, color: COLOR.ink2 });
  c.y += lines.length * lh(7.4) + 6;
}

// ---- page 5: documents --------------------------------------------------------

function pageFive(c: Ctx) {
  const { doc, input } = c;
  newSection(c, 4);
  const docs = input.folder.documents;

  const privacy = "Never write passwords or PINs here. Keep photocopies of the essential documents right behind this page. Fill in the right-hand columns by pen, after printing.";
  const pl = wrap(doc, privacy, W(c) - 8, "sans", 8.4);
  band(doc, X(c), c.y, W(c), 5.2 + pl.length * lh(8.4));
  text(doc, pl, X(c) + 4, c.y + 5, { size: 8.4 });
  c.y += 5.2 + pl.length * lh(8.4) + 6;

  const colW = (W(c) - 14) / 2;
  const boxH = 6 + Math.max(labelledHeight(c, docs.originalsLocation, colW, { lines: 2, face: "sansSemi", size: 9.5 }), labelledHeight(c, docs.copies, colW, { lines: 2 }));
  frameBox(doc, X(c), c.y, W(c), boxH, "strong");
  labelled(c, "Where the originals are", docs.originalsLocation, X(c) + 4, c.y + 5.4, colW, { lines: 2, face: "sansSemi", size: 9.5 });
  labelled(c, "Copies in this folder", docs.copies, X(c) + 10 + colW, c.y + 5.4, colW, { lines: 2 });
  c.y += boxH + 7;

  const w = W(c);
  const cols = [0, 12, 12 + w * 0.36, 12 + w * 0.36 + (w - 12) * 0.3];
  rule(doc, X(c), c.f.right, c.y, "strong");
  c.y += 4.6;
  ["Copy", "Document / account", "Where the original lives", "Provider / emergency phone"].forEach((h, i) => caps(doc, h, X(c) + cols[i], c.y));
  c.y += 2.4;
  const row = 8.2;
  for (const group of DOCUMENT_GROUPS) {
    ensure(c, 6 + row);
    band(doc, X(c), c.y, w, 5.6);
    caps(doc, group.title, X(c) + 2, c.y + 3.9, { color: COLOR.ink });
    c.y += 5.6;
    for (const name of [...group.rows, ""]) {
      ensure(c, row);
      const base = c.y + row - 2.2;
      checkbox(doc, X(c) + 2, base);
      if (name) text(doc, name, X(c) + cols[1], base, { size: 8.6 });
      else text(doc, "Other:", X(c) + cols[1], base, { size: 8.6, color: COLOR.ink2 });
      c.y += row;
      rule(doc, X(c), c.f.right, c.y);
    }
  }
  c.y += 7;

  const noteH = 27;
  c.y -= 4;
  notesFill(c, c.f.bottom - noteH - 6, "More documents & accounts (write by hand)");
  c.y += 4;
  ensure(c, noteH);
  c.y = Math.max(c.y, c.f.bottom - noteH);
  rule(doc, X(c), c.f.right, c.y, "strong");
  caps(doc, "Emergency access note · pen only", X(c), c.y + 4.8, { color: COLOR.ink });
  text(doc, "Spare keys, a safe, the landlord or the accountant: where and who.", c.f.right, c.y + 4.8, { size: 7.6, color: COLOR.ink2, align: "right" });
  for (let i = 0; i < 3; i++) penLine(doc, X(c), c.y + 12 + i * 6.4, W(c));
  c.y += noteH;
}

// ---- page 6: house & phone -----------------------------------------------------

function pageSix(c: Ctx) {
  const { doc, input } = c;
  newSection(c, 5);
  const house = input.folder.house;
  const gap = 7;
  const colW = (W(c) - 2 * gap) / 3;
  caps(doc, "House shut-off instructions", X(c), c.y, { color: COLOR.ink });
  c.y += 3.4;
  const gasWarning = "Only shut off if you smell gas or are told to. Never turn it back on yourself.";
  const cols = [
    { title: "Water shut-off", value: house.water },
    { title: "Gas shut-off", value: house.gas, warning: gasWarning },
    { title: "Fuse box / breaker", value: house.fuseBox },
  ];
  const warnLines = wrap(doc, gasWarning, colW, "sansSemi", 7.4);
  const heights = cols.map((col) => 8 + labelledHeight(c, col.value, colW, { lines: 3 }) - 3.2 + (col.warning ? 2.5 + warnLines.length * lh(7.4) : 0));
  const h = Math.max(...heights);
  cols.forEach((col, i) => {
    const x = X(c) + i * (colW + gap);
    rule(doc, x, x + colW, c.y, "strong");
    text(doc, col.title.toUpperCase(), x, c.y + 5.2, { face: "sansBold", size: 8.6, charSpace: 0.25 });
    let y = c.y + 6.2;
    if (col.value.trim()) {
      const lines = wrap(doc, col.value.trim(), colW, "sans", 8.8);
      text(doc, lines, x, y + 4.4, { size: 8.8 });
      y += 4.4 + (lines.length - 1) * lh(8.8);
    } else {
      for (let k = 0; k < 3; k++) penLine(doc, x, y + 5.6 + k * 6.2, colW);
      y += 5.6 + 2 * 6.2;
    }
    if (col.warning) text(doc, warnLines, x, y + 5, { face: "sansSemi", size: 7.4 });
  });
  c.y += h + 6;

  const halfW = (W(c) - 10) / 2;
  const notesH = Math.max(labelledHeight(c, "", halfW, { lines: 2 }), labelledHeight(c, house.notes, halfW, { lines: 2 }));
  rule(doc, X(c), c.f.right, c.y);
  labelled(c, "Ventilation & solar panels: how to switch off", "", X(c), c.y + 5, halfW, { lines: 2 });
  labelled(c, "Additional house & pet notes", house.notes, X(c) + halfW + 10, c.y + 5, halfW, { lines: 2 });
  c.y += 5 + notesH + 6;

  // Phone SOS.
  ensure(c, 60);
  rule(doc, X(c), c.f.right, c.y, "strong");
  text(doc, "SET UP YOUR PHONE'S BUILT-IN EMERGENCY SOS", X(c), c.y + 5.6, { face: "sansBold", size: 9.5, charSpace: 0.25 });
  text(doc, "2 minutes, once per phone", c.f.right, c.y + 5.6, { size: 8, color: COLOR.ink2, align: "right" });
  const top = c.y + 12;
  let bottom = top;
  ([["iPhone (iOS)", PHONE_SOS.iphone], ["Android", PHONE_SOS.android]] as const).forEach(([title, steps], i) => {
    const x = X(c) + i * (halfW + 10);
    caps(doc, title, x, top, { color: COLOR.ink });
    let y = top + 6;
    for (const step of steps) {
      checkbox(doc, x, y);
      const lines = wrap(doc, step, halfW - 6, "sans", 8.6);
      text(doc, lines, x + 5.5, y, { size: 8.6 });
      y += (lines.length - 1) * lh(8.6) + 5.8;
    }
    bottom = Math.max(bottom, y);
  });
  c.y = bottom + 2;

  // Utility accounts, by hand.
  const utilities = ["Water company", "Energy supplier", "Internet & phone"];
  ensure(c, 12 + utilities.length * 7.6);
  rule(doc, X(c), c.f.right, c.y, "strong");
  caps(doc, "Utility accounts (write by hand)", X(c), c.y + 4.8, { color: COLOR.ink });
  caps(doc, "Account #", X(c) + W(c) * 0.36, c.y + 4.8);
  caps(doc, "Outage / emergency phone", X(c) + W(c) * 0.66, c.y + 4.8);
  c.y += 6.4;
  for (const u of utilities) {
    text(doc, u, X(c), c.y + 5.2, { size: 8.6 });
    c.y += 7.6;
    rule(doc, X(c), c.f.right, c.y);
  }
  c.y += 4;

  // Review log.
  const logH = 21;
  notesFill(c, c.f.bottom - logH - 4, "Notes");
  ensure(c, logH);
  c.y = Math.max(c.y + 2, c.f.bottom - logH);
  band(doc, X(c), c.y, W(c), logH);
  caps(doc, "Semi-annual review log", X(c) + 4, c.y + 5.4, { color: COLOR.ink });
  text(doc, `Next review due ${isoDate(nextReview(input.updatedAt))}`, c.f.right - 4, c.y + 5.4, { face: "mono", size: 7, color: COLOR.ink2, align: "right" });
  for (let k = 0; k < 2; k++) {
    const y = c.y + 11.6 + k * 6.2;
    text(doc, "Date ____-__-__", X(c) + 4, y, { face: "mono", size: 8 });
    let x = X(c) + 40;
    for (const item of ["Water", "Food", "Medication", "Batteries", "Contacts"]) {
      checkbox(doc, x, y);
      text(doc, item, x + 4.4, y, { size: 8 });
      x += 22;
    }
    text(doc, "Initials ____", c.f.right - 4, y, { face: "mono", size: 8, align: "right" });
  }
  c.y += logH;
}

// ---- build ------------------------------------------------------------------------

export function buildRedFolderPdf(input: RedFolderInput, options: { compress?: boolean } = {}): jsPDF {
  const market = input.market ?? MARKETS.nl;
  const doc = new jsPDF({ unit: "mm", format: market.pdfFormat, compress: options.compress ?? true });
  registerFonts(doc);
  const household = householdName(input.folder.people[0]?.name ?? "");
  doc.setProperties({ title: `The Red Folder · ${household}`, creator: "am-i-ready.com" });
  const c: Ctx = {
    doc,
    f: frameOf(doc),
    input,
    market,
    household,
    emergency: emergencyNumber(input.check.country),
    section: 0,
    y: 0,
  };
  pageOne(c);
  pageTwo(c);
  pageThree(c);
  pageFour(c);
  pageFive(c);
  pageSix(c);
  footers(c);
  return doc;
}
