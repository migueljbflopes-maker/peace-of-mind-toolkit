import type { HouseholdCheck } from "../householdCheck";
import type { Market } from "../markets/types";
import { DAYS, MEALS_PER_PERSON_PER_DAY, householdSize, waterTotal } from "../supplyList";
import { UNLOCKS } from "../copy/en";
import { CATALOG } from "../copy/catalog";
import { withPhoto, type Folder } from "../folder";

/**
 * What the visitor's answers have added to their Red Folder so far, for the
 * live panel on /start and /folder (value showcase, 2026-12-16). Each line is
 * something the PDF prints for this household (unlocks.test.ts checks it
 * against the PDF text), never a promise. Pure, and computed in this browser.
 *
 * The numbers repeat the PDF's own rules (supplyList.ts, market cash advice)
 * so this file stays light: /start never loads the PDF code.
 */
export type UnlockId = "calculated" | "bilingual" | "children" | "pets" | "apartment" | "gas" | "copies";

export interface Unlock {
  id: UnlockId;
  /** The line in the panel. */
  text: string;
  /** The same, short enough for the phone's one-line bar. */
  short: string;
}

export function unlocks(check: HouseholdCheck, market: Market): Unlock[] {
  const out: Unlock[] = [];
  const people = householdSize(check);
  if (people > 0) {
    const water = `${waterTotal(people, market)} ${market.water.unit}`;
    const meals = people * MEALS_PER_PERSON_PER_DAY * DAYS;
    const advice = market.cashAdvice;
    const cash = advice ? advice.perAdult * (check.adults ?? 0) + advice.perChild * (check.children ?? 0) : null;
    out.push({ id: "calculated", text: UNLOCKS.calculated(water, meals, cash), short: UNLOCKS.calculatedShort(water, meals) });
  }
  if (market.id === "nl") out.push({ id: "bilingual", ...UNLOCKS.bilingual });
  if ((check.children ?? 0) > 0) out.push({ id: "children", ...UNLOCKS.children });
  if (check.pets.some((p) => p !== "none")) out.push({ id: "pets", ...UNLOCKS.pets });
  if (check.home === "apartment") out.push({ id: "apartment", ...UNLOCKS.apartment });
  // The PDF also prints the gas steps when the question is unanswered; the panel waits for a yes.
  if (check.hasGas === true) out.push({ id: "gas", ...UNLOCKS.gas });
  return out;
}

/**
 * /folder only: the document copies the PDF's appendix prints, two a page
 * (owner decision of 2026-12-17). Counted from the catalog, without the PDF code.
 */
export function copiesUnlock(folder: Pick<Folder, "documents">): Unlock[] {
  const copies = withPhoto(folder).length;
  if (!copies) return [];
  return [{ id: "copies", text: CATALOG.unlock(copies, Math.ceil(copies / 2)), short: CATALOG.unlockShort(copies) }];
}
