import type { MarketId } from "@/config/pricing";

/**
 * Remembers on this device that the Red Folder was bought, so /preview and
 * a reload of /success can offer the download again. It holds the unlock
 * token from verify-purchase (the same one as in the email link), the
 * purchase id for the two survey answers, and the market. The token is
 * checked with the server again before every download is offered.
 * Nothing here is personal (docs/data-inventory.md).
 */
export const UNLOCK_STORAGE_KEY = "amiready.funnel.unlock.v1";
export const SURVEY_STORAGE_KEY = "amiready.funnel.survey.v1";

export interface StoredUnlock {
  token: string;
  purchaseId: string;
  market: MarketId;
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function loadUnlock(): StoredUnlock | null {
  try {
    const value = JSON.parse(storage()?.getItem(UNLOCK_STORAGE_KEY) ?? "null") as Partial<StoredUnlock> | null;
    if (typeof value?.token !== "string" || typeof value.purchaseId !== "string") return null;
    const market: MarketId = value.market === "uk" || value.market === "us" ? value.market : "nl";
    return { token: value.token, purchaseId: value.purchaseId, market };
  } catch {
    return null;
  }
}

export function saveUnlock(unlock: StoredUnlock): void {
  try {
    storage()?.setItem(UNLOCK_STORAGE_KEY, JSON.stringify(unlock));
  } catch {
    // The download still works now; it just won't be remembered.
  }
}

/** The survey questions already answered on this device. */
export function loadSurvey(): Record<string, "yes" | "no"> {
  try {
    return JSON.parse(storage()?.getItem(SURVEY_STORAGE_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

export function saveSurvey(answers: Record<string, "yes" | "no">): void {
  try {
    storage()?.setItem(SURVEY_STORAGE_KEY, JSON.stringify(answers));
  } catch {
    // Not remembered; harmless.
  }
}
