import { jsPDF } from "jspdf";
import type { Folder, Person } from "../folder";
import type { HouseholdCheck } from "../householdCheck";
import { supplyList } from "../supplyList";
import { MARKETS, type Market } from "../markets/index";
import {
  BOTTOM,
  COLOR,
  CONTENT_WIDTH,
  PAGE,
  TOP,
  box,
  checkbox,
  field,
  fieldHeight,
  fill,
  font,
  label,
  lineHeight,
  paragraph,
  stroke,
  wrappedHeight,
} from "./layout";
import {
  SECTION_TITLES,
  DOCUMENTS_TO_COPY,
  PHONE_SOS,
  emergencyNumber,
  formatBirthDate,
  formatDate,
  householdName,
} from "./content";

/**
 * The Red Folder PDF (docs/BOARD_DECISIONS.md 3.4 and 3.5): built in the
 * browser from the builder and the household check. It never leaves the
 * device unless the user saves or shares it.
 *
 * Six sections, one or more pages each; the page count is whatever the
 * content needs ("Page n of N" is written once all pages exist).
 */

export interface RedFolderInput {
  folder: Folder;
  check: HouseholdCheck;
  updatedAt: Date;
  /** Units, sources and kit list (C9b). Default: the Netherlands. */
  market?: Market;
}

export { SECTION_TITLES };

const X = PAGE.margin;
const W = CONTENT_WIDTH;

class Flow {
  y = TOP;
  sectionIndex = 0;
  constructor(
    readonly doc: jsPDF,
    readonly household: string,
  ) {}

  /** Starts a section on a new page. */
  section(index: number, lead: string) {
    if (this.doc.getNumberOfPages() > 1 || index > 0) this.doc.addPage();
    this.sectionIndex = index;
    this.header(false);
    this.y = paragraph(this.doc, lead, X, this.y, W * 0.85, 10, COLOR.muted) + 4;
  }

  /** Makes room for `height` mm, continuing the section on a new page if needed. */
  ensure(height: number) {
    if (this.y + height <= BOTTOM) return;
    this.doc.addPage();
    this.header(true);
  }

  private header(continued: boolean) {
    const { doc } = this;
    drawRunningHeader(doc, this.household);
    const n = String(this.sectionIndex + 1).padStart(2, "0");
    label(doc, `${n}  ·  ${SECTION_TITLES[this.sectionIndex]}${continued ? "  (continued)" : ""}`, X, TOP, COLOR.red, 7.5);
    if (continued) {
      this.y = TOP + 7;
      return;
    }
    font(doc, 22, "bold");
    doc.text(SECTION_TITLES[this.sectionIndex], X, TOP + 10);
    this.y = TOP + 18;
  }
}

function drawRunningHeader(doc: jsPDF, household: string) {
  fill(doc, COLOR.red);
  doc.rect(0, 0, PAGE.width, 5, "F");
  label(doc, "Red Folder", X, 15, COLOR.red, 8);
  font(doc, 8, "normal", COLOR.muted);
  doc.text(household, PAGE.width - X, 15, { align: "right" });
  stroke(doc, COLOR.rule);
  doc.setLineWidth(0.25);
  doc.line(X, 19, PAGE.width - X, 19);
}

function drawFooters(doc: jsPDF, updatedAt: Date) {
  const total = doc.getNumberOfPages();
  for (let page = 1; page <= total; page++) {
    doc.setPage(page);
    stroke(doc, COLOR.rule);
    doc.setLineWidth(0.25);
    doc.line(X, PAGE.height - 14, PAGE.width - X, PAGE.height - 14);
    font(doc, 7.5, "normal", COLOR.muted);
    doc.text(`Last updated ${formatDate(updatedAt)}  ·  Keep this folder where everyone in the house can find it.`, X, PAGE.height - 9);
    doc.text(`Page ${page} of ${total}`, PAGE.width - X, PAGE.height - 9, { align: "right" });
  }
}

// ---- 1. People ------------------------------------------------------------

function emergencyStrip(flow: Flow, input: RedFolderInput) {
  const { doc } = flow;
  const { folder, check } = input;
  const h = 25;
  box(doc, X, flow.y, W, h, true);
  const col = W / 3;
  const top = flow.y + 7;

  label(doc, "Emergency number", X + 5, top, COLOR.red);
  font(doc, 22, "bold", COLOR.red);
  doc.text(emergencyNumber(check.country), X + 5, top + 11);

  const away = folder.outOfAreaContact;
  label(doc, "Out-of-area contact", X + col + 2, top, COLOR.red);
  if (away.name || away.phone) {
    paragraph(doc, away.name || " ", X + col + 2, top + 6, col - 6, 10.5, COLOR.ink, "bold");
    paragraph(doc, away.phone, X + col + 2, top + 11.5, col - 6, 10.5);
  } else {
    blankLines(doc, X + col + 2, top + 7, col - 8, 2);
  }

  label(doc, "If we are apart, meet at", X + 2 * col, top, COLOR.red);
  const meet = folder.plans.stay.meetingPoint || folder.plans.leave.meetingPoint;
  if (meet) {
    font(doc, 10.5, "bold");
    const lines = (doc.splitTextToSize(meet, col - 6) as string[]).slice(0, 3);
    doc.text(lines, X + 2 * col, top + 6);
  } else {
    blankLines(doc, X + 2 * col, top + 7, col - 6, 2);
  }
  flow.y += h + 8;
}

