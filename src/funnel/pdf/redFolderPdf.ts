import { AcroFormTextField, jsPDF } from "jspdf";
import { catalogOf, petEntries, withPhoto, type CatalogEntry, type Folder, type PetEntry, type Person } from "../folder";
import type { HouseholdCheck } from "../householdCheck";
import { DAYS, MEALS_PER_PERSON_PER_DAY, householdSize, supplyList, waterTotal } from "../supplyList";
import { MARKETS } from "../markets/registry";
import { householdCapabilities, type HouseholdCapabilities } from "../capabilities";
import type { Market } from "../markets/types";
import { NL, type BilingualString } from "./i18n/nl";
import {
  ALERT_PHRASES,
  ALERT_WORDS,
  CALL_ADDRESS,
  CALL_ASKED,
  CALL_FIRST,
  CALL_PHRASES,
  DUTCH_SHEETS,
  NEIGHBOUR_PHRASES,
  SHOPS,
  SHOP_PHRASES,
  type ShopItem,
} from "./i18n/nlSheets";
import { recordDrawing, type Recorder, type Recording } from "./record";
import { LOCAL_DATA_CHECKED, regionForPostcode, type SafetyRegion } from "../data/nl/regions";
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
  vrule,
  textLog,
  wrap,
  type Frame,
  type as setType,
  INSTRUCTION_PT,
  PEN_GAP,
} from "./layout";
import {
  ALL_PAGE_TITLES,
  alertSummary as alertsOf,
  BONUS_SHEETS,
  START_HERE,
  CONTACT_PRESETS,
  firstFiveMinutes,
  PERISHABLE,
  PHONE_SOS,
  PRACTICAL_EXTRAS,
  SECTIONS,
  SECTION_TITLES,
  supplyGroups,
  SUPPLY_GROUP_OF,
  composition,
  documentGroups,
  emergencyNumber,
  householdName,
  isAlert,
  isoDate,
  nextReview,
  scenarioCards,
  officialInfo,
  petNames,
  alertSetup,
  word,
} from "./content";

/**
 * The Red Folder PDF (docs/PDF_DESIGN_SPEC.md), built entirely in the
 * browser from the household check and the builder: nothing is sent
 * anywhere. Six core pages, one section each, then two bonus sheets made
 * from the same answers (C9d): the fridge 1-pager and the cut-out kit.
 * A4 in NL and the UK, Letter in the US. Content that does not fit
 * continues on an extra page.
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
  /**
   * Document photos for the appendix (2026-12-17), JPEG bytes by catalog
   * entry id, already turned upright (lazy.ts reads them from this browser's
   * IndexedDB). Absent when only the page count or the preview is wanted:
   * the appendix then keeps its pages and frames, without the photos.
   */
  photos?: ReadonlyMap<string, Uint8Array>;
}

export { ALL_PAGE_TITLES, SECTION_TITLES, textLog };

interface Ctx {
  doc: jsPDF;
  f: Frame;
  input: RedFolderInput;
  market: Market;
  /** What this household has: every conditional line reads from here. */
  cap: HouseholdCapabilities;
  household: string;
  emergency: string;
  /** P2: empty non-sensitive lines get a form field, so the PDF can be filled in on screen. */
  fillable: boolean;
  /** Field names used so far, to keep them unique. */
  fields: Map<string, number>;
  /** V2-3, Netherlands only: the safety region found for the optional postcode, looked up on the device. */
  region: SafetyRegion | null;
  /** Section being drawn: COVER, START, 0–5 (the six core sections), MODULES, FRIDGE or CUT_OUT. */
  section: number;
  y: number;
  /**
   * What each page is, by page number, for the running headers. They are
   * written after every page exists (P0-4), so "PAGE NN / TT" counts the
   * real core pages, continuations included.
   */
  pages: PageMeta[];
  /** Drawn last, once every page number is known: the cover's contents, "Start here" page references. */
  later: (() => void)[];
  /** /preview: photos become a recorded box (blurred on screen), with a mark across them. */
  preview: boolean;
  /** /preview: drawn after the page's diagonal mark, by page number, so it never crosses them. */
  overMark: Map<number, (() => void)[]>;
  recorder: Recorder | null;
}

type PageMeta = { section: number; continued: boolean };

/** Sections that are not one of the six core ones. Numbered pages: START to MODULES. */
const COVER = -2;
const START = -1;
const MODULES = 6;
const FRIDGE = 7;
const CUT_OUT = 8;
/** Netherlands only: the two Dutch sheets (i18n/nlSheets.ts), after the cut-out kit. */
const DUTCH = 9;
const SHOPPING = 10;
/** Document copies (2026-12-17): after the bonus sheets, numbered on their own. */
const APPENDIX = 11;

const isNumbered = (section: number) => section >= START && section <= MODULES;

/** The animals, named as typed in the builder (one unnamed entry per species otherwise); none when the household has none. */
const petsOf = (c: Ctx): PetEntry[] => (c.cap.hasPets ? petEntries(c.input.folder, c.input.check) : []);

