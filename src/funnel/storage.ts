import { EMPTY_CHECK, parseCheck, type HouseholdCheck } from "./householdCheck";

/**
 * Funnel answers live in this browser only (CLAUDE.md, conversion sprint
 * privacy rule; docs/data-inventory.md section 1). Nothing in this file
 * talks to a server.
 */
export const CHECK_STORAGE_KEY = "amiready.funnel.check.v1";

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null; // storage disabled (some private modes)
  }
}

/**
 * The stored answers, or an empty check with the market's country
 * preselected (C9b) when nothing is stored yet.
 */
export function loadCheck(defaultCountry: string = EMPTY_CHECK.country): HouseholdCheck {
  const raw = storage()?.getItem(CHECK_STORAGE_KEY);
  if (!raw) return { ...EMPTY_CHECK, country: defaultCountry };
  try {
    return parseCheck(JSON.parse(raw));
  } catch {
    return { ...EMPTY_CHECK };
  }
}

/** Saves the check; false when this browser would not keep it. */
export function saveCheck(check: HouseholdCheck): boolean {
  try {
    const s = storage();
    if (!s) return false;
    s.setItem(CHECK_STORAGE_KEY, JSON.stringify(check));
    return true;
  } catch {
    // Quota or disabled storage: the check still works for this visit.
    return false;
  }
}

/** Whether this browser already holds household check answers. */
export function hasStoredCheck(): boolean {
  return Boolean(storage()?.getItem(CHECK_STORAGE_KEY));
}
