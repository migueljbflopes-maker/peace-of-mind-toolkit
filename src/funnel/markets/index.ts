import { useEffect, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { DEFAULT_MARKET, MARKETS } from "./registry";
import type { Market, MarketId } from "./types";

export type { Market, MarketId, KitItem, Source, OfficialNumber } from "./types";
export { MARKETS, DEFAULT_MARKET };

/**
 * Remembered for this browser tab only, so /start, /result, /folder and
 * /preview keep the market the visitor arrived with. It names a market,
 * nothing about the visitor.
 */
export const MARKET_STORAGE_KEY = "amiready.funnel.market.v1";

export function isMarketId(value: unknown): value is MarketId {
  return value === "nl" || value === "uk" || value === "us";
}

/**
 * Which market a URL belongs to, most specific first:
 * 1. the landing path: /uk or /us (and anything under them), and / itself,
 *    which is always the Netherlands. A landing URL shows one market only,
 *    whatever was visited before in the tab, so the page a search engine
 *    indexes at / is the page a visitor gets there (SEO_MASTERPLAN S1.2);
 * 2. ?m=uk|us|nl on any page, so an ad can link straight to /start;
 * 3. the market remembered earlier in this tab;
 * 4. the Netherlands.
 */
export function resolveMarket(pathname: string, search: string, stored: string | null): MarketId {
  const segment = pathname.split("/")[1]?.toLowerCase();
  if (segment === "uk" || segment === "us") return segment;
  if (pathname === "/" || pathname === "" || segment === "build") return "nl";
  const param = new URLSearchParams(search).get("m")?.toLowerCase();
  if (isMarketId(param)) return param;
  if (isMarketId(stored)) return stored;
  return DEFAULT_MARKET;
}

function session(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function rememberMarket(id: MarketId): void {
  try {
    session()?.setItem(MARKET_STORAGE_KEY, id);
  } catch {
    // Storage disabled: the URL still decides on each page.
  }
}

/** The market for the current page, outside React (the PDF, storage defaults). */
export function getMarket(): Market {
  if (typeof window === "undefined") return MARKETS[DEFAULT_MARKET];
  const id = resolveMarket(window.location.pathname, window.location.search, session()?.getItem(MARKET_STORAGE_KEY) ?? null);
  return MARKETS[id];
}

/** The market for the current route; remembers it for the rest of the visit. */
export function useMarket(): Market {
  const { pathname, search } = useLocation();
  const id = useMemo(
    () => resolveMarket(pathname, search, session()?.getItem(MARKET_STORAGE_KEY) ?? null),
    [pathname, search],
  );
  useEffect(() => rememberMarket(id), [id]);
  return MARKETS[id];
}
