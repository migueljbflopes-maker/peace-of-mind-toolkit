import type { HouseholdCheck, Pet } from "../householdCheck";
import type { Market } from "../markets/types";

/**
 * Words and fixed content of the printed Red Folder (docs/PDF_DESIGN_SPEC.md).
 * Everything here is the same for every household; what changes by market
 * comes from src/funnel/markets.
 */

/** The six core pages, in the Board's order: full title, and the short name for headers. */
export const SECTIONS = [
  { title: "Household & medical", short: "Household" },
  { title: "Emergency contacts", short: "Contacts" },
  { title: "Plan A, Plan B & crisis protocols", short: "Plans" },
  { title: "72-hour supply list", short: "Supplies" },
  { title: "Documents & accounts index", short: "Documents" },
  { title: "House utilities & phone SOS", short: "House" },
] as const;

export const SECTION_TITLES = SECTIONS.map((s) => s.title);

/** The two bonus sheets after the six core pages (C9d). */
export const BONUS_SHEETS = [
  { title: "Fridge & babysitter 1-pager", short: "Fridge sheet" },
  { title: "Cut-out kit & evacuation sign", short: "Cut-out kit" },
] as const;

export const BONUS_TITLES = BONUS_SHEETS.map((s) => s.title);

/** Red Folder v2: the page after the cover, the ten things to fill in first. */
export const START_HERE = { title: "Start here: 20 minutes", short: "Start here" } as const;

/** Every page of the printed kit, in order: six core pages, then the two bonus sheets. */
export const ALL_PAGE_TITLES = [...SECTION_TITLES, ...BONUS_TITLES];

/** Words that differ between British and American English on paper. */
const WORDS = {
  nappies: { uk: "nappies", us: "diapers" },
  drivingLicences: { uk: "Driving licences", us: "Driver's licenses" },
  residence: { uk: "Residence permits, birth certificates", us: "Birth certificates, green cards" },
  rental: { uk: "Deed or rental contract", us: "Deed or lease" },
  homeInsurance: { uk: "Home & contents insurance", us: "Homeowners or renters insurance" },
  doctor: { uk: "GP / Doctor", us: "Doctor / Pediatrician" },
  powerCut: { uk: "Power cut", us: "Power outage" },
  fuseBox: { uk: "Fuse box / breaker", us: "Breaker panel / fuse box" },
  smallCash: { uk: "Cash in small notes and coins", us: "Cash in small bills and coins" },
} as const;

export type Word = keyof typeof WORDS;

/** The market's word for `key`: "nappies" in NL and the UK, "diapers" in the US. */
export function word(market: Pick<Market, "spelling">, key: Word): string {
  return WORDS[key][market.spelling];
}

/** Emergency number to print, by country (EU and most of Europe: 112). */
export function emergencyNumber(country: string): string {
  switch (country) {
    case "US":
    case "CA":
      return "911";
    case "AU":
      return "000";
    case "NZ":
      return "111";
    case "GB":
      return "999";
    default:
      return "112";
  }
}

const PARTICLES = new Set(["de", "der", "den", "van", "ten", "ter", "te", "'t", "het", "von", "zu", "da", "das", "do", "dos", "di", "du", "la", "le", "del"]);

/**
 * "The Jansen household", from the first person's last name, keeping
 * lowercase name particles ("Anna de Boer" → "The de Boer household").
 */
export function householdName(firstPersonName: string): string {
  const parts = firstPersonName.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return "Our household";
  let start = parts.length - 1;
  while (start > 1 && PARTICLES.has(parts[start - 1])) start--;
  return `The ${parts.slice(start).join(" ")} household`;
}

/** "15 December 2026", for screens. */
export function formatDate(date: Date): string {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

/** yyyy-mm-dd → "2 March 1984". */
export function formatBirthDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return "";
  return formatDate(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])));
}

/** 2026-12-15: the one date format on paper, read the same in every market. */
export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** The same day six months later (clamped to the month's end). */
export function nextReview(date: Date): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 6, 1));
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(date.getUTCDate(), last));
  return d;
}

/**
 * Whether an allergy or medication entry is a real alert. "None", "None
 * known", "n/a" and empty are not: they print in grey so a paramedic's eye
 * goes to the entries that matter.
 */
export function isAlert(value: string): boolean {
  const v = value.trim().toLowerCase().replace(/[.\s]+$/, "");
  return v !== "" && !/^(none( known)?|no( known)?( allergies| medication)?|nil|n\/?a|-+)$/.test(v);
}