/** "Children, pets & support": the conditional modules this household has, in one section. */
function modulesTitle(c: Ctx): string {
  const parts = [c.cap.hasChildren && "Children", c.cap.hasPets && "Pets", c.cap.needsSupport && "Support needs"].filter(Boolean) as string[];
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} & ${parts[parts.length - 1].toLowerCase()}` : parts[0] ?? "";
}

function sectionTitle(c: Ctx, section: number): { badge: string; title: string; short: string } {
  if (section === START) return { badge: "00", title: START_HERE.title, short: START_HERE.short };
  if (section === MODULES) return { badge: "07", title: modulesTitle(c), short: modulesTitle(c) };
  if (section === APPENDIX) return { badge: "A", title: APPENDIX_TITLE, short: APPENDIX_TITLE };
  if (section >= FRIDGE) return { badge: `B${section - FRIDGE + 1}`, ...[...BONUS_SHEETS, ...DUTCH_SHEETS][section - FRIDGE] };
  return { badge: pad(section + 1), ...SECTIONS[section] };
}

/**
 * Where a section starts, as its running header numbers it (for "Start here"
 * and the cover): "p. 03" counts the numbered pages from "Start here",
 * "bonus 1" counts the bonus sheets. Only valid once the PDF is built.
 */
function pageRef(c: Ctx, section: number): string {
  if (section === APPENDIX) return "appendix 1";
  const kind = isNumbered(section) ? isNumbered : (s: number) => s >= FRIDGE && s <= SHOPPING;
  const pages = c.pages.filter((m) => m && kind(m.section));
  const n = pages.findIndex((m) => m.section === section && !m.continued) + 1;
  return isNumbered(section) ? `p. ${pad(n)}` : `bonus ${n}`;
}

const X = (c: Ctx) => c.f.x;
const W = (c: Ctx) => c.f.contentWidth;

// ---- page furniture ---------------------------------------------------------

function topBar(c: Ctx, height: number) {
  fill(c.doc, COLOR.red);
  c.doc.rect(0, 0, c.f.width, height, "F");
}

/** Records what the current page is; `headerBar` draws the bar, rule and household now, the page label later. */
function markPage(c: Ctx, continued: boolean) {
  const page = c.doc.getCurrentPageInfo().pageNumber;
  c.pages[page - 1] = { section: c.section, continued };
}

function runningHeader(c: Ctx, continued: boolean) {
  markPage(c, continued);
  topBar(c, 1);
  text(c.doc, `THE RED FOLDER · ${c.household.toUpperCase()}`, X(c), 15.5, { face: "mono", size: 8, color: COLOR.ink2 });
  rule(c.doc, X(c), c.f.right, 18);
}

/** The right-hand page labels, once the number of pages is known: "PAGE 03 / 06 · PLANS", "BONUS 1 / 2 · FRIDGE SHEET". */
function pageLabels(c: Ctx) {
  const core = c.pages.filter((p) => p && isNumbered(p.section)).length;
  const bonus = c.pages.filter((p) => p && p.section >= FRIDGE && p.section <= SHOPPING).length;
  const appendix = c.pages.filter((p) => p && p.section === APPENDIX).length;
  let coreN = 0;
  let bonusN = 0;
  let appendixN = 0;
  c.pages.forEach((meta, i) => {
    if (!meta || meta.section === COVER) return;
    c.doc.setPage(i + 1);
    const { short } = sectionTitle(c, meta.section);
    const label = isNumbered(meta.section)
      ? `Page ${pad(++coreN)} / ${pad(core)} · ${short}`
      : meta.section === APPENDIX
        ? `Appendix ${++appendixN} / ${appendix} · ${short}`
        : `Bonus ${++bonusN} / ${bonus} · ${short}`;
    // The fridge sheet has its own top banner; its label sits above it.
    const y = meta.section === FRIDGE && !meta.continued ? 6.6 : 15.5;
    // Every appendix page is its own numbered page: no "(continued)".
    const continued = meta.continued && meta.section !== APPENDIX;
    text(c.doc, `${label.toUpperCase()}${continued ? " (CONTINUED)" : ""}`, c.f.right, y, { face: "mono", size: 8, color: COLOR.ink2, align: "right" });
  });
}

/** "01" in a red badge, then the title on the same line. Returns the y below. */
function sectionHead(c: Ctx, y: number): number {
  const { doc } = c;
  rule(doc, X(c), c.f.right, y, "strong");
  const base = y + 6.6;
  fill(doc, COLOR.red);
  doc.rect(X(c), base - 4.1, 8, 5.4, "F");
  const { badge, title } = sectionTitle(c, c.section);
  text(doc, badge, X(c) + 4, base, { face: "monoBold", size: 8.5, color: COLOR.white, align: "center" });
  text(doc, title.toUpperCase(), X(c) + 11, base, { face: "sansBold", size: 11, charSpace: 0.35 });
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
    // V2-3: when the postcode found local data, say how fresh it is. At 8 pt the footer only has room
    // for it in place of "Keep printed with your 72-hour kit".
    const left = c.region
      ? `Generated offline ${isoDate(c.input.updatedAt)} · Local data checked: ${LOCAL_DATA_CHECKED}`
      : `Keep printed with your 72-hour kit · Generated offline ${isoDate(c.input.updatedAt)}`;
    text(doc, left, X(c), y, { size: 8, color: COLOR.ink2 });
    text(doc, `Next review: ${isoDate(nextReview(c.input.updatedAt))} · Emergency: ${c.emergency}`, f.right, y, {
      size: 8,
      color: COLOR.ink2,
      align: "right",
    });
  }
}

const MARGIN_BOTTOM = 13;

const vline = (doc: jsPDF, x: number, y1: number, y2: number) => vrule(doc, x, y1, y2);
const pad = (n: number) => String(n).padStart(2, "0");

// ---- small blocks -------------------------------------------------------------

/** Only these kinds of line may become a form field (P2); anything health, document or money related may not. */
export const FILLABLE_KINDS = ["name", "phone", "contact", "meeting-point", "destination", "route", "shut-off", "neighbour", "plan-notes"] as const;
export type FillableKind = (typeof FILLABLE_KINDS)[number];

/** A form field over a pen line: `baseline` is the line's y. Invisible on paper. */
function formField(c: Ctx, kind: FillableKind, x: number, baseline: number, width: number) {
  if (!c.fillable) return;
  const n = (c.fields.get(kind) ?? 0) + 1;
  c.fields.set(kind, n);
  const field = new AcroFormTextField();
  field.fieldName = `${kind}-${n}`;
  field.x = x;
  field.y = baseline - 5.6;
  field.width = width;
  field.height = 5.8;
  field.fontSize = 10;
  field.showWhenPrinted = true;
  c.doc.addField(field);
}

/** Label over a value; an empty value gives `lines` writing lines. Returns the y below. */
function labelled(c: Ctx, label: string, value: string, x: number, y: number, width: number, o: { lines?: number; size?: number; face?: "sans" | "sansSemi" | "mono"; maxLines?: number; field?: FillableKind } = {}) {
  caps(c.doc, label, x, y);
  const size = o.size ?? 9;
  if (value.trim()) {
    let lines = wrap(c.doc, value.trim(), width, o.face ?? "sans", size);
    if (o.maxLines && lines.length > o.maxLines) lines = [...lines.slice(0, o.maxLines - 1), `${lines[o.maxLines - 1].replace(/\s*\S*$/, "")}…`];
    text(c.doc, lines, x, y + 4.4, { face: o.face ?? "sans", size });
    return y + 4.4 + (lines.length - 1) * lh(size) + 5;
  }
  const n = o.lines ?? 1;
  for (let i = 0; i < n; i++) {
    penLine(c.doc, x, y + 7 + i * PEN, width);
    if (o.field) formField(c, o.field, x, y + 7 + i * PEN, width);
  }
  return y + 7 + (n - 1) * PEN + 5;
}

function labelledHeight(c: Ctx, value: string, width: number, o: { lines?: number; size?: number; face?: "sans" | "sansSemi" | "mono"; maxLines?: number } = {}) {
  const size = o.size ?? 9;
  if (value.trim()) {
    const n = Math.min(wrap(c.doc, value.trim(), width, o.face ?? "sans", size).length, o.maxLines ?? 99);
    return 4.4 + (n - 1) * lh(size) + 5;
  }
  return 7 + ((o.lines ?? 1) - 1) * PEN + 5;
}

// ---- cover and "Start here" (Red Folder v2) ---------------------------------------

/** "Write by hand" or "Filled in", for the Start here list. */
const filled = (...values: string[]) => values.some((v) => v.trim() !== "");

function cover(c: Ctx) {
  const { doc, input, f } = c;
  c.section = COVER;
  markPage(c, false);
  topBar(c, 2.5);
  text(doc, "THE RED FOLDER", X(c), 42, { face: "sansBold", size: 34, charSpace: 0.6 });
  text(doc, "72-hour household emergency plan", X(c), 52, { size: 13, color: COLOR.ink2 });
  text(doc, c.household, X(c), 66, { face: "sansSemi", size: 16 });
  text(doc, composition(input.check, petsOf(c)), X(c), 73, { face: "mono", size: 9, color: COLOR.ink2 });
  rule(doc, X(c), f.right, 80, "strong");

  let y = 89;
  caps(doc, input.folder.homeAddress.trim() ? "Home address" : "Home address (write by hand)", X(c), y);
  if (input.folder.homeAddress.trim()) {
    const { lines, size } = fitAddress(c, W(c), [16, 14, 12]);
    text(doc, lines, X(c), y + 8, { face: "sansSemi", size });
    y += 8 + (lines.length - 1) * lh(size) + 6;
  } else {
    penLine(doc, X(c), y + 9, W(c));
    penLine(doc, X(c), y + 9 + PEN + 1, W(c));
    y += 24;
  }

  const boxH = 34;
  frameBox(doc, X(c), y, W(c), boxH, "strong");
  fill(doc, COLOR.red);
  doc.rect(X(c), y, 3, boxH, "F");
  caps(doc, "Emergency", X(c) + 8, y + 8, { color: COLOR.ink });
  text(doc, c.emergency, X(c) + 8, y + 26, { face: "monoBold", size: 40, color: COLOR.red });
  text(doc, wrap(doc, "Give the address first, then what happened, then how many people are hurt.", W(c) - 80, "sans", 10), X(c) + 70, y + 15, { size: 10 });
  y += boxH + 10;

  caps(doc, "In this folder", X(c), y, { color: COLOR.ink });
  rule(doc, X(c), f.right, y + 2.4);
  const top = y + 9;
  // The contents, with page numbers: written once every page exists.
  c.later.push(() => {
    doc.setPage(1);
    const sections = [START, 0, 1, 2, 3, 4, 5, ...(modulesTitle(c) ? [MODULES] : []), FRIDGE, CUT_OUT, ...(c.market.id === "nl" ? [DUTCH, SHOPPING] : []), ...(copiesOf(c).length ? [APPENDIX] : [])];
    // Up to 13 lines share the space above the dates.
    const pitch = Math.min(8.6, (f.bottom - 12 - top) / (sections.length - 1));
    sections.forEach((section, i) => {
      const { badge, title } = sectionTitle(c, section);
      const ry = top + i * pitch;
      text(doc, badge, X(c), ry, { face: "monoBold", size: 10, color: section === START ? COLOR.red : COLOR.ink });
      text(doc, title, X(c) + 12, ry, { face: section === START ? "sansBold" : "sans", size: 11 });
      text(doc, pageRef(c, section).replace("p. ", "page "), f.right, ry, { face: "mono", size: 10, align: "right", color: COLOR.ink2 });
      rule(doc, X(c), f.right, ry + pitch * 0.35);
    });
  });

  const by = f.bottom - 4;
  text(doc, `Created ${isoDate(input.updatedAt)}`, X(c), by, { face: "mono", size: 10 });
  text(doc, `Next review ${isoDate(nextReview(input.updatedAt))}`, f.right, by, { face: "mono", size: 10, align: "right" });
}

interface StartItem {
  text: string;
  section: number;
  done: boolean;
}

function startHere(c: Ctx) {
  const { doc, input, f } = c;
  const { folder } = input;
  newSection(c, START);
  const intro =
    "About 20 minutes with a pen. Fill in these ten things first, in this order: they are what someone needs in the first hour. " +
    "\"Filled in\" means your answers are already printed there; check them.";
  const il = wrap(doc, intro, W(c) - 8, "sans", 10);
  band(doc, X(c), c.y, W(c), 6 + il.length * lh(10));
  text(doc, il, X(c) + 4, c.y + 5.6, { size: 10 });
  c.y += 6 + il.length * lh(10) + 6;

  const people = folder.people;
  const items: StartItem[] = [
    { text: "Out-of-area contact: the one person everyone texts", section: 1, done: filled(folder.outOfAreaContact.name, folder.outOfAreaContact.phone) },
    { text: "Meeting point near home, if you are apart", section: 2, done: filled(folder.plans.stay.meetingPoint) },
    { text: "Meeting point outside the area, if you have to leave", section: 2, done: filled(folder.plans.leave.meetingPoint) },
    { text: "Allergies and medication, for each person", section: 0, done: people.every((p) => filled(p.allergies) && filled(p.medication)) },
    { text: "Family doctor and the nearest hospital", section: 0, done: false },
    { text: "Water shut-off: where it is and how it turns", section: 5, done: filled(folder.house.water) },
    c.cap.hasGas
      ? { text: "Gas shut-off: where it is (only use it if you smell gas)", section: 5, done: filled(folder.house.gas) }
      : { text: "Heating: how to switch it off", section: 5, done: false },
    { text: `${word(c.market, "fuseBox")}: where it is`, section: 5, done: filled(folder.house.fuseBox) },
    copiesOf(c).length
      ? { text: copiesLine(copiesOf(c).length), section: APPENDIX, done: true }
      : { text: "Copies of ID, insurance cards and prescriptions, behind section 05", section: 4, done: filled(folder.documents.copies) || catalogOf(folder).length > 0 },
    { text: "Who does what: who grabs this folder, who checks on whom", section: 2, done: false },
  ];
  rule(doc, X(c), f.right, c.y, "strong");
  c.y += 3;
  // US Letter is 18 mm shorter: tighter rows keep the six-row review log on this page.
  const ITEM_ROW = f.height < 290 ? 10.8 : 11.5;
  for (const [i, item] of items.entries()) {
    const ry = c.y + ITEM_ROW - 3.5;
    checkbox(doc, X(c), ry, 4);
    text(doc, String(i + 1), X(c) + 8, ry, { face: "monoBold", size: 11 });
    text(doc, wrap(doc, item.text, W(c) - 70, "sans", 10.5)[0], X(c) + 17, ry, { size: 10.5 });
    text(doc, item.done ? "Filled in" : "Write by hand", f.right - 24, ry, { face: item.done ? "sansSemi" : "sans", size: 9, color: item.done ? COLOR.ink : COLOR.ink2, align: "right" });
    const page = doc.getCurrentPageInfo().pageNumber;
    c.later.push(() => {
      doc.setPage(page);
      text(doc, pageRef(c, item.section), f.right, ry, { face: "mono", size: 10, align: "right" });
    });
    c.y += ITEM_ROW;
    rule(doc, X(c), f.right, c.y);
  }

  c.y += 10;
  rule(doc, X(c), f.right, c.y, "strong");
  caps(doc, "Then", X(c), c.y + 5, { color: COLOR.ink });
  c.y += 8;
  const steps: { text: string; section?: number }[] = [
    { text: "Print the fridge sheet twice: one for the fridge, one in this folder.", section: FRIDGE },
    { text: "Cut out the ICE cards. Each person keeps theirs behind their ID.", section: CUT_OUT },
    { text: `Put the next review in your calendar: ${isoDate(nextReview(input.updatedAt))}.` },
  ];
  for (const step of steps) {
    const ry = c.y + 7;
    checkbox(doc, X(c), ry, 4);
    text(doc, step.text, X(c) + 8, ry, { size: 10.5 });
    if (step.section !== undefined) {
      const page = doc.getCurrentPageInfo().pageNumber;
      const section = step.section;
      c.later.push(() => {
        doc.setPage(page);
        text(doc, pageRef(c, section), f.right, ry, { face: "mono", size: 10, align: "right" });
      });
    }
    c.y += 10;
  }
  reviewLog(c);
}

// ---- 07: children, pets & support (only the modules this household has) ---------

function modules(c: Ctx) {
  if (!modulesTitle(c)) return;
  const { doc, input } = c;
  const { folder, check } = input;
  newSection(c, MODULES);
  const gap = 8;
  const colW = (W(c) - gap) / 2;
  const field = (label: string, x: number, lines = 1, w = colW) => labelled(c, label, "", x, c.y, w, { lines });

  if (c.cap.hasChildren) {
    blockHead(c, "Children", `${c.cap.children} at home`);
    c.y += 3;
    field("Authorised to collect the children (name & phone)", X(c), 2);
    field("Back-up person (name & phone)", X(c) + colW + gap, 2);
    c.y += 19;
    for (let k = 0; k < c.cap.children; k++) {
      ensure(c, 14);
      field(`School or childcare ${c.cap.children > 1 ? k + 1 : ""}: name & phone`.replace("  ", " "), X(c), 1, W(c));
      c.y += 11;
    }
    caps(doc, "School-bag ICE cards: one per child, on the cut-out kit", X(c), c.y + 1, { color: COLOR.ink2 });
    c.y += 8;
  }

  if (c.cap.hasPets) {
    const pets = petsOf(c);
    ensure(c, 20 + pets.length * 26);
    blockHead(c, "Pets", "Food and water for 3 days: on the supply list");
    c.y += 3;
    for (const pet of pets) {
      ensure(c, 26);
      const name = [pet.name.trim(), pet.species.trim()].filter(Boolean).join(" · ");
      const qW = (W(c) - 3 * 6) / 4;
      const col = (k: number) => X(c) + k * (qW + 6);
      labelled(c, "Name & species", name, col(0), c.y, qW);
      labelled(c, "Microchip #", "", col(1), c.y, qW);
      labelled(c, "Vet (name & phone)", "", col(2), c.y, qW, { lines: 2 });
      labelled(c, "Carrier, lead & food: where", "", col(3), c.y, qW, { lines: 2 });
      c.y += 22;
    }
    ensure(c, 14);
    field("Pet-friendly place to stay if we have to leave (name, address, phone)", X(c), 1, W(c));
    c.y += 14;
  }

  if (c.cap.needsSupport) {
    const NEED_WORDS: Record<string, string> = { mobility: "cannot easily use stairs or walk far", hearing: "is hard of hearing", vision: "has low vision" };
    blockHead(c, "Support needs", `Tell ${c.emergency} this first`);
    c.y += 2;
    folder.people.forEach((p, i) => {
      if (!p.needs.length) return;
      ensure(c, 40);
      const who = p.name.trim() || `Person ${i + 1}`;
      const say = `Say: "${who} ${p.needs.map((n) => NEED_WORDS[n]).join(" and ")}. We are at [address]."`;
      text(doc, who, X(c), c.y + 4, { face: "sansBold", size: 10.5 });
      text(doc, p.needs.map((n) => FOLDER_NEEDS[n]).join(" · "), c.f.right, c.y + 4, { face: "mono", size: 8, color: COLOR.ink2, align: "right" });
      const sl = wrap(doc, say, W(c), "sans", 10);
      text(doc, sl, X(c), c.y + 10, { size: 10 });
      c.y += 10 + sl.length * lh(10) + 2;
      field("Equipment, and where it is", X(c), 2);
      field("Who helps them leave (name & phone)", X(c) + colW + gap, 2);
      c.y += 20;
    });
  }
  notesFill(c, c.f.bottom, "Notes");
}

const FOLDER_NEEDS: Record<string, string> = { mobility: "MOBILITY", hearing: "HEARING", vision: "SIGHT" };

// ---- page 1: household & medical ---------------------------------------------

/**
 * The home address on one line per comma-less run, in the largest size
 * that keeps it to three lines. It is never cut: at the smallest size it
 * takes the lines it needs (the field holds at most 500 characters).
 */
function fitAddress(c: Ctx, width: number, sizes: number[]) {
  const value = c.input.folder.homeAddress.trim().replace(/\s*\n\s*/g, ", ");
  for (const size of sizes) {
    const lines = wrap(c.doc, value, width, "sansSemi", size);
    if (lines.length <= 3 || size === sizes[sizes.length - 1]) return { lines, size };
  }
  return { lines: [value], size: sizes[0] };
}

const ALERT_INDENT = 5;

/** An alert in black and white too (P2): the red bar, and a "!" that survives a grey-scale print. */
function alertMark(doc: jsPDF, x: number, barTop: number, barH: number, baseline: number, size: number) {
  fill(doc, COLOR.red);
  doc.rect(x, barTop, 1, barH, "F");
  text(doc, "!", x + 2, baseline, { face: "sansBold", size, color: COLOR.ink });
}

/** An allergy or medication entry: red bar for a real alert, grey for "None", a line when empty. */
function medicalRow(c: Ctx, label: string, value: string, x: number, y: number, width: number): number {
  const { doc } = c;
  if (label) caps(doc, label, x, y);
  const v = value.trim();
  if (!v) {
    penLine(doc, x, y + 7, width);
    return y + 11.5;
  }
  if (!isAlert(v)) {
    text(doc, v, x, y + 4.4, { size: 8.8, color: COLOR.ink2 });
    return y + 9.2;
  }
  const lines = wrap(doc, v, width - ALERT_INDENT, "sansSemi", 8.8);
  const h = (lines.length - 1) * lh(8.8);
  fill(doc, COLOR.red);
  alertMark(doc, x, y + 1.3, h + 3.9, y + 4.4, 8.8);
  text(doc, lines, x + ALERT_INDENT, y + 4.4, { face: "sansSemi", size: 8.8 });
  return y + 4.4 + h + 4.8;
}

function medicalRowHeight(c: Ctx, value: string, width: number) {
  const v = value.trim();
  if (!v) return 10;
  if (!isAlert(v)) return 9.2;
  return 4.4 + (wrap(c.doc, v, width - ALERT_INDENT, "sansSemi", 8.8).length - 1) * lh(8.8) + 4.8;
}

const MED_ROW = 8;
/** Room between two lines to write on (P2). */
const PEN = PEN_GAP;

/** Page 01, per person (P1): allergies and conditions with two lines, a three-row medication table, the family doctor. */
const personHeight = (c: Ctx, p: Person, w: number, compact = false) =>
  (compact ? -PEN - MED_ROW : 0) +
  16 + (p.allergies.trim() ? medicalRowHeight(c, p.allergies, w) + 6.2 : compact ? 11.8 : 19.8) + 5.6 + 3 * MED_ROW + 5 + (p.medication.trim() ? Math.max(0, medicalRowHeight(c, p.medication, w) - 2.4 - MED_ROW) : 0) + 19.8 + 8.6;

function doctorLabel(c: Ctx): string {
  return c.market.id === "nl" ? "GP / huisarts (name & phone)" : c.market.spelling === "us" ? "Doctor (name & phone)" : "GP (name & phone)";
}

function personCard(c: Ctx, p: Person, index: number, x: number, y: number, w: number, compact = false) {
  const { doc } = c;
  rule(doc, x, x + w, y, "strong");
  const name = wrap(doc, p.name.trim() || `Person ${index + 1}`, w, "sansBold", 12)[0];
  text(doc, name, x, y + 6, { face: "sansBold", size: 12, color: p.name.trim() ? COLOR.ink : COLOR.ink2 });
  // Blood type: a small optional field beside the date of birth, not a headline.
  text(doc, `DOB ${p.dateOfBirth || "____-__-__"}   Blood ${p.bloodType || "___"}`, x, y + 10.8, { face: "mono", size: 8, color: COLOR.ink2 });
  let ry = y + 16;

  // Allergies: the answer (or two lines), then a line for more.
  if (p.allergies.trim()) {
    ry = medicalRow(c, "Allergies", p.allergies, x, ry, w);
    penLine(doc, x, ry + 0.6, w);
    ry += 6.2;
  } else {
    caps(doc, "Allergies", x, ry);
    penLine(doc, x, ry + 7, w);
    if (!compact) penLine(doc, x, ry + 7 + PEN, w);
    ry += compact ? 11.8 : 19.8;
  }

  // Medication: three rows, the first one holding what was typed.
  caps(doc, "Medication", x, ry);
  const cols = [0, w * 0.34, w * 0.52, w * 0.72];
  ["Name", "Dose", "When", "Where it is kept"].forEach((h, i) => caps(doc, h, x + cols[i], ry + 4.2, { size: 8 }));
  ry += 5.6;
  rule(doc, x, x + w, ry);
  if (p.medication.trim()) {
    const end = medicalRow(c, "", p.medication, x, ry, w);
    ry = Math.max(ry + MED_ROW, end - 2.4);
    rule(doc, x, x + w, ry);
    for (let k = 0; k < (compact ? 1 : 2); k++) {
      ry += MED_ROW;
      rule(doc, x, x + w, ry);
    }
  } else {
    for (let k = 0; k < (compact ? 2 : 3); k++) {
      ry += MED_ROW;
      rule(doc, x, x + w, ry);
    }
  }
  ry += 5;
  caps(doc, "Conditions (by hand)", x, ry);
  penLine(doc, x, ry + 7, w);
  if (!compact) penLine(doc, x, ry + 7 + PEN, w);
  ry += compact ? 11.8 : 19.8;
  caps(doc, doctorLabel(c), x, ry);
  penLine(doc, x, ry + 7, w);
}

function pageOne(c: Ctx) {
  const { doc, input, f } = c;
  const { folder } = input;
  newSection(c, 0);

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
    // Name and phone on one line: the band has room for one line to write on.
    penLine(doc, X(c) + 4, c.y + 13, half - 10);
    formField(c, "contact", X(c) + 4, c.y + 13, half - 10);
  }
  vline(doc, X(c) + half, c.y + 3, c.y + bandH - 3);
  caps(doc, "Primary meeting point", X(c) + half + 4, c.y + 5.2);
  const meet = folder.plans.stay.meetingPoint.trim() || folder.plans.leave.meetingPoint.trim();
  if (meet) text(doc, wrap(doc, meet, half - 8, "sansSemi", 9.5).slice(0, 2), X(c) + half + 4, c.y + 10.2, { face: "sansSemi", size: 9.5 });
  else {
    penLine(doc, X(c) + half + 4, c.y + 13, half - 10);
    formField(c, "meeting-point", X(c) + half + 4, c.y + 13, half - 10);
  }
  c.y += bandH + 6;

  // People, two per row.
  const gap = 8;
  const colW = (W(c) - gap) / 2;
  const people = folder.people;
  const footH = 20;
  const heights = (compact: boolean) => {
    const out: number[] = [];
    for (let i = 0; i < people.length; i += 2) out.push(Math.max(...people.slice(i, i + 2).map((p) => personHeight(c, p, colW, compact))));
    return out;
  };
  // Two rows of cards that would push the rest of the page over (US Letter is 18 mm shorter) lose a medication row,
  // a conditions line and, when nothing was typed there, an allergies line.
  const fits = (hs: number[]) => f.bottom - footH - 12 - 2 * PEN - c.y - hs.reduce((s, h) => s + h + 2, 0) >= 0;
  const compact = people.length <= 4 && !fits(heights(false));
  const rowHeights = heights(compact);
  // Spread spare room on the page between the rows, up to 9 mm a gap.
  // The responders block below: three lines, or four when more people have support needs.
  const NEEDS_WORDS: Record<string, string> = { mobility: "mobility", hearing: "hearing", vision: "sight" };
  const known = folder.people
    .map((p, i) => (p.needs.length ? `${p.name.trim() || `Person ${i + 1}`}: needs help with ${p.needs.map((n) => NEEDS_WORDS[n]).join(" and ")}` : ""))
    .filter(Boolean)
    .slice(0, 4);
  const rowsH = rowHeights.reduce((s, h) => s + h + 2, 0);
  // Three lines when the page has room, two when four people already fill it, one on US Letter when
  // nobody has support needs to print there; never fewer than the needs already known.
  const room = (n: number) => f.bottom - footH - 12 - n * PEN - c.y - rowsH >= 0;
  const lines = Math.max(room(3) ? 3 : room(2) ? 2 : 1, known.length);
  const respondersH = 6 + lines * PEN + 6;
  const free = f.bottom - footH - respondersH - c.y - rowsH;
  const extra = Math.max(0, Math.min(8, free / (rowHeights.length + 1)));
  for (let i = 0; i < people.length; i += 2) {
    const pair = people.slice(i, i + 2);
    const h = rowHeights[i / 2];
    ensure(c, h);
    pair.forEach((p, j) => personCard(c, p, i + j, X(c) + j * (colW + gap), c.y, colW, compact));
    c.y += h + 2 + extra;
  }

  // For responders: pre-filled from the support needs (P1).
  ensure(c, respondersH + footH);
  rule(doc, X(c), f.right, c.y, "strong");
  caps(doc, "For responders: devices, mobility, hearing, sight, languages", X(c), c.y + 4.8, { color: COLOR.ink });
  c.y += 6;
  for (let k = 0; k < lines; k++) {
    const ry = c.y + 7 + k * PEN;
    if (known[k]) text(doc, known[k], X(c), ry - 0.6, { face: "sansSemi", size: 9 });
    else penLine(doc, X(c), ry, W(c));
  }
  c.y += 2 + lines * PEN + 4;
  c.y = Math.max(c.y + 2, f.bottom - footH);
  rule(doc, X(c), f.right, c.y, "strong");
  caps(doc, "Health insurer & policy # (write by hand)", X(c), c.y + 7.4);
  penLine(doc, X(c) + 74, c.y + 7.6, W(c) - 74);
  caps(doc, "Nearest hospital with an emergency department", X(c), c.y + 15.4);
  penLine(doc, X(c) + 74, c.y + 15.6, W(c) - 74);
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
    const radio = n.unit === "MHz" ? c.region?.calamiteitenzender : undefined;
    if (n.number) {
      text(doc, n.number, x, y + 5.2, { face: "monoBold", size: i === 0 ? 12 : 10.5, color: i === 0 ? COLOR.red : COLOR.ink });
    } else if (radio) {
      // V2-3: the broadcaster for this postcode; its official frequencies are listed below the box.
      text(doc, wrap(doc, radio.name, cw - 6, "sansSemi", 9)[0], x, y + 5.2, { face: "sansSemi", size: 9 });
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
  const h = away.name.trim() || away.phone.trim() ? 23 : 30;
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
      caps(doc, label, x, c.y + 11 + i * PEN);
      penLine(doc, x + 22, c.y + 11.2 + i * PEN, leftW - 28);
      formField(c, i === 2 ? "phone" : "contact", x + 22, c.y + 11.2 + i * PEN, leftW - 28);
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
  const row = 9;
  caps(doc, "Local contacts & services", X(c), c.y, { color: COLOR.ink });
  c.y += 3;
  rule(doc, X(c), c.f.right, c.y, "strong");
  c.y += 4.6;
  ["Name", "Role / relation", "Phone"].forEach((h, i) => caps(doc, h, X(c) + cols[i], c.y));
  c.y += 2.4;
  rule(doc, X(c), c.f.right, c.y);

  const filled = input.folder.localContacts.filter((k) => k.name.trim() || k.phone.trim() || k.relation.trim());
  const known = filled.map((k) => `${k.name} ${k.relation}`).join(" | ");
  const presets = CONTACT_PRESETS.filter((p) => !p.match.test(known) && (!("children" in p) || c.cap.hasChildren));
  const rows: { cells: string[]; preset: boolean }[] = [
    ...filled.map((k) => ({ cells: [k.name.trim(), k.relation.trim(), k.phone.trim()], preset: false })),
    ...presets.map((p) => ({ cells: ["", "word" in p ? word(c.market, p.word) : p.role, ""], preset: true })),
  ];
  for (const r of rows) {
    if (c.y + row > c.f.bottom - reserveBelow) {
      ensure(c, c.f.bottom);
    }
    const base = c.y + row - 2.7;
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
  // Spare rows to write in.
  for (let k = 0; k < 3 && c.y + row + 6 <= c.f.bottom - reserveBelow; k++) {
    c.y += row;
    rule(doc, X(c), c.f.right, c.y);
  }
  c.y += 6;
}

/** Pen-only lines with a label on the left: "Nearest urgent care / ER ……". */
function penRows(c: Ctx, title: string, rows: string[], labelW = 70) {
  const { doc } = c;
  ensure(c, 9 + rows.length * 8);
  rule(doc, X(c), c.f.right, c.y, "strong");
  caps(doc, title, X(c), c.y + 4.8, { color: COLOR.ink });
  c.y += 6.4;
  for (const label of rows) {
    const lines = wrap(doc, label, labelW - 3, "sans", 8.6);
    text(doc, lines, X(c), c.y + 5.4, { size: 8.6 });
    penLine(doc, X(c) + labelW, c.y + 5.8 + (lines.length - 1) * lh(8.6), W(c) - labelW);
    c.y += 8 + (lines.length - 1) * lh(8.6);
  }
  c.y += 2;
}

/** The UK's Priority Services Register, or nothing in markets without such a scheme. */
function prioritySupportBox(c: Ctx) {
  const support = c.market.prioritySupport;
  if (!support) return;
  const { doc } = c;
  const lines = wrap(doc, support.text, W(c) - 12, "sans", 8.2);
  const h = 10.6 + (lines.length - 1) * lh(8.2) + 3.4;
  // The box may end at the bottom margin: only the 2 mm above it must fit.
  ensure(c, h + 2);
  c.y += 2;
  fill(doc, COLOR.red);
  doc.rect(X(c), c.y, 1.5, h, "F");
  frameBox(doc, X(c), c.y, W(c), h);
  caps(doc, support.title, X(c) + 6, c.y + 5.2, { color: COLOR.ink });
  text(doc, support.source.label, c.f.right - 4, c.y + 5.2, { size: 8, color: COLOR.ink2, align: "right" });
  text(doc, lines, X(c) + 6, c.y + 10.2, { size: 8.2 });
  c.y += h + 4;
}

/** Where official information comes from: the market's own channels, and the NL siren line (P1). */
function officialInfoBox(c: Ctx) {
  const { doc } = c;
  const info = officialInfo(c.market, c.region);
  // The widest label sets the column (caps are drawn small, with letter spacing).
  const labelW = Math.max(42, ...info.rows.map((r) => (setType(doc, "sansSemi", 8), doc.getTextWidth(r.label.toUpperCase()) + r.label.length * 0.3 + 4)));
  const rowH = PEN;
  // A printed row (no pen line) may wrap: the frequency list of a region with several transmitters.
  const rowLines = info.rows.map((r) => (r.pen || !r.text ? [r.text] : wrap(doc, r.text, W(c) - labelW, "sans", 8.4)));
  const h = 7 + rowLines.reduce((s, l) => s + rowH + (l.length - 1) * lh(8.4), 0) + (info.siren ? 16 : 1);
  ensure(c, h + 4);
  rule(doc, X(c), c.f.right, c.y, "strong");
  caps(doc, "Where official information comes from", X(c), c.y + 4.8, { color: COLOR.ink });
  let y = c.y + 11;
  info.rows.forEach((r, i) => {
    caps(doc, r.label, X(c), y);
    let used = 0;
    if (r.text) {
      text(doc, rowLines[i], X(c) + labelW, y, { size: 8.4, color: r.pen ? COLOR.ink2 : COLOR.ink });
      used = doc.getTextWidth(r.text) + 2; // the font is still the one just drawn
    }
    if (r.pen) penLine(doc, X(c) + labelW + used, y + 0.4, W(c) - labelW - used);
    y += rowH + (rowLines[i].length - 1) * lh(8.4);
  });
  if (info.siren) {
    fill(doc, COLOR.red);
    const lines = wrap(doc, info.siren, W(c) - ALERT_INDENT, "sansSemi", INSTRUCTION_PT);
    alertMark(doc, X(c), y - 2.6, 4.6 + (lines.length - 1) * lh(INSTRUCTION_PT), y + 0.6, INSTRUCTION_PT);
    text(doc, lines, X(c) + ALERT_INDENT, y + 0.6, { face: "sansSemi", size: INSTRUCTION_PT });
    y += 7.4 + (lines.length - 1) * lh(INSTRUCTION_PT);
  }
  c.y = y + 2;
}

function pageTwo(c: Ctx) {
  newSection(c, 1);
  officialNumbers(c);
  outOfAreaBox(c);
  officialInfoBox(c);
  contactsTable(c, 40);
  penRows(c, "Also write down (by hand)", [
    "Nearest urgent care / ER (address & hours)",
  ]);
  prioritySupportBox(c);
  notesFill(c, c.f.bottom, "Notes");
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
        { label: "Meeting point if we are apart", value: stay.meetingPoint, lines: 1, field: "meeting-point" as FillableKind },
        // US Letter is 17.6 mm shorter: one line for notes there, so page 03 stays one page.
        { label: "Notes", value: stay.notes, lines: c.f.height < 290 ? 1 : 2, field: "plan-notes" as FillableKind },
      ],
    },
    {
      title: "Plan B · Leave",
      sub: "Evacuation",
      fields: [
        { label: "Meeting point outside the area", value: leave.meetingPoint, lines: 1, field: "meeting-point" as FillableKind },
        { label: "Destination", value: leave.destination, lines: 1, field: "destination" as FillableKind },
        // P2: the ways out sit with Plan B, so page 03 keeps to one page with larger type.
        { label: "Route out of the area", value: "", lines: 1, field: "route" as FillableKind },
        { label: "If roads are closed", value: "", lines: 1, field: "route" as FillableKind },
        // On US Letter an empty Plan B notes line gives way to the general notes at the bottom.
        ...(c.f.height < 290 && !leave.notes.trim() ? [] : [{ label: "Notes", value: leave.notes, lines: 1, field: "plan-notes" as FillableKind }]),
      ],
    },
  ];
  // Feedback 2026-12-16: each plan in its own thin-bordered box with a shaded header,
  // both boxes the height of the longer one, so the shorter one never looks loose.
  const padX = 3.5;
  const headH = 8.4;
  const innerW = colW - 2 * padX;
  const heights = plans.map((p) => headH + 4.6 + p.fields.reduce((s, fd) => s + labelledHeight(c, fd.value, innerW, { lines: fd.lines }), 0) - 1.4);
  const h = Math.max(...heights);
  plans.forEach((p, i) => {
    const x = X(c) + i * (colW + gap);
    band(doc, x, c.y, colW, headH);
    rule(doc, x, x + colW, c.y + headH);
    frameBox(doc, x, c.y, colW, h, "strong");
    text(doc, p.title.toUpperCase(), x + padX, c.y + 5.8, { face: "sansBold", size: 9.5, charSpace: 0.25 });
    text(doc, p.sub, x + colW - padX, c.y + 5.8, { size: 8, color: COLOR.ink2, align: "right" });
    let y = c.y + headH + 4.6;
    for (const fd of p.fields) y = labelled(c, fd.label, fd.value, x + padX, y, innerW, { lines: fd.lines, field: fd.field });
  });
  c.y += h + 4;

  const when = `Stay (Plan A) unless officials tell you to leave or your home is unsafe. Leave (Plan B) when ${market.alertSystem}, the police or the fire service tell you to.`;
  const whenLines = wrap(doc, when, W(c) - 8, "sans", INSTRUCTION_PT);
  band(doc, X(c), c.y, W(c), 3.4 + whenLines.length * lh(INSTRUCTION_PT));
  text(doc, whenLines, X(c) + 4, c.y + 5, { size: INSTRUCTION_PT });
  c.y += 3.4 + whenLines.length * lh(INSTRUCTION_PT) + 5;

  // First five minutes (left) and the neighbours (right).
  const left = X(c);
  const right = X(c) + colW + gap;
  ensure(c, 50);
  rule(doc, left, left + colW, c.y, "strong");
  rule(doc, right, right + colW, c.y, "strong");
  text(doc, "FIRST 5 MINUTES", left, c.y + 5.6, { face: "sansBold", size: 9.5, charSpace: 0.25 });
  text(doc, "If told to leave", left + colW, c.y + 5.6, { size: 8, color: COLOR.ink2, align: "right" });
  text(doc, word(market, "neighbours").toUpperCase(), right, c.y + 5.6, { face: "sansBold", size: 9.5, charSpace: 0.25 });
  text(doc, "Name & phone", right + colW, c.y + 5.6, { size: 8, color: COLOR.ink2, align: "right" });
  const fiveTop = c.y;
  let ly = c.y + 12.4;
  firstFiveMinutes(c.cap.hasPets, petNames(petsOf(c))).forEach((step, i) => {
    text(doc, String(i + 1), left, ly, { face: "monoBold", size: 11 });
    const lines = wrap(doc, step, colW - 9, "sans", INSTRUCTION_PT);
    text(doc, lines, left + 8, ly, { size: INSTRUCTION_PT });
    ly += (lines.length - 1) * lh(INSTRUCTION_PT) + 6.6;
  });
  let ry = c.y + 11;
  const nb = input.folder.neighbours;
  for (const [title, list] of [["We check on", nb.weCheckOn], ["They check on us", nb.checkOnUs]] as const) {
    caps(doc, title, right, ry);
    ry += 1.6;
    for (const k of list) {
      const line = [k.name.trim(), k.phone.trim()].filter(Boolean).join(" · ");
      if (line) text(doc, wrap(doc, line, colW, "sansSemi", 8.8)[0], right, ry + 4.4, { face: "sansSemi", size: 8.8 });
      else {
        penLine(doc, right, ry + 6.4, colW);
        formField(c, "neighbour", right, ry + 6.4, colW);
      }
      ry += PEN;
    }
    ry += 2;
  }
  c.y = Math.max(ly - 2, ry) + 2;
  // Feedback 2026-12-16: a discreet full-height divider between the two columns.
  vrule(doc, right - gap / 2, fiveTop, c.y - 2);

  // Who does what, by hand: before the scenario cards, so a page that cannot hold both
  // carries the cards over whole instead of a lone table.
  const roles = [
    "Grabs this folder and the go-bag",
    ...(c.cap.hasChildren ? ["Collects the children"] : []),
    ...(c.cap.hasPets ? [petNames(petsOf(c)) ? `Takes the pets: ${petNames(petsOf(c))}` : "Takes the pets"] : []),
    "Checks on people nearby who need help",
  ];
  ensure(c, 10 + roles.length * PEN);
  rule(doc, X(c), c.f.right, c.y, "strong");
  caps(doc, "Who does what (write by hand)", X(c), c.y + 4.8, { color: COLOR.ink });
  caps(doc, "Name", X(c) + W(c) * 0.5, c.y + 4.8);
  caps(doc, "Back-up", X(c) + W(c) * 0.76, c.y + 4.8);
  c.y += 6.4;
  for (const role of roles) {
    text(doc, role, X(c), c.y + 5.6, { size: 9 });
    c.y += PEN;
    rule(doc, X(c), c.f.right, c.y);
  }
  c.y += 4;

  // If this happens: scenario cards, two columns (P1).
  const cards = scenarioCards(market, { hasGas: c.cap.hasGas, homeType: c.cap.homeType });
  const cardH = (r: { title: string; text: string }) => 4.8 + wrap(doc, r.text, colW, "sans", INSTRUCTION_PT).length * lh(INSTRUCTION_PT) + 2.4;
  // Two columns, each card going to the shorter one, in reading order.
  const colsH = [0, 0];
  const place = cards.map((r) => {
    const j = colsH[0] <= colsH[1] ? 0 : 1;
    const y = colsH[j];
    colsH[j] += cardH(r);
    return { r, j, y };
  });
  // Cards that do not fit go over whole; the room they leave becomes notes.
  if (c.y + 11 + Math.max(...colsH) > c.f.bottom) notesFill(c, c.f.bottom, "Notes");
  ensure(c, 11 + Math.max(...colsH));
  rule(doc, X(c), c.f.right, c.y, "strong");
  text(doc, "IF THIS HAPPENS", X(c), c.y + 5.6, { face: "sansBold", size: 9.5, charSpace: 0.25 });
  c.y += 11;
  for (const { r, j, y } of place) {
    const x = j ? right : left;
    text(doc, r.title, x, c.y + y, { face: "sansSemi", size: INSTRUCTION_PT });
    text(doc, wrap(doc, r.text, colW, "sans", INSTRUCTION_PT), x, c.y + y + 4.8, { size: INSTRUCTION_PT, color: COLOR.ink });
  }
  c.y += Math.max(...colsH);
  c.y += 2;

  // Routes, by hand.
  if (c.cap.hasCar) {
    ensure(c, 8);
    text(doc, "By car: keep the tank at least half full.", X(c), c.y + 4, { size: 8, color: COLOR.ink2 });
    c.y += 6;
  }
  notesFill(c, c.f.bottom, "Notes");
}

/** Ruled lines to write on, filling the room left down to `until`, when there is enough of it. */
function notesFill(c: Ctx, until: number, title: string, withBoxes = false) {
  const top = c.y + 6;
  const rows = Math.floor((until - top - 14) / PEN) + 1;
  if (rows < 2) return;
  rule(c.doc, X(c), c.f.right, top, "strong");
  caps(c.doc, title, X(c), top + 4.8, { color: COLOR.ink });
  for (let i = 0; i < rows; i++) {
    const y = top + 12 + i * PEN;
    if (withBoxes) {
      checkbox(c.doc, X(c), y);
      penLine(c.doc, X(c) + 5.5, y + 0.4, W(c) - 5.5 - EXP_W);
      text(c.doc, "EXP __/__", c.f.right, y, { face: "mono", size: 8, color: COLOR.ink2, align: "right" });
    } else penLine(c.doc, X(c), y + 0.4, W(c));
  }
  c.y = top + 12 + (rows - 1) * PEN + 2;
}

// ---- page 4: supplies -----------------------------------------------------------

interface Item {
  id: string;
  text: string;
  extra?: boolean;
}

/** The NL cash line: the official €70 per adult and €30 per child. Other markets have no official amount. */
export function cashLine(c: Pick<Ctx, "market" | "cap">): string {
  const advice = c.market.cashAdvice;
  if (!advice) return word(c.market, "smallCash");
  const total = advice.perAdult * c.cap.adults + advice.perChild * c.cap.children;
  return `${word(c.market, "smallCash")}: €${total} · official advice`;
}

function supplyItems(c: Ctx): Item[][] {
  const { check } = c.input;
  const groups: Item[][] = supplyGroups(c.cap.hasPets).map(() => []);
  const list = supplyList(check, c.market);
  for (const line of list) {
    // Prescription medication sits with the medical supplies (P1).
    const g = line.id === "medication" ? 2 : SUPPLY_GROUP_OF[line.id] ?? 3;
    const amount = line.amount?.replace(/ \(.*\)$/, "");
    const label =
      line.id === "water"
        ? `Drinking water: ${amount}`
        : line.id === "food"
          ? `Food that needs no cooking: ${amount}`
          : line.id === "cash"
            ? cashLine(c)
            : line.id === "medication"
              ? `Prescription medication for at least ${DAYS} days, and a way to keep any medical device working without mains power`
              : line.id === "pets"
                ? `${line.item}, and a lead or carrier`
                : line.item;
    groups[g].push({ id: line.id, text: label });
  }
  for (const extra of PRACTICAL_EXTRAS) {
    if (list.some((l) => l.id === extra.id)) continue;
    groups[SUPPLY_GROUP_OF[extra.id]].push({ id: extra.id, text: extra.id === "cash" && c.market.cashAdvice ? cashLine(c) : extra.item, extra: !(extra.id === "cash" && c.market.cashAdvice) });
  }
  if (!list.some((l) => /warm clothing/i.test(l.item))) groups[3].push({ id: "clothing", text: "Warm clothes and sturdy shoes for all", extra: true });
  if (c.cap.hasCar) groups[3].push({ id: "car", text: "Car: tank at least half full; water, a blanket and a charger in the car", extra: true });
  if (c.cap.babySupplies) groups[4].push({ id: "baby", text: `Baby food, formula and ${word(c.market, "nappies")} for ${DAYS} days`, extra: true });
  if (c.cap.hasChildren) groups[4].push({ id: "children", text: "Children: snacks and a comfort item", extra: true });
  return groups;
}

const ROW = 6.8;
const EXP_W = 17;

function itemHeight(c: Ctx, item: Item, colW: number) {
  return (wrap(c.doc, itemLabel(item), colW - 5.5 - EXP_W, "sans", 8.8).length - 1) * lh(8.8) + ROW;
}

const itemLabel = (item: Item) => `${item.text}${item.extra ? " *" : ""}`;

function groupHeight(c: Ctx, items: Item[], colW: number) {
  return 10.4 + (items.length ? items.reduce((s, it) => s + itemHeight(c, it, colW), 0) : 2 * PEN);
}

function drawGroup(c: Ctx, index: number, items: Item[], x: number, y: number, colW: number) {
  const { doc } = c;
  caps(doc, `${index + 1}. ${supplyGroups(c.cap.hasPets)[index]}`, x, y + 3.6, { color: COLOR.ink });
  rule(doc, x, x + colW, y + 5.4);
  let ry = y + 11.4;
  if (!items.length) {
    for (let i = 0; i < 2; i++) {
      checkbox(doc, x, ry);
      penLine(doc, x + 5.5, ry + 0.4, colW - 5.5 - EXP_W);
      ry += PEN;
    }
    return;
  }
  for (const item of items) {
    checkbox(doc, x, ry);
    const lines = wrap(doc, itemLabel(item), colW - 5.5 - EXP_W, "sans", 8.8);
    text(doc, lines, x + 5.5, ry, { size: 8.8 });
    if (PERISHABLE.has(item.id)) text(doc, "EXP __/__", x + colW, ry, { face: "mono", size: 8, color: COLOR.ink2, align: "right" });
    ry += (lines.length - 1) * lh(8.8) + ROW;
  }
}

/** Page 4: what to take when there are only two minutes, apart from the stay-home kit (P1). */
function grabBox(c: Ctx) {
  const { doc } = c;
  const items = [
    "This folder",
    "Medication",
    "Phones & chargers",
    "Keys",
    "Wallet, ID & cash",
    "Glasses / hearing aids",
    ...(c.cap.babySupplies ? ["Baby bag"] : []),
    ...(c.cap.hasPets ? ["Pets, lead or carrier"] : []),
  ];
  const cols = 4;
  const rows = Math.ceil(items.length / cols);
  const h = 10 + rows * 6.4;
  ensure(c, h + 4);
  fill(doc, COLOR.red);
  doc.rect(X(c), c.y, 1.5, h, "F");
  frameBox(doc, X(c), c.y, W(c), h);
  caps(doc, "Grab in 2 minutes", X(c) + 6, c.y + 5.4, { color: COLOR.ink });
  text(doc, "If you must leave now: the go-bag, plus", c.f.right - 4, c.y + 5.4, { size: 8, color: COLOR.ink2, align: "right" });
  const cw = (W(c) - 10) / cols;
  items.forEach((it, i) => {
    const x = X(c) + 6 + (i % cols) * cw;
    const y = c.y + 11.6 + Math.floor(i / cols) * 6.4;
    checkbox(doc, x, y);
    text(doc, it, x + 5.5, y, { size: 8.6 });
  });
  c.y += h + 4;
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
    { label: "Household", value: composition(input.check, petsOf(c)), sub: "Last kit check: ___/___/20___" },
  ];
  blocks.forEach((b, i) => {
    const x = X(c) + 4 + i * bw;
    caps(doc, b.label, x, c.y + 5.4);
    const size = i === 2 ? 9.5 : 14;
    text(doc, wrap(doc, b.value, bw - 8, "monoBold", size)[0], x, c.y + 12.6, { face: "monoBold", size });
    text(doc, b.sub, x, c.y + 18, { face: i === 2 ? "mono" : "sans", size: 8, color: COLOR.ink2 });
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
  grabBox(c);

  const note =
    `Official guidance (${market.sources.map((s) => s.label).join("; ")}): be ready for 72 hours, with ${market.water.officialRule}; ` +
    `the kit items come from the same source. The number of meals (${MEALS_PER_PERSON_PER_DAY} a day per person) and the items marked * are our practical additions. ` +
    "Check expiry dates when you review the folder.";
  const lines = wrap(doc, note, W(c), "sans", 8);
  notesFill(c, c.f.bottom - lines.length * lh(8) - 6, "Extra items for our household (write by hand)", true);
  ensure(c, lines.length * lh(8) + 6);
  c.y = Math.max(c.y + 2, c.f.bottom - lines.length * lh(8) - 3);
  rule(doc, X(c), c.f.right, c.y);
  text(doc, lines, X(c), c.y + 4.6, { size: 8, color: COLOR.ink2 });
  c.y += lines.length * lh(8) + 6;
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
  const cols = [0, 12, 12 + w * 0.42, 12 + w * 0.42 + (w - 12) * 0.28];
  rule(doc, X(c), c.f.right, c.y, "strong");
  c.y += 4.6;
  ["Copy", "Document / account", "Where the original lives", "Provider / emergency phone"].forEach((h, i) => caps(doc, h, X(c) + cols[i], c.y));
  c.y += 2.4;
  // N-1: US Letter is 17.6 mm shorter than A4. Slightly tighter rows keep the
  // index and the access note on one page (still more than 7 mm to write on).
  const row = c.f.height < 290 ? 7.2 : 8.2;
  // The household's own documents first. They stand in for the generic rows they name, and for the
  // blank "Other:" rows, so a few typed documents keep page 5 on one page.
  const own = catalogRows(c, cols, row);
  const named = (row: string) => own.some((t) => row.toLowerCase().includes(t) || t.includes(row.toLowerCase()));
  for (const group of documentGroups(c.market, c.cap.hasCar)) {
    const rows = group.rows.filter((r) => !named(r));
    if (own.length && !rows.length) continue;
    ensure(c, 6 + row);
    band(doc, X(c), c.y, w, 5.6);
    caps(doc, group.title, X(c) + 2, c.y + 3.9, { color: COLOR.ink });
    c.y += 5.6;
    for (const name of own.length ? rows : [...rows, ""]) {
      const lines = name ? wrap(doc, name, cols[2] - cols[1] - 3, "sans", 8.6) : ["Other:"];
      const rh = row + (lines.length - 1) * lh(8.6);
      ensure(c, rh);
      const base = c.y + row - 2.2;
      checkbox(doc, X(c) + 2, base);
      text(doc, lines, X(c) + cols[1], base, { size: 8.6, color: name ? COLOR.ink : COLOR.ink2 });
      c.y += rh;
      rule(doc, X(c), c.f.right, c.y);
    }
  }
  c.y += 7;

  const noteH = 31;
  c.y -= 4;
  notesFill(c, c.f.bottom - noteH - 6, "More documents & accounts (write by hand)");
  c.y += 4;
  ensure(c, noteH);
  c.y = Math.max(c.y, c.f.bottom - noteH);
  rule(doc, X(c), c.f.right, c.y, "strong");
  caps(doc, "Emergency access note · pen only", X(c), c.y + 4.8, { color: COLOR.ink });
  text(doc, "Spare keys, a safe, the landlord or the accountant: where and who.", c.f.right, c.y + 4.8, { size: 8, color: COLOR.ink2, align: "right" });
  for (let i = 0; i < 2; i++) penLine(doc, X(c), c.y + 12 + i * PEN, W(c));
  const wifi = "Wi-Fi network / home alarm instructions: where";
  caps(doc, wifi, X(c), c.y + 27.8);
  const wifiW = doc.getTextWidth(wifi.toUpperCase()) + wifi.length * 0.28 + 3;
  penLine(doc, X(c) + wifiW, c.y + 28, W(c) - wifiW);
  c.y += noteH;
}

/** The household's own documents, typed in the builder's catalog, at the top of the index (2026-12-17). */
/** Returns the typed titles, lower case, for page 5 to skip the generic rows they name. */
function catalogRows(c: Ctx, cols: number[], row: number): string[] {
  const { doc } = c;
  const entries = catalogOf(c.input.folder).filter((e) => e.title.trim() || e.kept.trim() || e.expiry || e.photo);
  if (!entries.length) return [];
  const copies = copiesOf(c);
  ensure(c, 6 + row);
  band(doc, X(c), c.y, W(c), 5.6);
  caps(doc, "Your documents", X(c) + 2, c.y + 3.9, { color: COLOR.ink });
  c.y += 5.6;
  for (const entry of entries) {
    const name = [entry.title.trim() || "Document", entry.expiry && `expires ${entry.expiry}`].filter(Boolean).join(" · ");
    const n = copies.findIndex((e) => e.id === entry.id);
    const cells = [
      wrap(doc, name, cols[2] - cols[1] - 3, "sans", 8.6),
      entry.kept.trim() ? wrap(doc, entry.kept.trim(), cols[3] - cols[2] - 3, "sans", 8.6) : [],
      n >= 0 ? [`Copy: appendix A${n + 1}`] : [],
    ];
    const rh = row + (Math.max(...cells.map((l) => l.length), 1) - 1) * lh(8.6);
    ensure(c, rh);
    const base = c.y + row - 2.2;
    checkbox(doc, X(c) + 2, base);
    cells.forEach((lines, i) => {
      if (lines.length) text(doc, lines, X(c) + cols[i + 1], base, { size: 8.6, face: i === 0 ? "sansSemi" : "sans", color: i === 2 ? COLOR.ink2 : COLOR.ink });
    });
    c.y += rh;
    rule(doc, X(c), c.f.right, c.y);
  }
  c.y += 1.5;
  return entries.map((e) => e.title.trim().toLowerCase()).filter((t) => t.length >= 4);
}

// ---- appendix: document copies (2026-12-17) ---------------------------------------

const APPENDIX_TITLE = "Document copies";
export const COPY_NOTE = "Copy for reference only. The original is the valid document.";
/** Across each photo on /preview only. */
export const COPY_PREVIEW_MARK = "DOCUMENT COPY · CLEAN IN PAID PDF";

/** Catalog entries with a photo: one copy each in the appendix. */
const copiesOf = (c: Pick<Ctx, "input">): CatalogEntry[] => withPhoto(c.input.folder);

const copiesLine = (n: number) => `Copies of ${n} document${n === 1 ? "" : "s"}: printed in the appendix`;

/** The photo's size once turned upright. */
function upright(entry: CatalogEntry): { w: number; h: number } {
  const p = entry.photo!;
  return p.rotation === 90 || p.rotation === 270 ? { w: p.h, h: p.w } : { w: p.w, h: p.h };
}

/** The largest box of the photo's proportions inside `w × h`, centred: never stretched. */
export function containBox(photoW: number, photoH: number, x: number, y: number, w: number, h: number) {
  const scale = Math.min(w / photoW, h / photoH);
  const bw = photoW * scale;
  const bh = photoH * scale;
  return { x: x + (w - bw) / 2, y: y + (h - bh) / 2, w: bw, h: bh };
}

/** Two copies per page, after the bonus sheets. No photos: no pages. */
function appendix(c: Ctx) {
  const copies = copiesOf(c);
  if (!copies.length) return;
  const { doc, f } = c;
  const GAP = 8;
  let slotH = 0;
  copies.forEach((entry, i) => {
    if (i === 0) {
      newSection(c, APPENDIX);
      // Every copy gets the same frame: the height two slots share on the first page.
      slotH = (f.bottom - c.y - GAP) / 2;
    } else if (i % 2 === 0) {
      doc.addPage();
      c.section = APPENDIX;
      runningHeader(c, true);
      c.y = 25;
    }
    copySlot(c, entry, i, c.y, slotH);
    c.y += slotH + GAP;
  });
  c.y = f.bottom;
}

function copySlot(c: Ctx, entry: CatalogEntry, index: number, y: number, h: number) {
  const { doc, f } = c;
  rule(doc, X(c), f.right, y, "strong");
  text(doc, `A${index + 1}`, X(c), y + 5.6, { face: "monoBold", size: 10, color: COLOR.red });
  text(doc, wrap(doc, (entry.title.trim() || "Document").toUpperCase(), W(c) - 14, "sansBold", 10.5)[0], X(c) + 10, y + 5.6, { face: "sansBold", size: 10.5, charSpace: 0.3 });
  const meta = [entry.kept.trim() && `Original: ${entry.kept.trim()}`, entry.expiry && `Expires ${entry.expiry}`].filter(Boolean).join(" · ");
  const metaLine = meta ? wrap(doc, meta, W(c) - 10, "sans", 9)[0] : "Original: where it is kept (write by hand)";
  text(doc, metaLine, X(c) + 10, y + 11, { size: 9, color: meta ? COLOR.ink : COLOR.ink2 });

  const frameTop = y + 15;
  const frameH = h - 15 - 7;
  frameBox(doc, X(c), frameTop, W(c), frameH, "strong");
  const inset = 3;
  const { w: pw, h: ph } = upright(entry);
  const box = containBox(pw, ph, X(c) + inset, frameTop + inset, W(c) - inset * 2, frameH - inset * 2);
  const bytes = c.input.photos?.get(entry.id);
  if (bytes) {
    doc.addImage(bytes, "JPEG", box.x, box.y, box.w, box.h, `copy-${entry.id}`, "NONE");
  } else if (c.preview) {
    fill(doc, [236, 236, 238]);
    doc.rect(box.x, box.y, box.w, box.h, "F");
    c.recorder?.image(entry.id, box.x, box.y, box.w, box.h, entry.photo!.rotation);
    // Horizontal and centred, on a white strip drawn after the page's diagonal mark (watermark()),
    // so the diagonal passes under it and the label stays clean.
    const page = doc.getNumberOfPages();
    const label = () => {
      const size = 10;
      setType(doc, "sansBold", size);
      const tw = doc.getTextWidth(COPY_PREVIEW_MARK) + COPY_PREVIEW_MARK.length * 0.4;
      const cx = box.x + box.w / 2;
      const cy = box.y + box.h / 2;
      fill(doc, COLOR.white);
      doc.rect(cx - tw / 2 - 4, cy - 4.6, tw + 8, 7.4, "F");
      text(doc, COPY_PREVIEW_MARK, cx, cy + 1.2, { face: "sansBold", size, color: COLOR.ink, align: "center", charSpace: 0.4 });
    };
    c.overMark.set(page, [...(c.overMark.get(page) ?? []), label]);
  }
  text(doc, COPY_NOTE, X(c), frameTop + frameH + 5, { size: 8, color: COLOR.ink2 });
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
    // Without gas the column asks about the heating instead (P1).
    c.cap.hasGas ? { title: "Gas shut-off", value: house.gas, warning: gasWarning } : { title: "Heating: how to switch off", value: house.gas },
    { title: word(c.market, "fuseBox"), value: house.fuseBox },
  ];
  const warnLines = wrap(doc, gasWarning, colW, "sansSemi", INSTRUCTION_PT);
  const heights = cols.map((col) => 8 + labelledHeight(c, col.value, colW, { lines: 3 }) - 3.2 + (col.warning ? 2.5 + warnLines.length * lh(INSTRUCTION_PT) : 0));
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
      for (let k = 0; k < 3; k++) {
        penLine(doc, x, y + 6.4 + k * PEN, colW);
        formField(c, "shut-off", x, y + 6.4 + k * PEN, colW);
      }
      y += 6.4 + 2 * PEN;
    }
    if (col.warning) text(doc, warnLines, x, y + 5.4, { face: "sansSemi", size: INSTRUCTION_PT });
  });
  c.y += h + 6;

  const halfW = (W(c) - 10) / 2;
  const notesH = Math.max(labelledHeight(c, "", halfW, { lines: 2 }), labelledHeight(c, house.notes, halfW, { lines: 2 }));
  rule(doc, X(c), c.f.right, c.y);
  labelled(c, "Ventilation & solar panels: how to switch off", "", X(c), c.y + 5, halfW, { lines: 2 });
  labelled(c, c.cap.hasPets ? "Additional house & pet notes" : "Additional house notes", house.notes, X(c) + halfW + 10, c.y + 5, halfW, { lines: 2 });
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
      const lines = wrap(doc, step, halfW - 6, "sans", INSTRUCTION_PT);
      text(doc, lines, x + 5.5, y, { size: INSTRUCTION_PT });
      y += (lines.length - 1) * lh(INSTRUCTION_PT) + 6.4;
    }
    bottom = Math.max(bottom, y);
  });
  c.y = bottom + 2;

  // Public alerts reach the phone (P1).
  const setup = alertSetup(c.market);
  const al = ([["iPhone", setup.iphone], ["Android", setup.android]] as const).map(([t, v]) => [t, wrap(doc, v, halfW - 6, "sans", INSTRUCTION_PT)] as const);
  const alH = 9 + Math.max(...al.map(([, l]) => l.length + 1)) * lh(INSTRUCTION_PT) + 2;
  ensure(c, alH + 4);
  band(doc, X(c), c.y, W(c), alH);
  caps(doc, `Check: ${setup.title}`, X(c) + 4, c.y + 5.2, { color: COLOR.ink });
  al.forEach(([t, lines], i) => {
    const x = X(c) + 4 + i * (halfW + 6);
    checkbox(doc, x, c.y + 10.4);
    text(doc, `${t}:`, x + 5.5, c.y + 10.4, { face: "sansSemi", size: INSTRUCTION_PT });
    text(doc, lines, x + 5.5, c.y + 10.4 + lh(INSTRUCTION_PT), { size: INSTRUCTION_PT });
  });
  c.y += alH + 4;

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

}

/**
 * The review log: six reviews, three years at two a year (P1). P2: on the
 * Start here page, under the reminder to put the next review in the calendar,
 * instead of spilling page 06 onto a page of its own.
 */
function reviewLog(c: Ctx) {
  const { doc, input } = c;
  // Review log: six reviews, three years at two a year (P1).
  const LOG_ROWS = 6;
  const LOG_ROW = 5.6;
  const logH = 9 + LOG_ROWS * LOG_ROW;
  notesFill(c, c.f.bottom - logH - 4, "Notes");
  ensure(c, logH);
  c.y = Math.max(c.y + 2, c.f.bottom - logH);
  band(doc, X(c), c.y, W(c), logH);
  caps(doc, "Semi-annual review log", X(c) + 4, c.y + 5.4, { color: COLOR.ink });
  text(doc, `Next review due ${isoDate(nextReview(input.updatedAt))}`, c.f.right - 4, c.y + 5.4, { face: "mono", size: 8, color: COLOR.ink2, align: "right" });
  for (let k = 0; k < LOG_ROWS; k++) {
    const y = c.y + 11.6 + k * LOG_ROW;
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

// ---- bonus 1: fridge & babysitter 1-pager -------------------------------------

/** First names with their real allergy and medication alerts: "Emma: peanuts · Daan: insulin". */
function alertSummary(c: Ctx): string {
  return alertsOf(c.input.folder.people);
}

/** A heading rule with a label, as on the core pages. */
function blockHead(c: Ctx, title: string, note = "") {
  rule(c.doc, X(c), c.f.right, c.y, "strong");
  caps(c.doc, title, X(c), c.y + 4.8, { color: COLOR.ink });
  if (note) text(c.doc, note, c.f.right, c.y + 4.8, { size: 8, color: COLOR.ink2, align: "right" });
  c.y += 7;
}

/** The Dutch of a piece someone else reads, in the Netherlands only (P2); null elsewhere. */
function nl(c: Ctx, key: keyof typeof NL): BilingualString | null {
  return c.market.id === "nl" ? NL[key] : null;
}

/** An allergy or medication cell in the snapshot table. Returns its height. */
function alertCell(c: Ctx, value: string, x: number, y: number, w: number, draw = true): number {
  const { doc } = c;
  const v = value.trim();
  if (!v) {
    if (draw) penLine(doc, x, y + 0.4, w - 3);
    return lh(9);
  }
  if (!isAlert(v)) {
    if (draw) text(doc, v, x, y, { size: 8.6, color: COLOR.ink2 });
    return lh(9);
  }
  const lines = wrap(doc, v, w - ALERT_INDENT - 2, "sansSemi", 8.6);
  if (draw) {
    fill(doc, COLOR.red);
    alertMark(doc, x, y - 3.1, lines.length * lh(8.6) + 0.4, y, 8.6);
    text(doc, lines, x + ALERT_INDENT, y, { face: "sansSemi", size: 8.6 });
  }
  return lines.length * lh(8.6);
}

function pageSeven(c: Ctx) {
  const { doc, input, market, f } = c;
  const { folder, check } = input;
  doc.addPage();
  c.section = FRIDGE;
  markPage(c, false);
  topBar(c, 2.5);

  // Banner.
  const bannerH = 17;
  frameBox(doc, X(c), 9, W(c), bannerH, "strong");
  fill(doc, COLOR.red);
  doc.rect(X(c), 9, 3, bannerH, "F");
  text(doc, "PRINT TWICE — STICK THIS SHEET ON YOUR FRIDGE", X(c) + 7, 16.2, { face: "sansBold", size: 12.5, charSpace: 0.2 });
  const helpers = market.spelling === "us" ? "neighbors" : "neighbours";
  text(doc, `For paramedics, babysitters, ${helpers} or family stepping in`, X(c) + 7, 22, { size: 8.6, color: COLOR.ink2 });
  text(doc, c.household, f.right - 4, 16.2, { face: "mono", size: 8, color: COLOR.ink2, align: "right" });

  // Address and emergency number.
  const boxW = 62;
  const leftW = W(c) - boxW - 8;
  let y = 33;
  caps(doc, "Home address", X(c), y);
  if (folder.homeAddress.trim()) {
    const { lines, size } = fitAddress(c, leftW, [15, 13, 11, 9]);
    text(doc, lines, X(c), y + 7, { face: "sansBold", size });
    y += 7 + (lines.length - 1) * lh(size);
  } else {
    penLine(doc, X(c), y + 8, leftW);
    penLine(doc, X(c), y + 8 + PEN, leftW);
    y += 16;
  }
  const bx = f.right - boxW;
  frameBox(doc, bx, 30, boxW, 28, "strong");
  caps(doc, "Emergency", bx + 4, 35.4);
  text(doc, c.emergency, bx + 4, 47, { face: "monoBold", size: 28, color: COLOR.red });
  text(doc, "Give the address first, then what happened.", bx + 4, 54, { size: 8, color: COLOR.ink2 });
  c.y = Math.max(y + 7, 64);

  // Medical snapshot.
  // P0-2: the legend only explains a red bar that is on the sheet.
  const anyAlert = folder.people.some((p) => isAlert(p.allergies) || isAlert(p.medication));
  const note = anyAlert ? "Red bar: a real allergy or medication" : "";
  const head = nl(c, "fridgeHeader");
  if (head) {
    // NL: read by responders, so Dutch first and larger, English after it (P2).
    rule(doc, X(c), f.right, c.y, "strong");
    text(doc, head.nl, X(c), c.y + 5.4, { face: "sansBold", size: 11, charSpace: 0.2 });
    setType(doc, "sansBold", 11);
    const after = X(c) + doc.getTextWidth(head.nl) + head.nl.length * 0.2 + 3;
    caps(doc, head.en, after, c.y + 5.4);
    if (note) text(doc, note, f.right, c.y + 5.4, { size: 8, color: COLOR.ink2, align: "right" });
    c.y += 8.4;
  } else blockHead(c, "Household medical snapshot", note);
  const w = W(c);
  // NL: "Geboortedatum" is wider than "Date of birth", so the name column gives way.
  const cols = c.market.id === "nl" ? [0, w * 0.22, w * 0.37, w * 0.46, w * 0.735] : [0, w * 0.25, w * 0.38, w * 0.47, w * 0.735];
  const colNl = [nl(c, "colName"), nl(c, "colDateOfBirth"), null, nl(c, "colAllergies"), nl(c, "colMedication")];
  if (c.market.id === "nl") {
    ["Name", "Date of birth", "Blood", "Allergies", "Medication & dose"].forEach((h, i) => {
      const d = colNl[i];
      if (d) {
        text(doc, d.nl, X(c) + cols[i], c.y + 1.6, { face: "sansSemi", size: 9 });
        text(doc, d.en, X(c) + cols[i], c.y + 5.2, { size: 8, color: COLOR.ink2 });
      } else caps(doc, h, X(c) + cols[i], c.y + 1.6);
    });
    c.y += 7.2;
  } else {
    ["Name", "Date of birth", "Blood", "Allergies", "Medication & dose"].forEach((h, i) => caps(doc, h, X(c) + cols[i], c.y + 1.6));
    c.y += 3.6;
  }
  rule(doc, X(c), f.right, c.y);
  // P0-1: one row per person in the household, named or "Person N", then a visitor row.
  const people = [...folder.people.map((p, i) => ({ p, i })), null];
  for (const row of people) {
    const p = row?.p;
    const base = c.y + 5.6;
    const aw = cols[4] - cols[3];
    const mw = w - cols[4];
    const h = p ? Math.max(lh(9), alertCell(c, p.allergies, 0, 0, aw, false), alertCell(c, p.medication, 0, 0, mw, false)) + 4.4 : lh(9) + 4.4;
    ensure(c, h + 1);
    if (p) {
      text(doc, wrap(doc, p.name.trim() || `Person ${row.i + 1}`, cols[1] - 3, "sansSemi", 9.5)[0], X(c), base, { face: "sansSemi", size: 9.5, color: p.name.trim() ? COLOR.ink : COLOR.ink2 });
      text(doc, p.dateOfBirth || "____-__-__", X(c) + cols[1], base, { face: "mono", size: 8.2, color: p.dateOfBirth ? COLOR.ink : COLOR.ink2 });
      text(doc, p.bloodType || "___", X(c) + cols[2], base, { face: "monoBold", size: 9, color: p.bloodType ? COLOR.ink : COLOR.ink2 });
      alertCell(c, p.allergies, X(c) + cols[3], base, aw);
      alertCell(c, p.medication, X(c) + cols[4], base, mw);
    } else {
      text(doc, "Visitor / other:", X(c), base, { size: 8.6, color: COLOR.ink2 });
      [1, 2, 3, 4].forEach((i) => penLine(doc, X(c) + cols[i], base + 0.4, (i === 4 ? w : cols[i + 1]) - cols[i] - 3));
    }
    c.y += h + 1.2;
    rule(doc, X(c), f.right, c.y);
  }
  c.y += 6;

  // Call first.
  const gap = 10;
  const half = (W(c) - gap) / 2;
  const callH = 44;
  ensure(c, callH);
  blockHead(c, "Call first");
  const top = c.y;
  const away = folder.outOfAreaContact;
  caps(doc, "Out-of-area contact", X(c), top + 2);
  if (away.name.trim() || away.phone.trim()) {
    text(doc, wrap(doc, away.name.trim() || "—", half - 34, "sansBold", 11)[0], X(c), top + 7.6, { face: "sansBold", size: 11 });
    text(doc, away.phone.trim(), X(c) + half, top + 7.6, { face: "monoBold", size: 11, align: "right" });
    if (away.relation.trim()) text(doc, wrap(doc, away.relation.trim(), half, "sans", 8)[0], X(c), top + 11.8, { size: 8, color: COLOR.ink2 });
  } else {
    penLine(doc, X(c), top + 8, half);
  }
  let ly = top + 17.6;
  caps(doc, "Nearby", X(c), ly);
  ly += 5.4;
  const locals = folder.localContacts.filter((k) => k.name.trim() && k.phone.trim()).slice(0, 3);
  for (const k of locals) {
    const label = [k.name.trim(), k.relation.trim().split(",")[0]].filter(Boolean).join(", ");
    text(doc, wrap(doc, label, half - 34, "sans", 8.6)[0], X(c), ly, { size: 8.6 });
    text(doc, k.phone.trim(), X(c) + half, ly, { face: "mono", size: 8.6, align: "right" });
    ly += 5.4;
  }
  for (let k = locals.length; k < 3; k++) {
    if (k > locals.length) ly += PEN - 5.4;
    penLine(doc, X(c), ly + 0.4, half);
    ly += 5.4;
  }
  const rx = X(c) + half + gap;
  vline(doc, rx - gap / 2, top, top + callH - 10);
  let ry = top + 2;
  for (const label of ["Nearest ER / urgent care", c.cap.hasChildren ? "Who picks up the kids" : "Family doctor", "Alarm code location (never the code itself)"]) {
    caps(doc, label, rx, ry);
    penLine(doc, rx, ry + 6, half);
    ry += 11;
  }
  c.y = Math.max(ly, ry) + 1;

  // Pets & house.
  const pets = petsOf(c);
  ensure(c, 44 + Math.max(0, pets.length - 1) * 5.4);
  blockHead(c, pets.length ? "Pets & house quick card" : "House quick card");
  const ptop = c.y;
  let py = ptop + 2;
  if (pets.length) {
    // One line per animal: "Dog: Bram". A pen line only where no name was typed.
    caps(doc, "Animals", X(c), py);
    for (const pet of pets) {
      const head = `${pet.species || "Pet"}:`;
      doc.setFont("FolderSans", "normal");
      doc.setFontSize(8.6);
      const headW = doc.getTextWidth(head);
      if (pet.name) {
        text(doc, `${head} ${wrap(doc, pet.name, half - headW - 2, "sansSemi", 8.6)[0]}`, X(c), py + 5.4, { size: 8.6 });
      } else {
        text(doc, head, X(c), py + 5.4, { size: 8.6 });
        penLine(doc, X(c) + headW + 2, py + 5.8, half - headW - 2);
      }
      py += 5.4;
    }
    py += 5.6;
    for (const label of ["Vet (name & phone)", "Food, medication & walks"]) {
      caps(doc, label, X(c), py);
      penLine(doc, X(c), py + 6, half);
      py += 11;
    }
  } else {
    for (const label of ["Spare key with", "Who to call for the house"]) {
      caps(doc, label, X(c), py);
      penLine(doc, X(c), py + 6, half);
      py += 11;
    }
  }
  vline(doc, rx - gap / 2, ptop, ptop + 32);
  const house = folder.house;
  let hy = ptop + 2;
  for (const [label, value] of [
    ["Water shut-off", house.water],
    ...(c.cap.hasGas ? ([["Gas shut-off (only if you smell gas)", house.gas]] as const) : []),
    [word(market, "fuseBox"), house.fuseBox],
  ] as [string, string][]) {
    caps(doc, label, rx, hy);
    if (value.trim()) {
      const lines = wrap(doc, value.trim(), half, "sans", 8.4).slice(0, 2);
      text(doc, lines, rx, hy + 4.6, { size: 8.4 });
      hy += 4.6 + (lines.length - 1) * lh(8.4) + 5.4;
    } else {
      penLine(doc, rx, hy + 6, half);
      hy += 11;
    }
  }
  c.y = Math.max(py, hy);

  notesFill(c, f.bottom, "For whoever is stepping in: routines, bedtimes, house rules");
}

// ---- bonus 2: cut-out kit & evacuation sign -------------------------------------

const CARD_W = 54;
const CARD_H = 85.6;

/** "Penicillin, Levothyroxine 75 mcg": one person's real alerts, short, for their ICE card. */
function personAlerts(p: Person | null): string {
  if (!p) return "";
  return [p.allergies, p.medication]
    .filter((v) => isAlert(v))
    .map((v) => v.trim().split(/[(;]/)[0].trim())
    .join(" · ");
}

/**
 * A credit-card size ICE card, upright: 54 × 85.6 mm (ISO ID-1). P0-5: each
 * card names its holder; `person` null is a spare card with lines for a
 * name, for a visitor or a relative.
 */
const CARD_LOG = new WeakMap<jsPDF, { page: number; x: number; y: number; w: number; h: number; marks: number }[]>();

/** Every ICE card drawn, with its crop marks, so tests can measure them (P2). */
export function cardRects(doc: jsPDF) {
  return CARD_LOG.get(doc) ?? [];
}

/** Crop marks: 3 mm lines outside each corner, 1 mm clear of the cut line. Returns how many were drawn. */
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

function iceCard(c: Ctx, x: number, y: number, person: Person | null, index: number) {
  const { doc, input } = c;
  const marks = cropMarks(doc, x, y, CARD_W, CARD_H);
  const log = CARD_LOG.get(doc) ?? [];
  log.push({ page: doc.getCurrentPageInfo().pageNumber, x, y, w: CARD_W, h: CARD_H, marks });
  CARD_LOG.set(doc, log);
  const away = input.folder.outOfAreaContact;
  const meet = input.folder.plans.stay.meetingPoint.trim() || input.folder.plans.leave.meetingPoint.trim();
  const alerts = personAlerts(person);
  const ix = x + 4;
  const iw = CARD_W - 8;
  dashedBox(doc, x, y, CARD_W, CARD_H);
  fill(doc, COLOR.red);
  doc.rect(x, y, CARD_W, 1.4, "F");
  caps(doc, "ICE · Emergency card", ix, y + 6.4, { color: COLOR.ink, size: 8 });

  // NL (P2): Dutch labels first, English after them or on the next line. `o` is how far that pushes
  // the rest of the card down; the room between the alerts and the emergency number absorbs it.
  let o = 0;
  const label = (d: BilingualString | null, en: string, baseline: number) => {
    if (!d) {
      caps(doc, en, ix, baseline, { size: 8 });
      return;
    }
    text(doc, d.nl, ix, baseline, { face: "sansSemi", size: 8.6 });
    setType(doc, "sansSemi", 8.6);
    const nlW = doc.getTextWidth(d.nl);
    setType(doc, "sans", 8);
    if (nlW + 2 + doc.getTextWidth(d.en) <= iw) text(doc, d.en, ix + iw, baseline, { size: 8, color: COLOR.ink2, align: "right" });
    else {
      text(doc, d.en, ix, baseline + 3.4, { size: 8, color: COLOR.ink2 });
      o += 3.4;
    }
  };

  const name = person?.name.trim() ?? "";
  if (name) {
    text(doc, wrap(doc, name, iw, "sansBold", 9)[0], ix, y + 11.4, { face: "sansBold", size: 9 });
  } else if (nl(c, "colName")) {
    text(doc, `${NL.colName.nl} / ${NL.colName.en}`, ix, y + 11.4, { size: 8, color: COLOR.ink2 });
    penLine(doc, ix + 18, y + 11.6, iw - 18, { onCard: true });
  } else {
    caps(doc, "Name", ix, y + 11.4, { size: 8 });
    penLine(doc, ix + 9, y + 11.6, iw - 9, { onCard: true });
  }
  const dob = person?.dateOfBirth ?? "";
  if (nl(c, "colDateOfBirth")) {
    text(doc, `${NL.colDateOfBirth.nl} / DOB`, ix, y + 15.4, { size: 8, color: COLOR.ink2 });
    text(doc, dob || "____-__-__", ix + iw, y + 15.4, { face: "mono", size: 8, color: dob ? COLOR.ink : COLOR.ink2, align: "right" });
  } else text(doc, `DOB ${dob || "____-__-__"}`, ix, y + 15.4, { face: "mono", size: 8, color: dob ? COLOR.ink : COLOR.ink2 });
  rule(doc, ix, ix + iw, y + 17.4);

  label(nl(c, "iceContact"), "Call first (out of area)", y + 21.6);
  setType(doc, "monoBold", 8);
  const phoneW = doc.getTextWidth(away.phone.trim());
  setType(doc, "sansSemi", 8);
  const oneLine = o > 0 && doc.getTextWidth(away.name.trim()) + 3 + phoneW <= iw;
  if (oneLine) {
    // NL: the English label took a line; name and phone share one to give it back.
    text(doc, away.name.trim(), ix, y + o + 25.4, { face: "sansSemi", size: 8 });
    text(doc, away.phone.trim(), ix + iw, y + o + 25.4, { face: "monoBold", size: 8, align: "right" });
    o -= 3.8;
  } else if (away.name.trim() || away.phone.trim()) {
    text(doc, wrap(doc, away.name.trim() || "—", iw, "sansSemi", 8)[0], ix, y + o + 25.4, { face: "sansSemi", size: 8 });
    text(doc, away.phone.trim(), ix, y + o + 29.2, { face: "monoBold", size: 8 });
  } else {
    penLine(doc, ix, y + o + 25.6, iw, { onCard: true });
    penLine(doc, ix, y + o + 29.6, iw, { onCard: true });
  }
  caps(doc, "Meeting point", ix, y + o + 34.4, { size: 8 });
  if (meet) text(doc, wrap(doc, meet, iw, "sans", 8).slice(0, 2), ix, y + o + 38, { size: 8 });
  else {
    penLine(doc, ix, y + o + 38.4, iw, { onCard: true });
    penLine(doc, ix, y + o + 42.4, iw, { onCard: true });
  }
  if (c.market.id === "nl") {
    // Two spec strings, one per line: "Allergieën" and "Medicatie en dosering", English after each.
    label(NL.colAllergies, "Allergies", y + o + 46.4);
    label(NL.colMedication, "Medication & dose", y + o + 49.8);
    o += 1.8;
  } else caps(doc, "Allergies / medication", ix, y + 48.4, { size: 8 });
  if (alerts) {
    // As many lines as fit above the rule at 66 mm, up to four.
    const room = Math.max(1, Math.min(4, Math.floor((66 - 1.5 - (52 + o)) / lh(8)) + 1));
    const all = wrap(doc, alerts, iw - 4, "sansSemi", 8);
    const lines = all.length > room ? [...all.slice(0, room - 1), `${all[room - 1].replace(/\s*\S*$/, "")}…`] : all;
    fill(doc, COLOR.red);
    doc.rect(ix, y + o + 49.6, 0.8, lines.length * lh(8) + 0.2, "F");
    text(doc, "!", ix + 1.5, y + o + 52, { face: "sansBold", size: 8 });
    text(doc, lines, ix + 4, y + o + 52, { face: "sansSemi", size: 8 });
  } else if (person && (person.allergies.trim() || person.medication.trim())) {
    text(doc, "None known", ix, y + o + 52, { size: 8, color: COLOR.ink2 });
  } else {
    penLine(doc, ix, y + o + 52.4, iw, { onCard: true });
    penLine(doc, ix, y + o + 56.4, iw, { onCard: true });
  }
  rule(doc, ix, ix + iw, y + 66);
  caps(doc, "Emergency", ix, y + 70.2, { size: 8 });
  text(doc, c.emergency, ix, y + 76.6, { face: "monoBold", size: 15, color: COLOR.red });
  text(doc, String(index + 1), ix + iw, y + 76.6, { face: "mono", size: 8, color: COLOR.ink2, align: "right" });
  // Two lines of tip end clear of the card's bottom edge (85.6 mm).
  text(doc, wrap(doc, `Paramedic tip: tuck this directly behind your ID or ${word(c.market, "drivingLicences").replace(/s$/, "").toLowerCase()}.`, iw, "sans", 8), ix, y + 79.8, {
    size: 8,
    color: COLOR.ink2,
  });
}

/** What the front-door notice prints under its title, measured for a sign `w` mm wide. */
function doorContent(c: Ctx, w: number) {
  const { doc, input } = c;
  const iw = w - 14;
  const title = nl(c, "doorTitle");
  const out = [{ key: "doorPeopleOut" as const, en: "All people out" }, ...(c.cap.hasPets ? [{ key: "doorPetsOut" as const, en: "All pets out" }] : [])];
  const away = input.folder.outOfAreaContact;
  const dest = input.folder.plans.leave.destination.trim();
  const destLines = dest ? wrap(doc, dest, iw, "sansSemi", 10).slice(0, 2) : [];
  // A short destination goes on the label's own line.
  setType(doc, "sansSemi", 10);
  const destInline = !!dest && doc.getTextWidth(dest) <= iw - 26;
  const contactName = away.name.trim() ? wrap(doc, away.name.trim(), iw, "sansSemi", 10).slice(0, 1) : [];
  const phoneLines = away.phone.trim() ? wrap(doc, away.phone.trim(), iw, "monoBold", 11).slice(0, 2) : [];
  const contactLabel = nl(c, "doorEmergencyContact");
  const reachLabel = nl(c, "doorReachUs");
  const left = nl(c, "doorLeftSafely");
  const leftLines = wrap(doc, left?.nl ?? "We left safely. Please do not search the house for us.", iw, "sansSemi", 10);
  const enLines = left ? wrap(doc, left.en, iw, "sans", 9) : [];
  const heights = {
    out: out.reduce((sum, o) => sum + (nl(c, o.key) ? 12.6 : 9), 0) + 1,
    date: 9.5,
    // An empty or short destination sits on the label's own line.
    dest: destLines.length && !destInline ? 5.6 + destLines.length * lh(10) + 4 : 7.5,
    contact: 5.6 + (contactName.length || phoneLines.length ? contactName.length * lh(10) + phoneLines.length * lh(11) + 1 : PEN - 2) + 2,
    // "Reach us": a pen line on the label's own line.
    reach: 7.5,
    left: 1 + leftLines.length * lh(10) + enLines.length * lh(9) + 3,
  };
  const below = Object.values(heights).reduce((a, b) => a + b, 0);
  const titleBlock = (size: number) => size * 0.36 + (title ? 12 + 7.5 : 12);
  return { iw, title, out, dest, destLines, destInline, contactName, phoneLines, contactLabel, reachLabel, leftLines, enLines, heights, below, titleBlock };
}

const DOOR_TITLE_TOP = 15.6;
const DOOR_MIN_TITLE = 24;

/** The height the notice needs with its title at the smallest size and no lines for notes. */
function doorMinHeight(c: Ctx, w: number): number {
  const m = doorContent(c, w);
  return DOOR_TITLE_TOP + m.titleBlock(DOOR_MIN_TITLE) + m.below + 4;
}

function doorSign(c: Ctx, x: number, y: number, w: number, h: number) {
  const { doc } = c;
  dashedBox(doc, x, y, w, h, true);
  // Feedback 2026-12-16: 7 mm of paper inside the cut line on both sides; nothing is right-aligned
  // to the edge, long values wrap instead (a +351 or +31 number never reaches the dashed line).
  const ix = x + 7;
  const bottom = y + h - 4;
  const m = doorContent(c, w);
  const { iw, title } = m;
  // At 8 pt the label and the hint no longer share a line: the hint goes under it.
  caps(doc, "Front-door evacuation notice", ix, y + 8, { color: COLOR.ink });
  text(doc, "Tape to the door or a front window", ix, y + 11.6, { size: 8, color: COLOR.ink2 });

  // The big title: as large as fits the width (44 pt down to 24) and the height left,
  // so the title gives way before the "we left safely" sentence does.
  const big = title?.nl ?? "EVACUATED";
  const titleTop = y + DOOR_TITLE_TOP;
  let size = 44;
  doc.setFont("FolderSans", "bold");
  while (size > DOOR_MIN_TITLE && ((doc.setFontSize(size), doc.getTextWidth(big)) > iw || titleTop + m.titleBlock(size) + m.below > bottom)) size -= 1;
  text(doc, big, ix, titleTop + size * 0.36, { face: "sansBold", size, color: COLOR.red });
  let cy = titleTop + size * 0.36 + 12;
  if (title) {
    text(doc, title.en, ix, cy - 3, { face: "sansBold", size: 16, color: COLOR.red });
    cy += 7.5;
  }
  for (const { key, en } of m.out) {
    const d = nl(c, key);
    checkbox(doc, ix, cy, 5);
    text(doc, d?.nl ?? en, ix + 8, cy, { face: "sansSemi", size: 13 });
    if (d) {
      text(doc, d.en, ix + 8, cy + 4.2, { size: 9, color: COLOR.ink2 });
      cy += 3.6;
    }
    cy += 9;
  }
  cy += 1;
  caps(doc, "Date / time", ix, cy);
  text(doc, "____-__-__  at  __:__", ix + 26, cy, { face: "mono", size: 10 });
  cy += m.heights.date;

  /**
   * A label (Dutch first in the Netherlands, its English after it on the same line).
   * Returns where the label ends, for a value or a pen line on the same line.
   */
  const label = (bilingual: BilingualString | null, en: string): number => {
    caps(doc, bilingual?.nl ?? en, ix, cy, { color: COLOR.ink });
    let end = ix + textLog(doc)[textLog(doc).length - 1].width;
    if (bilingual) {
      text(doc, bilingual.en, end + 2, cy, { size: 8, color: COLOR.ink2 });
      end += 2 + textLog(doc)[textLog(doc).length - 1].width;
    }
    return end + 3;
  };
  const penAfter = (from: number, kind: FillableKind) => {
    penLine(doc, from, cy + 0.4, ix + iw - from);
    formField(c, kind, from, cy + 0.4, ix + iw - from);
  };

  // Where we went.
  if (m.destInline) {
    text(doc, m.dest, Math.max(label(null, "Destination"), ix + 24), cy, { face: "sansSemi", size: 10 });
    cy += 7.5;
  } else if (m.destLines.length) {
    label(null, "Destination");
    cy += 5.6;
    text(doc, m.destLines, ix, cy, { face: "sansSemi", size: 10 });
    cy += m.destLines.length * lh(10) + 4;
  } else {
    penAfter(label(null, "Destination"), "destination");
    cy += 7.5;
  }

  // Who to call: its own field, the name, then the phone on a line of its own.
  label(m.contactLabel, "Emergency contact / Phone");
  cy += 5.6;
  if (m.contactName.length || m.phoneLines.length) {
    if (m.contactName.length) {
      text(doc, m.contactName, ix, cy, { face: "sansSemi", size: 10 });
      cy += lh(10);
    }
    if (m.phoneLines.length) {
      text(doc, m.phoneLines, ix, cy + 0.6, { face: "monoBold", size: 11 });
      cy += m.phoneLines.length * lh(11);
    }
    cy += 1;
  } else {
    penLine(doc, ix, cy + 0.4, iw);
    formField(c, "contact", ix, cy + 0.4, iw);
    cy += PEN - 2;
  }
  cy += 2;

  // Optional: a direct number for the family, by hand.
  penAfter(label(m.reachLabel, "Reach us"), "phone");
  cy += 7.5;

  // Always printed: the sentence that stops rescuers searching the house.
  cy += 1;
  text(doc, m.leftLines, ix, cy, { face: "sansSemi", size: 10 });
  if (m.enLines.length) text(doc, m.enLines, ix, cy + m.leftLines.length * lh(10), { size: 9, color: COLOR.ink2 });
  cy += m.leftLines.length * lh(10) + m.enLines.length * lh(9) + 3;

  // Notes for rescuers, with as many lines as the frame still holds.
  cy += 6;
  if (cy + 10.8 + 0.4 < bottom) {
    caps(doc, "Notes for rescuers", ix, cy);
    text(doc, c.cap.hasPets ? "People or animals still inside, hazards" : "Anyone still inside, hazards", ix, cy + 3.8, { size: 8, color: COLOR.ink2 });
    cy += 10.8;
    for (; cy + 0.4 < bottom; cy += PEN) penLine(doc, ix, cy, iw);
  }
}

function binderLabels(c: Ctx, x: number, y: number, w: number, h: number) {
  const { doc } = c;
  caps(doc, "Binder spine & cover label", x, y - 2.4, { color: COLOR.ink });
  // Spine: a red strip, text running up.
  const sw = 16;
  dashedBox(doc, x, y, sw, h);
  fill(doc, COLOR.red);
  doc.rect(x + 1.5, y + 1.5, sw - 3, h - 3, "F");
  const spine = `THE RED FOLDER · ${c.household.toUpperCase()} · EMERGENCY`;
  let size = 11;
  doc.setFont("FolderSans", "bold");
  while (size > 6 && (doc.setFontSize(size), doc.getTextWidth(spine) + spine.length * 0.3) > h - 8) size -= 0.5;
  const tw = doc.getTextWidth(spine) + spine.length * 0.3;
  text(doc, spine, x + sw / 2 + size * 0.13, y + h / 2 + tw / 2, { face: "sansBold", size, color: COLOR.white, angle: 90, charSpace: 0.3 });

  // Cover label.
  const lx = x + sw + 5;
  const lw = w - sw - 5;
  const lh2 = Math.min(h, 62);
  dashedBox(doc, lx, y, lw, lh2);
  fill(doc, COLOR.red);
  doc.rect(lx + 1.5, y + 1.5, lw - 3, 9, "F");
  text(doc, "EMERGENCY", lx + lw / 2, y + 7.6, { face: "sansBold", size: 8.6, color: COLOR.white, align: "center", charSpace: 0.4 });
  text(doc, ["THE RED", "FOLDER"], lx + lw / 2, y + 18.4, { face: "sansBold", size: 12, align: "center" });
  text(doc, wrap(doc, c.household, lw - 6, "sans", 8).slice(0, 2), lx + lw / 2, y + 31, { size: 8, color: COLOR.ink2, align: "center" });
  rule(doc, lx + 4, lx + lw - 4, y + 39);
  // Centred, and on two lines when the label is too narrow for one.
  setType(doc, "sansSemi", 8);
  const grabW = (t: string) => doc.getTextWidth(t) + (t.length - 1) * 0.22;
  if (grabW("GRAB THIS FIRST") <= lw - 4) caps(doc, "Grab this first", lx + lw / 2 - grabW("GRAB THIS FIRST") / 2, y + 44.4, { color: COLOR.ink });
  else {
    caps(doc, "Grab this", lx + lw / 2 - grabW("GRAB THIS") / 2, y + 42.6, { color: COLOR.ink });
    caps(doc, "first", lx + lw / 2 - grabW("FIRST") / 2, y + 46.2, { color: COLOR.ink });
  }
  text(doc, c.emergency, lx + lw / 2, y + 54, { face: "monoBold", size: 14, color: COLOR.red, align: "center" });
  if (h - lh2 > 20) {
    text(doc, wrap(doc, "Slide the strip into the binder spine and stick the label on the cover. Any ring binder will do.", lw, "sans", 8), lx, y + lh2 + 6, {
      size: 8,
      color: COLOR.ink2,
    });
  }
}

/**
 * The cut-out kit (P0-5): one ICE card per person, at least three, three to
 * a row. Up to three cards share the page with the door sign and the binder
 * labels; more go on their own page, two rows each, and the door sign
 * follows on the next.
 */
function pageEight(c: Ctx) {
  const { doc, f, input } = c;
  const people = input.folder.people;
  const count = Math.ceil(Math.max(3, people.length) / 3) * 3;
  const cards = Array.from({ length: count }, (_, i) => people[i] ?? null);
  const gap = (W(c) - 3 * CARD_W) / 2;
  const title = c.cap.hasChildren ? "Wallet & school-bag ICE cards · one per person" : "Wallet ICE cards · one per person";

  doc.addPage();
  c.section = CUT_OUT;
  runningHeader(c, false);
  c.y = sectionHead(c, 22);
  const rowsHere = count <= 3 ? 1 : 2;
  let next = 0;
  let first = true;
  while (next < count) {
    if (!first) {
      doc.addPage();
      runningHeader(c, true);
      c.y = 22;
    }
    caps(doc, title, X(c), c.y + 1, { color: COLOR.ink });
    text(doc, "Cut along the dashed lines", f.right, c.y + 1, { size: 8, color: COLOR.ink2, align: "right" });
    let top = c.y + 8;
    for (let r = 0; r < rowsHere && next < count; r++) {
      for (let k = 0; k < 3; k++, next++) iceCard(c, X(c) + k * (CARD_W + gap), top, cards[next], next);
      top += CARD_H + 10; // room for the crop marks of both rows
    }
    c.y = top + 4;
    first = false;
  }

  // Wide enough that the Dutch "we left safely" sentence stays on one line at 10 pt.
  const signW = W(c) * 0.66;
  // The notice moves to a page of its own when the cards leave too little room for all of it
  // (feedback 2026-12-16: the "we left safely" sentence must never be dropped).
  if (count > 3 || f.bottom - c.y - 2 < doorMinHeight(c, signW)) {
    doc.addPage();
    runningHeader(c, true);
    c.y = 25;
  }
  const h = Math.min(f.bottom - c.y - 2, 175);
  doorSign(c, X(c), c.y, signW, h);
  binderLabels(c, X(c) + signW + 8, c.y + 3, W(c) - signW - 8, h - 3);
  c.y = f.bottom;
}

// ---- bonus 3 and 4, Netherlands: Dutch for an emergency ---------------------------

/** Dutch, large, then the English under it, in a column of width `w`. Returns the next baseline. */
function phraseList(c: Ctx, phrases: readonly BilingualString[], x: number, y: number, w: number): number {
  for (const s of phrases) {
    text(c.doc, s.nl, x, y, { face: "sansSemi", size: 10.5 });
    text(c.doc, s.en, x, y + 4.4, { size: 8.6, color: COLOR.ink2 });
    rule(c.doc, x, x + w, y + 6.4);
    y += 11.2;
  }
  return y;
}

/** B3: what an NL-Alert or a neighbour says, and what to say to 112. */
function dutchSheet(c: Ctx) {
  const { doc, f } = c;
  newSection(c, DUTCH);
  const gap = 10;
  const half = (W(c) - gap) / 2;
  const rx = X(c) + half + gap;
  const note = "NL-Alerts are written in Dutch, sometimes with a line of English. The wording varies: these are common phrases with our translation, not official text.";
  const lines = wrap(doc, note, W(c), "sans", 8.6);
  text(doc, lines, X(c), c.y, { size: 8.6, color: COLOR.ink2 });
  c.y += lines.length * lh(8.6) + 3;

  const top = c.y;
  rule(doc, X(c), X(c) + half, top, "strong");
  caps(doc, "If the alert says", X(c), top + 4.8, { color: COLOR.ink });
  let y = phraseList(c, ALERT_PHRASES, X(c), top + 11.4, half);
  y += 1;
  rule(doc, X(c), X(c) + half, y - 4, "strong");
  caps(doc, "Words to know", X(c), y + 0.8, { color: COLOR.ink });
  y += 7;
  for (const s of ALERT_WORDS) {
    text(doc, s.nl, X(c), y, { face: "sansSemi", size: 9.5 });
    text(doc, s.en, X(c) + half, y, { size: 8.6, color: COLOR.ink2, align: "right" });
    rule(doc, X(c), X(c) + half, y + 2);
    y += 6.2;
  }

  // Calling 112, with this home's own address to read out.
  fill(doc, COLOR.red);
  doc.rect(rx, top, half, 1, "F");
  text(doc, `Calling ${c.emergency}`, rx, top + 8, { face: "sansBold", size: 13 });
  text(doc, "Ask for English first. If that fails, read these out.", rx, top + 13, { size: 8.6, color: COLOR.ink2 });
  let ry = phraseList(c, [CALL_FIRST], rx, top + 20.5, half);
  caps(doc, "They will ask", rx, ry - 0.6, { color: COLOR.ink });
  text(doc, CALL_ASKED.nl, rx, ry + 4.6, { face: "sansSemi", size: 9 });
  text(doc, CALL_ASKED.en, rx, ry + 8.8, { size: 8.6, color: COLOR.ink2 });
  rule(doc, rx, rx + half, ry + 10.8);
  ry += 16;
  text(doc, CALL_ADDRESS.nl, rx, ry, { face: "sansSemi", size: 10.5 });
  text(doc, CALL_ADDRESS.en, rx + half, ry, { size: 8.6, color: COLOR.ink2, align: "right" });
  if (c.input.folder.homeAddress.trim()) {
    const address = fitAddress(c, half, [12, 11, 10, 9]);
    text(doc, address.lines, rx, ry + 6.4, { face: "sansBold", size: address.size });
    ry += 6.4 + address.lines.length * lh(address.size);
  } else {
    penLine(doc, rx, ry + PEN, half);
    penLine(doc, rx, ry + 2 * PEN, half);
    ry += 2 * PEN + 4;
  }
  text(doc, "Not at home? Give the address where you are.", rx, ry, { size: 8.6, color: COLOR.ink2 });
  ry += 7.5;
  ry = phraseList(c, CALL_PHRASES, rx, ry, half) + 1;
  rule(doc, rx, f.right, ry - 4, "strong");
  caps(doc, "Asking a neighbour", rx, ry + 0.8, { color: COLOR.ink });
  phraseList(c, NEIGHBOUR_PHRASES, rx, ry + 7.6, half);
  c.y = f.bottom;
}

/** B4: the 72-hour list by shop, with the Dutch name on the shelf first. */
function shoppingSheet(c: Ctx) {
  const { doc, f, cap, market } = c;
  newSection(c, SHOPPING);
  text(doc, `For ${composition(c.input.check, petsOf(c))}. Dutch name first, as on the shelf. Foods are our suggestions.`, X(c), c.y, { size: 8.6, color: COLOR.ink2 });
  // A blank folder has no answer about pets yet: keep the line, and say so.
  const petsUnknown = !c.input.check.pets.length;
  const needed = (i: ShopItem) => (i.when === "baby" ? cap.babySupplies : i.when === "pets" ? cap.hasPets || petsUnknown : i.when === "medication" ? cap.hasMedication : true);
  const cash = market.cashAdvice ? `€${market.cashAdvice.perAdult * cap.adults + market.cashAdvice.perChild * cap.children}` : "";
  const amounts = { water: `${waterTotal(cap.people, market)} ${market.water.unit}`, meals: `${cap.people * MEALS_PER_PERSON_PER_DAY * DAYS} meals`, cash };
  const gap = 10;
  const half = (W(c) - gap) / 2;
  const top = c.y + 6;
  const column = (shops: typeof SHOPS, x: number) => {
    let y = top;
    for (const { shop, items } of shops) {
      rule(doc, x, x + half, y, "strong");
      text(doc, shop.nl, x, y + 6, { face: "sansBold", size: 12 });
      text(doc, shop.en, x + half, y + 6, { size: 8.6, color: COLOR.ink2, align: "right" });
      y += 13.4;
      for (const it of items.filter(needed)) {
        checkbox(doc, x, y);
        text(doc, it.nl, x + 5.5, y, { face: "sansSemi", size: 10 });
        if (it.amount) text(doc, amounts[it.amount], x + half, y, { face: "monoBold", size: 10, align: "right" });
        text(doc, it.when === "pets" && petsUnknown ? `${it.en}, if you have pets` : it.en, x + 5.5, y + 4, { size: 8.4, color: COLOR.ink2 });
        rule(doc, x, x + half, y + 6);
        y += 10.4;
      }
      y += 2;
    }
    return y;
  };
  const left = column(SHOPS.slice(0, 1), X(c));
  const right = column(SHOPS.slice(1), X(c) + half + gap);
  rule(doc, X(c), X(c) + half, left, "strong");
  caps(doc, "Ask in the shop", X(c), left + 4.8, { color: COLOR.ink });
  phraseList(c, SHOP_PHRASES, X(c), left + 11.4, half);
  c.y = Math.min(Math.max(left + 34, right), f.bottom);
}

// ---- build ------------------------------------------------------------------------

/**
 * `fillable` (default on): empty lines for names, phone numbers, meeting
 * points, routes and the house shut-offs become PDF form fields (P2). Never
 * allergies, medication, health, documents or accounts: those stay pen only.
 */
export function buildRedFolderPdf(input: RedFolderInput, options: { compress?: boolean; fillable?: boolean } = {}): jsPDF {
  return build(input, options).doc;
}

export interface BuildOptions {
  compress?: boolean;
  fillable?: boolean;
  /**
   * /preview only: a diagonal "PREVIEW" mark across every page, drawn last.
   * The PDF the buyer downloads (lazy.ts, buildRedFolderBlob) never sets it.
   */
  previewWatermark?: boolean;
}

/** The mark /preview draws across every page. */
export const PREVIEW_WATERMARK = "PREVIEW · PAY TO DOWNLOAD CLEAN PRINT PDF";

function build(input: RedFolderInput, options: BuildOptions & { record?: boolean } = {}) {
  const market = input.market ?? MARKETS.nl;
  const doc = new jsPDF({ unit: "mm", format: market.pdfFormat, compress: options.compress ?? true });
  registerFonts(doc);
  const recorder = options.record ? recordDrawing(doc) : null;
  const household = householdName(input.folder.people[0]?.name ?? "");
  doc.setProperties({ title: `The Red Folder · ${household}`, creator: "am-i-ready.com" });
  const c: Ctx = {
    doc,
    f: frameOf(doc),
    input,
    market,
    cap: householdCapabilities(input.check, input.folder, market.id, input.updatedAt),
    household,
    emergency: emergencyNumber(input.check.country),
    fillable: options.fillable ?? true,
    fields: new Map(),
    region: market.id === "nl" ? regionForPostcode(input.folder.postcode ?? "") : null,
    section: 0,
    y: 0,
    pages: [],
    later: [],
    preview: !!options.previewWatermark,
    overMark: new Map(),
    recorder,
  };
  cover(c);
  startHere(c);
  pageOne(c);
  pageTwo(c);
  pageThree(c);
  pageFour(c);
  pageFive(c);
  pageSix(c);
  modules(c);
  pageSeven(c);
  pageEight(c);
  if (market.id === "nl") {
    dutchSheet(c);
    shoppingSheet(c);
  }
  appendix(c);
  pageLabels(c);
  for (const draw of c.later) draw();
  footers(c);
  if (options.previewWatermark) watermark(c);
  return { doc, c, recording: recorder?.finish() ?? null };
}

/** Light grey, diagonal, twice per page: readable, and in the way of a clean print. */
function watermark(c: Ctx) {
  const { doc, f } = c;
  for (let page = 1; page <= doc.getNumberOfPages(); page++) {
    doc.setPage(page);
    // /preview paints what follows over its blurred lower part (paintPage.ts).
    c.recorder?.overlay();
    for (const at of [0.36, 0.74]) {
      text(doc, PREVIEW_WATERMARK, f.width / 2 - 70, f.height * at + 40, { face: "sansBold", size: 17, color: [176, 176, 182], angle: 35, charSpace: 0.6 });
    }
    for (const draw of c.overMark.get(page) ?? []) draw();
  }
}

// ---- the page plan (/preview) -------------------------------------------------------

export type PlannedKind = "cover" | "start" | "core" | "modules" | "fridge" | "cutout" | "dutch" | "shopping" | "appendix";

export interface PlannedPage {
  /** 1-based, as printed. */
  n: number;
  kind: PlannedKind;
  /** "01" … "07", "B1" … "B4", "A" (document copies) or "" for the cover. */
  badge: string;
  title: string;
  continued: boolean;
}

export interface PagePlan {
  pages: PlannedPage[];
  /** Pages of the six core sections, continuations included. */
  corePages: number;
  /** Section 07's title ("Children & pets"), or "" when the household needs no module. */
  modules: string;
  iceCards: number;
  /** Document copies printed in the appendix (two per page). */
  copies: number;
}

function planOf(c: Ctx): PagePlan {
  const pages = c.pages.map((m, i): PlannedPage => {
    const section = m?.section ?? COVER;
    const kind: PlannedKind =
      section === COVER ? "cover" : section === START ? "start" : section === MODULES ? "modules" : section === FRIDGE ? "fridge" : section === CUT_OUT ? "cutout" : section === DUTCH ? "dutch" : section === SHOPPING ? "shopping" : section === APPENDIX ? "appendix" : "core";
    const t = section === COVER ? { badge: "", title: "Cover" } : sectionTitle(c, section);
    return { n: i + 1, kind, badge: t.badge, title: t.title, continued: !!m?.continued };
  });
  return { pages, corePages: pages.filter((p) => p.kind === "core").length, modules: modulesTitle(c), iceCards: cardRects(c.doc).length, copies: copiesOf(c).length };
}

/** This household's real pages, as the PDF lays them out (built here and thrown away). */
export function planPages(input: RedFolderInput): PagePlan {
  return planOf(build(input, { compress: false, fillable: false }).c);
}

/**
 * /preview: the household's real pages as drawing operations, with the
 * PREVIEW mark, and their plan. Nothing here can be saved as a PDF.
 */
export function buildRedFolderPreview(input: RedFolderInput): { recording: Recording; plan: PagePlan } {
  const { c, recording } = build(input, { compress: false, fillable: false, previewWatermark: true, record: true });
  return { recording: recording!, plan: planOf(c) };
}