function blankLines(doc: jsPDF, x: number, y: number, width: number, count: number) {
  stroke(doc, COLOR.rule);
  doc.setLineWidth(0.25);
  for (let i = 0; i < count; i++) doc.line(x, y + i * 7, x + width, y + i * 7);
}

const CARD_PAD = 4.5;

function personCardHeight(doc: jsPDF, person: Person, width: number) {
  const inner = width - 2 * CARD_PAD;
  return (
    CARD_PAD + 12 +
    fieldHeight(doc, person.allergies, inner) +
    fieldHeight(doc, person.bloodType, inner) +
    fieldHeight(doc, person.medication, inner, 2) +
    CARD_PAD - 3
  );
}

function personCard(doc: jsPDF, person: Person, index: number, x: number, top: number, width: number, height: number) {
  const inner = width - 2 * CARD_PAD;
  box(doc, x, top, width, height);
  fill(doc, COLOR.red);
  doc.rect(x, top + 1.5, 1.2, height - 3, "F");
  font(doc, 12.5, "bold");
  doc.text((doc.splitTextToSize(person.name.trim() || `Person ${index + 1}`, inner) as string[])[0], x + CARD_PAD, top + CARD_PAD + 4);
  const born = formatBirthDate(person.dateOfBirth);
  font(doc, 8.5, "normal", COLOR.muted);
  doc.text(born ? `Born ${born}` : "Born ______________", x + CARD_PAD, top + CARD_PAD + 9);
  let y = top + CARD_PAD + 15;
  y = field(doc, "Allergies", person.allergies, x + CARD_PAD, y, inner);
  y = field(doc, "Blood type", person.bloodType, x + CARD_PAD, y, inner);
  field(doc, "Medication and dose", person.medication, x + CARD_PAD, y, inner, 2);
}

function peopleSection(flow: Flow, input: RedFolderInput) {
  const { doc } = flow;
  flow.section(0, "Who lives here, and what a doctor or a helper needs to know about each person.");
  emergencyStrip(flow, input);
  const gap = 6;
  const width = (W - gap) / 2;
  const people = input.folder.people;
  for (let i = 0; i < people.length; i += 2) {
    const pair = people.slice(i, i + 2);
    const height = Math.max(...pair.map((p) => personCardHeight(doc, p, width)));
    flow.ensure(height + gap);
    pair.forEach((person, j) => personCard(doc, person, i + j, X + j * (width + gap), flow.y, width, height));
    flow.y += height + gap;
  }
}

// ---- 2. Contacts ----------------------------------------------------------