/** "Eva: Penicillin, Levothyroxine 75 mcg · Sanne: Peanuts": the real alerts, for ICE cards. */
export function alertSummary(people: { name: string; allergies: string; medication: string }[]): string {
  return people
    .map((p) => {
      const first = p.name.trim().split(/\s+/)[0];
      const items = [p.allergies, p.medication].filter((v) => isAlert(v)).map((v) => v.trim().split(/[(,;]/)[0].trim());
      return first && items.length ? `${first}: ${items.join(", ")}` : "";
    })
    .filter(Boolean)
    .join(" · ");
}

const PET_WORDS: Record<Exclude<Pet, "none">, string> = { dog: "Dog", cat: "Cat", other: "Pets" };

/** "2 Adults · 2 Kids · Dog" */
export function composition(check: HouseholdCheck): string {
  const adults = check.adults ?? 0;
  const kids = check.children ?? 0;
  const parts = [`${adults} ${adults === 1 ? "Adult" : "Adults"}`];
  if (kids) parts.push(`${kids} ${kids === 1 ? "Kid" : "Kids"}`);
  for (const pet of check.pets) if (pet !== "none") parts.push(PET_WORDS[pet]);
  return parts.join(" · ");
}

/** Page 2: services to write in by hand, unless a local contact already covers one. `word` roles change by market. */
export const CONTACT_PRESETS = [
  { role: "GP / Doctor", word: "doctor", match: /\b(gp|doctor|dr\.?|physician|pediatrician)\b/i },
  { role: "Pharmacy", match: /pharmac|chemist/i },
  { role: "School / Childcare", match: /school|childcare|nursery|daycare/i, children: true },
  { role: "Insurance, 24h line", match: /insur/i },
  { role: "Bank, card-block line", match: /\bbank\b|card/i },
  { role: "Spare-key holder nearby", match: /neighbou?r|spare key/i },
] as const;

/** Page 3, left: the first minutes when told to leave. Pets are named only when there are any. */
export function firstFiveMinutes(hasPets: boolean): string[] {
  return [
    hasPets ? "Account for everyone, and the pets." : "Account for everyone.",
    "Grab this folder, the go-bag, medication, keys and chargers.",
    "Shut off utilities only if told to (section 06).",
    "Lock up. If you split up, leave a note where it can be seen.",
    "Text your out-of-area contact where you are going.",
  ];
}

/** Page 3, right: what most people get wrong. `ventilation` and `alerts` come from the market. */
export function shelterRules(market: Market) {
  return [
    {
      title: word(market, "powerCut"),
      text:
        "Keep the fridge and freezer shut: about 4 hours for the fridge, 24 to 48 hours for a full freezer. " +
        "Unplug sensitive appliances. Never use a barbecue, charcoal or camping stove indoors: carbon monoxide kills.",
    },
    {
      title: "Smoke or chemical alert",
      text: `Go in, close windows and doors, switch off ${market.ventilation}. Follow ${market.alertSystem} and a battery radio.`,
    },
    {
      // P0-6: Airplane mode would block the public alert (spec source: Radar on NL-Alert).
      title: "Phone battery",
      text: `Keep one phone on in Low Power mode so ${market.alertSystem} still ${/s$/.test(market.alertSystem) ? "arrive" : "arrives"}. Switch the other phones off and rotate.`,
    },
  ];
}

/** Page 4: the five groups of the checklist. The fifth names pets only when there are any. */
export function supplyGroups(hasPets: boolean): string[] {
  return ["Water & food", "Power, light & radio", "Medical & hygiene", "Tools, warmth & keys", hasPets ? "Pets & special needs" : "Special needs"];
}

/** Which group each kit item id from the markets goes in. */
export const SUPPLY_GROUP_OF: Record<string, number> = {
  water: 0,
  food: 0,
  cash: 0,
  "can-opener": 0,
  light: 1,
  radio: 1,
  "power-bank": 1,
  phone: 1,
  candles: 1,
  "first-aid": 2,
  hygiene: 2,
  mask: 2,
  medication: 4,
  sanitation: 2,
  tools: 3,
  blankets: 3,
  keys: 3,
  whistle: 3,
  papers: 3,
  numbers: 3,
  maps: 3,
  pets: 4,
};

/** Items that go off: these lines get an expiry date column. */
export const PERISHABLE = new Set(["water", "food", "light", "medication", "pets", "first-aid"]);

/** Our practical additions to every market's official list (marked * on paper). */
export const PRACTICAL_EXTRAS = [
  { id: "cash", item: "Some cash in small denominations" },
  { id: "can-opener", item: "A manual can opener" },
  { id: "blankets", item: "Blankets or sleeping bags" },
  { id: "sanitation", item: "Strong plastic bags and ties, for a toilet if the water is off" },
] as const;

/** Page 5: the index of documents, in three groups, in the market's spelling. */
export function documentGroups(market: Pick<Market, "spelling">) {
  return [
    { title: "Identity", rows: ["Passports / ID cards", word(market, "residence"), word(market, "drivingLicences")] },
    {
      title: "Home & insurance",
      rows: [
        word(market, "rental"),
        "Recent utility bill (proof of residence to re-enter an evacuated area)",
        "Health insurance",
        word(market, "homeInsurance"),
        "Car and life insurance",
      ],
    },
    {
      title: "Medical & finance",
      rows: ["Prescriptions & vaccination records", "Main bank (card-block line)", "Password manager emergency kit (location only)"],
    },
  ];
}

/**
 * Turning on the phone's own emergency features. Menu names differ between
 * Android makers, so the Android steps say where to search.
 */
export const PHONE_SOS = {
  iphone: [
    "Settings > Emergency SOS: turn on Call with Hold and Release, or Call with 5 Presses.",
    "Health app > your picture > Medical ID: add allergies, medication and blood type.",
    "In Medical ID, add Emergency Contacts and turn on Show When Locked.",
  ],
  android: [
    "Settings > Safety & emergency (on some phones: search Settings for \"SOS\").",
    "Turn on Emergency SOS: pressing the power button 5 times calls for help.",
    "Add medical information and emergency contacts, and allow them on the lock screen.",
  ],
} as const;
