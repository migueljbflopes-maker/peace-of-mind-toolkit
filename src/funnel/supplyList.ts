import type { HouseholdCheck, Pet } from "./householdCheck";

import type { Market } from "./markets";
import { householdCapabilities } from "./capabilities";

/**
 * The free 72-hour supply list on /result (docs/BOARD_DECISIONS.md 3.2),
 * for one market (src/funnel/markets).
 *
 * Only one quantity comes from the official guidance: the market's water
 * rule (3 litres per person per day in NL and the UK, one gallon in the
 * US). The 3 meals per person per day is our practical estimate, the same
 * everywhere. Every other line has no quantity, as in the guidance.
 */

export const DAYS = 3;
export const MEALS_PER_PERSON_PER_DAY = 3;

export interface SupplyLine {
  id: string;
  item: string;
  /** Present only where the line is sized to the household. */
  amount?: string;
}

/** Total water for the household, in the market's unit. */
export function waterTotal(people: number, market: Market): number {
  return people * market.water.perPersonPerDay * DAYS;
}

/** "36 litres", "1 gallon": the water total with its unit written out. */
export function waterLabel(people: number, market: Market): string {
  const total = waterTotal(people, market);
  return `${total} ${market.water.unitName[total === 1 ? 0 : 1]}`;
}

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
export function supplyList(check: HouseholdCheck, market: Market): SupplyLine[] {
  const cap = householdCapabilities(check, null, market.id);
  const people = cap.people;
  const peopleLabel = `${people} ${people === 1 ? "person" : "people"}`;
  const lines: SupplyLine[] = [
    {
      id: "water",
      item: "Drinking water",
      amount: `${waterLabel(people, market)} (${market.water.perPersonPerDay} ${market.water.unit} × ${peopleLabel} × ${DAYS} days)`,
    },
    {
      id: "food",
      item: "Non-perishable food that needs no cooking, such as tinned beans",
      amount: `${people * MEALS_PER_PERSON_PER_DAY * DAYS} meals (${MEALS_PER_PERSON_PER_DAY} a day × ${peopleLabel} × ${DAYS} days)`,
    },
  ];
  const pets = cap.hasPets ? petList(check.pets) : "";
  if (pets) lines.push({ id: "pets", item: `Food and water for your ${pets} for ${DAYS} days` });
  if (cap.hasMedication) {
    lines.push({
      id: "medication",
      item: `At least ${DAYS} days of every medication, and a way to keep any medical device working without mains power`,
    });
  }
  return [...lines, ...market.kitItems];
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
export function gaps(check: HouseholdCheck, market: Pick<Market, "id">): Gap[] {
  const cap = householdCapabilities(check, null, market.id);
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
  if (cap.hasMedication) {
    all.push({
      id: "medication-list",
      title: "Medication list missing",
      detail: "Names and doses on paper, for a pharmacist or a doctor who does not know you.",
    });
  }
  if (cap.hasChildren) {
    all.push({
      id: "children-pickup",
      title: "No plan for picking up the children",
      detail: "Who collects them from school or care if you cannot get there?",
    });
  }
  if (cap.hasPets) {
    all.push({
      id: "pets-plan",
      title: "No plan for your pets if you have to leave",
      detail: "Where they go, and what they need with them.",
    });
  }
  all.push({
    id: "shut-offs",
    title: "Shut-offs not written down",
    detail: cap.hasGas ? "Where the water, gas and fuse box are, for whoever is home." : "Where the water shut-off and fuse box are, for whoever is home.",
  });
  return all.slice(0, 3);
}
