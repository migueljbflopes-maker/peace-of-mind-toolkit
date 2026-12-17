import type { PagePlan, PlannedPage } from "../pdf/redFolderPdf";

/** /preview opens on the pages people pay for: three tabs, each pointing at real pages of this household. */
export type MoneyTab = "fridge" | "cutout" | "plans";
export const TABS: MoneyTab[] = ["fridge", "cutout", "plans"];

/** The pages behind each of the three opening tabs. */
export function moneyPages(plan: PagePlan, tab: MoneyTab): number[] {
  const pick = (f: (p: PlannedPage) => boolean) => plan.pages.filter(f).map((p) => p.n);
  if (tab === "fridge") return pick((p) => p.kind === "fridge");
  if (tab === "cutout") return pick((p) => p.kind === "cutout");
  return pick((p) => p.kind === "core" && (p.badge === "03" || (p.badge === "04" && !p.continued)));
}