function contactsSection(flow: Flow, input: RedFolderInput) {
  const { doc } = flow;
  flow.section(1, "Phones run out of battery and networks go down. These numbers are on paper so you can still call.");

  const away = input.folder.outOfAreaContact;
  const awayH = 36;
  box(doc, X, flow.y, W, awayH, true);
  label(doc, "Out-of-area contact", X + 5, flow.y + 7, COLOR.red);
  paragraph(
    doc,
    "Everyone calls this person to pass on where they are. Long-distance calls often get through when local lines are busy.",
    X + 5,
    flow.y + 12,
    W * 0.45,
    8.5,
    COLOR.muted,
  );
  const colX = X + W * 0.52;
  const colW = W * 0.44;
  field(doc, "Name", away.name, colX, flow.y + 7, colW);
  field(doc, "Phone", away.phone, colX, flow.y + 7 + fieldHeight(doc, away.name, colW), colW);
  flow.y += awayH + 9;

  label(doc, "Local contacts", X, flow.y, COLOR.red);
  flow.y += 4;
  const cols = [
    { title: "Name", w: W * 0.38 },
    { title: "Relation", w: W * 0.27 },
    { title: "Phone", w: W * 0.35 },
  ];
  const known = input.folder.localContacts.map((c) => c.relation.toLowerCase()).join(" ");
  const presets = [
    ["GP (family doctor)", "gp"],
    ["Pharmacy", "pharma"],
    ["School or childcare", "school"],
  ].filter(([, key]) => !known.includes(key));
  const rows: { cells: string[]; preset: boolean }[] = [
    ...input.folder.localContacts.map((c) => ({ cells: [c.name, c.relation, c.phone], preset: false })),
    ...presets.map(([relation]) => ({ cells: ["", relation, ""], preset: true })),
  ];
  const wrap = (text: string, w: number) => doc.splitTextToSize(text, w - 4) as string[];
  const rowHeight = (cells: string[]) =>
    Math.max(1, ...cells.map((c, i) => wrap(c, cols[i].w).length)) * lineHeight(10.5) + 6.5;
  flow.ensure(6 + rows.reduce((sum, r) => sum + rowHeight(r.cells), 0));
  let x = X;
  for (const col of cols) {
    label(doc, col.title, x + 2, flow.y + 4);
    x += col.w;
  }
  flow.y += 6;
  stroke(doc, COLOR.ink);
  doc.setLineWidth(0.4);
  doc.line(X, flow.y, X + W, flow.y);
  for (const row of rows) {
    const h = rowHeight(row.cells);
    x = X;
    row.cells.forEach((cell, i) => {
      font(doc, 10.5, i === 0 ? "bold" : "normal", row.preset ? COLOR.muted : COLOR.ink);
      doc.text(wrap(cell, cols[i].w), x + 2, flow.y + 6.5);
      x += cols[i].w;
    });
    flow.y += h;
    stroke(doc, COLOR.rule);
    doc.setLineWidth(0.25);
    doc.line(X, flow.y, X + W, flow.y);
  }
}

// ---- 3. Plans -------------------------------------------------------------

function planBox(flow: Flow, title: string, when: string, fields: [string, string, number][]) {
  const { doc } = flow;
  const pad = 6;
  const inner = W - 2 * pad;
  const whenH = wrappedHeight(doc, when, inner, 9);
  const h = pad + 8 + whenH + 4 + fields.reduce((sum, [, v, lines]) => sum + fieldHeight(doc, v, inner, lines), 0) + pad - 3;
  flow.ensure(h + 6);
  const top = flow.y;
  box(doc, X, top, W, h);
  fill(doc, COLOR.red);
  doc.rect(X, top + 1.5, 1.2, h - 3, "F");
  font(doc, 14, "bold");
  doc.text(title, X + pad, top + pad + 4);
  let y = paragraph(doc, when, X + pad, top + pad + 10, inner, 9, COLOR.muted) + 3;
  for (const [caption, value, lines] of fields) y = field(doc, caption, value, X + pad, y, inner, lines);
  flow.y = top + h + 7;
}

function plansSection(flow: Flow, input: RedFolderInput) {
  const alerts = input.check.country === "NL" ? "on the radio or by NL-Alert" : "on the radio or by emergency alert on your phone";
  flow.section(2, `Decide now, while it is calm. In an emergency, follow what the authorities tell you ${alerts}.`);
  const { stay, leave } = input.folder.plans;
  planBox(flow, "Plan A · Stay home", "When it is safer inside: storms, a power cut, smoke or chemicals outside.", [
    ["Meeting point if we are apart", stay.meetingPoint, 1],
    ["Notes", stay.notes, 3],
  ]);
  planBox(flow, "Plan B · Leave", "When the authorities tell you to leave, or the house is not safe.", [
    ["Meeting point outside the neighbourhood", leave.meetingPoint, 1],
    ["Where we go", leave.destination, 1],
    ["Notes", leave.notes, 3],
  ]);
}

// ---- 4. Supply list -------------------------------------------------------

function checklistRow(flow: Flow, item: string, amount?: string) {
  const { doc } = flow;
  const textW = amount ? W * 0.6 : W - 10;
  const textH = Math.max(wrappedHeight(doc, item, textW, 10.5), lineHeight(10.5));
  const h = textH + 4.2;
  flow.ensure(h);
  const top = flow.y;
  checkbox(doc, X, top + 1.3);
  paragraph(doc, item, X + 8, top + 4.6, textW, 10.5);
  if (amount) {
    font(doc, 10.5, "bold");
    doc.text(doc.splitTextToSize(amount, W * 0.34) as string[], X + W, top + 4.6, { align: "right" });
  }
  stroke(doc, COLOR.rule);
  doc.setLineWidth(0.2);
  doc.line(X + 8, top + h, X + W, top + h);
  flow.y = top + h + 1.2;
}

