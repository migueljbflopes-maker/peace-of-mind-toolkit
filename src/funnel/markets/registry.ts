import { nl } from "./nl";
import { uk } from "./uk";
import { us } from "./us";
import type { Market, MarketId } from "./types";

/** The three markets, without any React: safe to import from the PDF chunk. */
export const MARKETS: Record<MarketId, Market> = { nl, uk, us };
export const DEFAULT_MARKET: MarketId = "nl";
