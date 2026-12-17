import { useEffect, useState } from "react";
import type { Folder } from "../folder";
import type { HouseholdCheck } from "../householdCheck";
import type { Market } from "../markets/types";
import { countRedFolderPages } from "../pdf/lazy";

/**
 * The real length of this household's PDF, for the live panel on /folder.
 * The PDF code loads in its own chunk once the browser is idle after the
 * first screen, and the count is redone a moment after the answers change.
 * Built in this browser and thrown away; nothing is sent.
 */
export function usePageCount(folder: Folder, check: HouseholdCheck | null, market: Market, delayMs = 800): number | null {
  const [pages, setPages] = useState<number | null>(null);
  useEffect(() => {
    if (!check) return;
    let live = true;
    const count = () => {
      countRedFolderPages({ folder, check, market, updatedAt: new Date() })
        .then((n) => live && setPages(n))
        .catch(() => undefined);
    };
    const timer = setTimeout(() => {
      if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(count, { timeout: 2000 });
      else count();
    }, delayMs);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [folder, check, market, delayMs]);
  return pages;
}
