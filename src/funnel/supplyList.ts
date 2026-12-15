import type { HouseholdCheck, Pet } from "./householdCheck";

/**
 * The free 72-hour supply list on /result (docs/BOARD_DECISIONS.md 3.2).
 *
 * Only one quantity comes from the official guidance: 3 litres of water per
 * person per day (Government of the Netherlands, "What does the emergency
 * kit contain?", SOURCES[0]). The 3 meals per person per day is the Board's
 * sizing rule (3.2). Every other line has no quantity, as in the guidance.
 */

export const DAYS = 3;
export const WATER_LITRES_PER_PERSON_PER_DAY = 3;
export const MEALS_PER_PERSON_PER_DAY = 3;

export const SOURCES = [
  {
    label: "Government of the Netherlands: What does the emergency kit contain?",
    href: "https://www.government.nl/documents/question-and-answer/the-emergency-kit",
  },
  {
    label: "Denk Vooruit: Putting together an emergency kit",
    href: "https://english.denkvooruit.nl/prepare-yourself/putting-together-an-emergency-kit",
  },
] as const;

export interface SupplyLine {
  id: string;
  item: string;
  /** Present only where the line is sized to the household. */
  amount?: string;
}

/** The items of the official kit, without quantities, in the guidance's order. */
export const BASE_ITEMS: SupplyLine[] = [
  { id: "light", item: "A torch, a charged power bank and spare batteries" },
  { id: "papers", item: "Copies of ID documents and a list of important phone numbers" },
  { id: "cash", item: "Cash" },
  { id: "radio", item: "A battery-powered or wind-up radio" },
  { id: "candles", item: "Candles or tea lights, and matches" },
  { id: "first-aid", item: "A first aid kit with instructions" },
  { id: "blankets", item: "Blankets" },
  { id: "tools", item: "Basic tools: hammer, saw, pliers" },
  { id: "keys", item: "Spare keys for the house and the car" },
  { id: "hygiene", item: "Toilet paper, wipes, soap or hand sanitiser, sanitary towels, toothpaste and toothbrushes" },
  { id: "whistle", item: "A whistle" },
];

export function householdSize(check: HouseholdCheck): number {
  return (check.adults ?? 0) + (check.children ?? 0);
}

const PET_NAMES: Record<Exclude<Pet, "none">, string> = { dog: "dog", cat: "cat", other: "other animals" };

function petList(pets: Pet[]): string {
  const names = pets.filter((p): p is Exclude<Pet, "none"> => p !== "none").map((p) => PET_NAMES[p]);
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** The lines sized to this household, then the official kit items. */
export function supplyList(check: HouseholdCheck): SupplyLine[] {
  const people = householdSize(check);
  const peopleLabel = `${people} ${people === 1 ? "person" : "people"}`;
  const lines: SupplyLine[] = [
    {
      id: "water",
      item: "Drinking water",
      amount: `${people * WATER_LITRES_PER_PERSON_PER_DAY * DAYS} litres (${WATER_LITRES_PER_PERSON_PER_DAY} L × ${peopleLabel} × ${DAYS} days)`,
    },
    {
      id: "food",
      item: "Non-perishable food that needs no cooking, such as tinned beans",
      amount: `${people * MEALS_PER_PERSON_PER_DAY * DAYS} meals (${MEALS_PER_PERSON_PER_DAY} a day × ${peopleLabel} × ${DAYS} days)`,
    },
  ];
  const pets = petList(check.pets);
  if (pets) lines.push({ id: "pets", item: `Food and water for your ${pets} for ${DAYS} days` });
  if (check.medication) {
    lines.push({
      id: "medication",
      item: `At least ${DAYS} days of every medication, and a way to keep any medical device working without mains power`,
    });
  }
  return [...lines, ...BASE_ITEMS];
}

export interface Gap {
  id: string;
  title: string;
  detail: string;
}

/**
 * Three things the household has not written down yet. The Red Folder is
 * where each one gets filled in.
 */
export function gaps(check: HouseholdCheck): Gap[] {
  const all: Gap[] = [
    {
      id: "out-of-area-contact",
      title: "No out-of-area contact yet",
      detail: "When local lines are busy, one person outside your area can pass messages between you.",
    },
    {
      id: "meeting-point",
      title: "No meeting point yet",
      detail: "If you are apart and cannot call, everyone needs to know where to go.",
    },
  ];
  if (check.medication) {
    all.push({
      id: "medication-list",
      title: "Medication list missing",
      detail: "Names and doses on paper, for a pharmacist or a doctor who does not know you.",
    });
  }
  if ((check.children ?? 0) > 0) {
    all.push({
      id: "children-pickup",
      title: "No plan for picking up the children",
      detail: "Who collects them from school or care if you cannot get there?",
    });
  }
  if (check.pets.some((p) => p !== "none")) {
    all.push({
      id: "pets-plan",
      title: "No plan for your pets if you have to leave",
      detail: "Where they go, and what they need with them.",
    });
  }
  all.push({
    id: "shut-offs",
    title: "Shut-offs not written down",
    detail: "Where the water, gas and fuse box are, for whoever is home.",
  });
  return all.slice(0, 3);
}