function suppliesSection(flow: Flow, input: RedFolderInput) {
  const { doc } = flow;
  const people = (input.check.adults ?? 0) + (input.check.children ?? 0);
  flow.section(3, `Enough to look after ${people} ${people === 1 ? "person" : "people"} at home for 3 days without power, water or shops. Tick each item when it is in place.`);
  const market = input.market ?? MARKETS.nl;
  const lines = supplyList(input.check, market);
  const sized = lines.filter((l) => l.amount || l.id === "pets" || l.id === "medication");
  const base = lines.filter((l) => !sized.includes(l));

  label(doc, "Sized for your household", X, flow.y, COLOR.red);
  flow.y += 3;
  for (const line of sized) checklistRow(flow, line.item, line.amount?.replace(/ \(.*\)$/, ""));
  flow.y += 4;
  flow.ensure(12);
  label(doc, "Also in the kit", X, flow.y, COLOR.red);
  flow.y += 3;
  for (const line of base) checklistRow(flow, line.item);

  flow.y += 3;
  const note =
    `Official guidance (${market.sources.map((s) => s.label).join("; ")}): be ready for 72 hours, with ${market.water.officialRule}. ` +
    "The number of meals (3 a day per person) is a practical estimate, not an official figure. Check expiry dates once a year.";
  flow.ensure(wrappedHeight(doc, note, W, 8) + 2);
  paragraph(doc, note, X, flow.y, W, 8, COLOR.muted);
}

// ---- 5. Documents ---------------------------------------------------------

function documentsSection(flow: Flow, input: RedFolderInput) {
  const { doc } = flow;
  const docs = input.folder.documents;
  flow.section(4, "Where the originals are, and which copies are in this folder. No document numbers here: this page says where to find them.");
  flow.y = field(doc, "The originals are kept", docs.originalsLocation, X, flow.y, W, 2) + 4;
  flow.y = field(doc, "Copies to keep in this folder", docs.copies, X, flow.y, W, 2) + 6;
  flow.ensure(14);
  label(doc, "Copy checklist", X, flow.y, COLOR.red);
  flow.y += 3;
  for (const item of DOCUMENTS_TO_COPY) checklistRow(flow, item);
}

// ---- 6. House -------------------------------------------------------------

function houseSection(flow: Flow, input: RedFolderInput) {
  const { doc } = flow;
  const house = input.folder.house;
  flow.section(5, "For whoever is home: a partner, a neighbour, a babysitter. Shut off gas only if you smell gas or are told to.");
  const half = (W - 8) / 2;
  const top = flow.y;
  const a = field(doc, "Water shut-off", house.water, X, top, half);
  const b = field(doc, "Gas shut-off", house.gas, X + half + 8, top, half);
  flow.y = Math.max(a, b) + 2;
  flow.y = field(doc, "Fuse box", house.fuseBox, X, flow.y, W) + 2;
  flow.y = field(doc, "Notes", house.notes, X, flow.y, W, 3) + 6;

  // Phone SOS
  const pad = 6;
  const colW = (W - 2 * pad - 8) / 2;
  const stepsH = (steps: readonly string[]) => steps.reduce((sum, s) => sum + wrappedHeight(doc, s, colW - 7, 9) + 3, 0);
  const h = pad + 15 + Math.max(stepsH(PHONE_SOS.iphone), stepsH(PHONE_SOS.android)) + 8 + pad;
  flow.ensure(h);
  const boxTop = flow.y;
  box(doc, X, boxTop, W, h, true);
  font(doc, 13, "bold", COLOR.red);
  doc.text("Set up your phone's built-in emergency SOS", X + pad, boxTop + pad + 4);
  paragraph(doc, "Ten minutes, once, for every phone in the house. Tick when done.", X + pad, boxTop + pad + 10, W - 2 * pad, 8.5, COLOR.muted);
  const column = (title: string, steps: readonly string[], x: number) => {
    let y = boxTop + pad + 19;
    label(doc, title, x, y, COLOR.red);
    y += 5.5;
    for (const step of steps) {
      checkbox(doc, x, y - 3, 3.6);
      y = paragraph(doc, step, x + 6, y, colW - 7, 9) + 3;
    }
  };
  column("iPhone", PHONE_SOS.iphone, X + pad);
  column("Android", PHONE_SOS.android, X + pad + colW + 8);
  flow.y = boxTop + h + 4;
}

// ---- build ----------------------------------------------------------------

export function buildRedFolderPdf(input: RedFolderInput, options: { compress?: boolean } = {}): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: options.compress ?? true });
  const household = householdName(input.folder.people[0]?.name ?? "");
  doc.setProperties({ title: `Red Folder · ${household}`, creator: "am-i-ready.com" });
  const flow = new Flow(doc, household);
  peopleSection(flow, input);
  contactsSection(flow, input);
  plansSection(flow, input);
  suppliesSection(flow, input);
  documentsSection(flow, input);
  houseSection(flow, input);
  drawFooters(doc, input.updatedAt);
  return doc;
}
