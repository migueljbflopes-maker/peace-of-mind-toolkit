import type { WizardStep } from "@/components/riskWizard/schema";

/**
 * The household check at /start (docs/BOARD_DECISIONS.md section 3.1):
 * eight questions, one per screen; gas and car were added for the Red
 * Folder v2 (owner decision of 2026-12-16). Country only: no city, no postal
 * code. The answers stay in this browser (src/funnel/storage.ts).
 *
 * The steps use the risk check's own step format, so the existing
 * WizardStep component renders them.
 */

export type Pet = "none" | "dog" | "cat" | "other";

export interface HouseholdCheck {
  country: string;
  adults: number | null;
  children: number | null;
  pets: Pet[];
  medication: boolean | null;
  home: "apartment" | "house" | null;
  /** Red Folder v2: gas in the home. null = not answered (checks saved before v2). */
  hasGas: boolean | null;
  /** Red Folder v2: a car in the household. null = not answered (checks saved before v2). */
  hasCar: boolean | null;
}

export const DEFAULT_COUNTRY = "NL";

export const EMPTY_CHECK: HouseholdCheck = {
  country: DEFAULT_COUNTRY,
  adults: null,
  children: null,
  pets: [],
  medication: null,
  home: null,
  hasGas: null,
  hasCar: null,
};

/** The highest count offered; the option reads "6 or more". */
export const MAX_COUNT = 6;

const counts = (from: number) =>
  Array.from({ length: MAX_COUNT - from + 1 }, (_, i) => {
    const n = from + i;
    return { value: String(n), label: n === MAX_COUNT ? `${n} or more` : String(n) };
  });

export const HOUSEHOLD_STEPS: WizardStep[] = [
  {
    id: "country",
    type: "location",
    required: true,
    title: "Which country do you live in?",
    helper: "Emergency numbers and official guidance differ by country. Here we only ask for the country. Your address and postcode are optional later and stay on this device.",
    icon: "MapPin",
    image: "illustration-location",
    fields: [{ key: "country", label: "Country", kind: "select", required: true, options: "COUNTRY_LIST" }],
  },
  {
    id: "adults",
    type: "single",
    required: true,
    title: "How many adults live in your home?",
    helper: "Water and food are sized per person.",
    icon: "Users",
    image: "illustration-household",
    options: counts(1),
  },
  {
    id: "children",
    type: "single",
    required: true,
    title: "How many children?",
    helper: "Children count as people for water and food, and they need their own contacts and meeting point.",
    icon: "Users",
    image: "illustration-household",
    options: counts(0),
  },
  {
    id: "pets",
    type: "multi",
    required: true,
    title: "Do you have pets?",
    helper: "Pets need their own water and food in the supply list. Choose all that apply.",
    icon: "PawPrint",
    image: "illustration-pets",
    options: [
      { value: "none", label: "None" },
      { value: "dog", label: "Dog" },
      { value: "cat", label: "Cat" },
      { value: "other", label: "Other" },
    ],
    multiBehavior: { noneExcludesOthers: true },
  },
  {
    id: "medication",
    type: "single",
    required: true,
    title: "Does anyone depend on medication or a powered medical device?",
    helper: "If so, the supply list adds a medication reserve and the folder gets a medication page.",
    icon: "HeartPulse",
    image: "illustration-care",
    options: [
      { value: "yes", label: "Yes" },
      { value: "no", label: "No" },
    ],
  },
  {
    id: "home",
    type: "single",
    required: true,
    title: "What kind of home do you live in?",
    helper: "It changes where you store supplies and what you shut off before you leave.",
    icon: "Home",
    image: "illustration-home",
    options: [
      { value: "apartment", label: "Apartment" },
      { value: "house", label: "House" },
    ],
  },
  {
    id: "hasGas",
    type: "single",
    required: true,
    title: "Is there gas in your home?",
    helper: "Gas for heating or cooking. It decides whether your folder has a gas shut-off and what to do if you smell gas.",
    icon: "Flame",
    image: "illustration-home",
    options: [
      { value: "yes", label: "Yes" },
      { value: "no", label: "No" },
    ],
  },
  {
    id: "hasCar",
    type: "single",
    required: true,
    title: "Does your household have a car?",
    helper: "A car adds a fuel and car-kit check, and changes your ways out of the area.",
    icon: "Car",
    image: "illustration-home",
    options: [
      { value: "yes", label: "Yes" },
      { value: "no", label: "No" },
    ],
  },
];

