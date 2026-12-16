import type { Folder } from "./folder";
import type { HouseholdCheck } from "./householdCheck";
import type { MarketId } from "./markets/types";

/**
 * What this household has, in one place (Red Folder v2, docs/red-folder-v2-plan.md
 * V1-1). Every conditional line of the PDF, /preview and the live panel reads
 * from here instead of looking at the check or the folder on its own, so a
 * module switched off disappears from every page at once.
 *
 * Same object in NL, UK and US. Anything Dutch-only (postcode, NL-Alert,
 * the €70/€30 cash advice) also checks `market === "nl"`.
 */
export interface HouseholdCapabilities {
  market: MarketId;
  adults: number;
  children: number;
  /** adults + children: water, food and cash are sized by it. */
  people: number;
  hasChildren: boolean;
  /**
   * A child under 2, by date of birth. With children but no child's date of
   * birth filled in, we cannot tell, so baby lines show ("if needed").
   */
  babySupplies: boolean;
  hasPets: boolean;
  /** Gas in the home. Unanswered (a check saved before v2): shown, so a gas shut-off is never missing. */
  hasGas: boolean;
  /** A car. Unanswered: shown, for the same reason. */
  hasCar: boolean;
  homeType: "apartment" | "house" | null;
  /** Someone needs mobility, hearing or vision support. */
  needsSupport: boolean;
  /** Someone depends on medication or a powered medical device (/start). */
  hasMedication: boolean;
}

const YEAR_MS = 365.25 * 24 * 3600 * 1000;

function ageAt(dateOfBirth: string, at: Date): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) return null;
  return (at.getTime() - new Date(`${dateOfBirth}T00:00:00Z`).getTime()) / YEAR_MS;
}

export function householdCapabilities(check: HouseholdCheck, folder: Folder | null, market: MarketId, at: Date = new Date()): HouseholdCapabilities {
  const adults = check.adults ?? 0;
  const children = check.children ?? 0;
  const people = folder?.people ?? [];
  const ages = people.map((p) => ageAt(p.dateOfBirth, at)).filter((a): a is number => a !== null && a >= 0);
  const knownChildAges = ages.filter((a) => a < 18);
  const babySupplies = children > 0 && (knownChildAges.length < children || knownChildAges.some((a) => a < 2));
  return {
    market,
    adults,
    children,
    people: adults + children,
    hasChildren: children > 0,
    babySupplies,
    hasPets: check.pets.some((p) => p !== "none"),
    hasGas: check.hasGas ?? true,
    hasCar: check.hasCar ?? true,
    homeType: check.home,
    needsSupport: people.some((p) => p.needs.length > 0),
    hasMedication: check.medication === true,
  };
}
