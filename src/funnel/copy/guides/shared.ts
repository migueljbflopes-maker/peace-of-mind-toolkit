import { MARKETS } from "@/funnel/markets/registry";
import type { MarketId } from "@/funnel/markets/types";
import type { Block } from "./types";

export { GUIDE_PATHS, PRINTABLES } from "./paths";

/**
 * Water for 1 to 6 people over 3 days, from the market's official rule only
 * (3 litres a day in NL and the UK, 1 gallon in the US). No other number.
 */
export function waterTable(market: MarketId, caption: string): Block {
  const m = MARKETS[market];
  const [one, many] = m.water.unitName;
  const unit = (n: number) => `${n} ${n === 1 ? one : many}`;
  return {
    kind: "table",
    caption,
    head: ["People", "Per day", "For 3 days"],
    rows: [1, 2, 3, 4, 5, 6].map((p) => [
      String(p),
      unit(p * m.water.perPersonPerDay),
      unit(p * m.water.perPersonPerDay * 3),
    ]),
  };
}

/** The market's official kit list, as a list to tick. */
export function kitChecklist(market: MarketId, caption: string): Block {
  return { kind: "checklist", caption, items: MARKETS[market].kitItems.map((k) => k.item) };
}
