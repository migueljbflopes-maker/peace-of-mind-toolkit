import { buildRedFolderPdf, textLog, type RedFolderInput } from "../redFolderPdf";
import { MARKETS } from "../../markets/registry";
import type { MarketId } from "../../markets/types";
import { V2_FIXTURES, type V2Fixture } from "./v2";

export const FIXTURE_DATE = new Date("2026-12-16T12:00:00Z");
export const MARKET_IDS: readonly MarketId[] = ["nl", "uk", "us"];

/** A v2 fixture in one market: the country follows the market, as /start preselects it. */
export function fixtureInput(fixture: V2Fixture, market: MarketId): RedFolderInput {
  const m = MARKETS[market];
  return { folder: fixture.folder, check: { ...fixture.check, country: m.defaultCountry }, market: m, updatedAt: FIXTURE_DATE };
}

/** The PDF and every string drawn on it, by page (wrapped lines joined with a space). */
export function renderFixture(input: RedFolderInput) {
  const doc = buildRedFolderPdf(input, { compress: false });
  const log = textLog(doc);
  const pages = doc.getNumberOfPages();
  const page = (n: number) => log.filter((l) => l.page === n).map((l) => l.text).join(" ");
  // `flat`: wrapped lines joined with a space, so a sentence reads whole.
  return { doc, log, pages, page, all: log.map((l) => l.text).join("\n"), flat: log.map((l) => l.text).join(" ") };
}

/** Every fixture in every market: 12 cases. */
export const FIXTURE_CASES = V2_FIXTURES.flatMap((f) => MARKET_IDS.map((m) => ({ fixture: f, market: m, name: `${f.id}-${m}` })));