/** The answers in the string form WizardStep reads and writes. */
export type StepAnswers = Record<string, string | string[]>;

export function toStepAnswers(check: HouseholdCheck): StepAnswers {
  return {
    country: check.country,
    adults: check.adults === null ? "" : String(check.adults),
    children: check.children === null ? "" : String(check.children),
    pets: check.pets,
    medication: check.medication === null ? "" : check.medication ? "yes" : "no",
    home: check.home ?? "",
    hasGas: yesNo(check.hasGas),
    hasCar: yesNo(check.hasCar),
  };
}

const yesNo = (v: boolean | null) => (v === null ? "" : v ? "yes" : "no");
const fromYesNo = (v: string | string[]) => (v === "yes" ? true : v === "no" ? false : null);

function count(value: unknown, min: number): number | null {
  const n = typeof value === "string" ? Number(value) : typeof value === "number" ? value : NaN;
  return Number.isInteger(n) && n >= min && n <= MAX_COUNT ? n : null;
}

/** Applies one WizardStep change to the check, ignoring values it does not offer. */
export function applyAnswer(check: HouseholdCheck, key: string, value: string | string[]): HouseholdCheck {
  switch (key) {
    case "country":
      return typeof value === "string" && /^[A-Z]{2}$/.test(value) ? { ...check, country: value } : check;
    case "adults":
      return { ...check, adults: count(value, 1) };
    case "children":
      return { ...check, children: count(value, 0) };
    case "pets": {
      const allowed: Pet[] = ["none", "dog", "cat", "other"];
      const pets = (Array.isArray(value) ? value : []).filter((p): p is Pet => allowed.includes(p as Pet));
      return { ...check, pets };
    }
    case "medication":
      return { ...check, medication: value === "yes" ? true : value === "no" ? false : null };
    case "home":
      return { ...check, home: value === "apartment" || value === "house" ? value : null };
    case "hasGas":
      return { ...check, hasGas: fromYesNo(value) };
    case "hasCar":
      return { ...check, hasCar: fromYesNo(value) };
    default:
      return check;
  }
}

/** Whether step `index` (0-based) has an answer. */
export function isStepAnswered(check: HouseholdCheck, index: number): boolean {
  switch (HOUSEHOLD_STEPS[index]?.id) {
    case "country":
      return check.country !== "";
    case "adults":
      return check.adults !== null;
    case "children":
      return check.children !== null;
    case "pets":
      return check.pets.length > 0;
    case "medication":
      return check.medication !== null;
    case "home":
      return check.home !== null;
    case "hasGas":
      return check.hasGas !== null;
    case "hasCar":
      return check.hasCar !== null;
    default:
      return false;
  }
}

export function isCheckComplete(check: HouseholdCheck): boolean {
  return HOUSEHOLD_STEPS.every((_, i) => isStepAnswered(check, i));
}

/** The six questions asked before Red Folder v2 added gas and car. */
const V1_STEPS = ["country", "adults", "children", "pets", "medication", "home"];

/**
 * Enough answers to build the PDF: the six questions of a check saved before
 * v2 count, so a buyer who answered them never loses the download. Gas and
 * car unanswered print their lines (src/funnel/capabilities.ts).
 */
export function canBuildFolder(check: HouseholdCheck): boolean {
  return HOUSEHOLD_STEPS.every((s, i) => !V1_STEPS.includes(s.id) || isStepAnswered(check, i));
}

/** Rebuilds a check from untrusted stored data; anything unknown is dropped. */
export function parseCheck(raw: unknown): HouseholdCheck {
  if (!raw || typeof raw !== "object") return { ...EMPTY_CHECK };
  const r = raw as Record<string, unknown>;
  let check: HouseholdCheck = { ...EMPTY_CHECK };
  if (typeof r.country === "string") check = applyAnswer(check, "country", r.country);
  check = { ...check, adults: count(r.adults, 1), children: count(r.children, 0) };
  if (Array.isArray(r.pets)) check = applyAnswer(check, "pets", r.pets as string[]);
  if (typeof r.medication === "boolean") check = { ...check, medication: r.medication };
  if (r.home === "apartment" || r.home === "house") check = { ...check, home: r.home };
  if (typeof r.hasGas === "boolean") check = { ...check, hasGas: r.hasGas };
  if (typeof r.hasCar === "boolean") check = { ...check, hasCar: r.hasCar };
  return check;
}
