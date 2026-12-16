import type { MarketId, MarketPrice } from "@/config/pricing";

export type { MarketId };

export interface Source {
  label: string;
  href: string;
}

/** A pre-printed phone number; `number: null` prints a line to fill in by hand. */
export interface OfficialNumber {
  label: string;
  number: string | null;
  /** Printed after the writing line, such as "MHz". */
  unit?: string;
}

/** One line of the official kit list, without a quantity. */
export interface KitItem {
  id: string;
  item: string;
}

/**
 * Everything that changes between the Netherlands, the United Kingdom and
 * the United States (C9b). The funnel is English only in all three.
 *
 * Only the water rule is a quantity from official guidance. Meals are our
 * practical estimate, the same in every market (src/funnel/supplyList.ts).
 */
export interface Market {
  id: MarketId;
  /** "the Netherlands", for running text. */
  name: string;
  /** "Netherlands", for headings. */
  shortName: string;
  /** Where its landing page lives. */
  landingPath: "/" | "/uk" | "/us";
  /** ISO code preselected on /start; the visitor can change it. */
  defaultCountry: "NL" | "GB" | "US";
  price: MarketPrice;
  /** The number to print and show first. */
  emergencyNumber: string;
  /** The official public alert channel, by its name in that country. */
  alertSystem: string;
  /** Page 2 of the PDF: national numbers, emergency first. */
  officialNumbers: OfficialNumber[];
  /** What to switch off in a smoke or chemical alert, in local terms. */
  ventilation: string;
  pdfFormat: "a4" | "letter";
  water: {
    unit: "L" | "gal";
    /** "litre"/"litres" or "gallon"/"gallons". */
    unitName: [singular: string, plural: string];
    perPersonPerDay: number;
    /** Exactly what the official source says, for the source note. */
    officialRule: string;
  };
  /** The official guidance the list and the water rule come from. */
  sources: Source[];
  /** The official kit list, in the source's order, without quantities. */
  kitItems: KitItem[];
  /** British or American English on paper: "nappies" or "diapers". */
  spelling: "uk" | "us";
  /**
   * A free official support scheme worth signing up to, printed on pages 2
   * and 6 (the UK's Priority Services Register).
   */
  prioritySupport?: { title: string; text: string; source: Source };
  /**
   * The official amount of cash to keep, per adult and per child, where the
   * government publishes one (only the Netherlands). Never estimated.
   */
  cashAdvice?: { perAdult: number; perChild: number; source: Source };
  /** Landing page copy that differs by market (C13, launch spec). */
  landing: LandingCopy;
}

/** The lines of the landing page that name this market's guidance or units. */
export interface LandingCopy {
  eyebrow: string;
  h1: string;
  /** The sub on wider screens. */
  sub: string;
  /** The shorter sub on phones. */
  subShort: string;
  /** The official guidance the folder is built on, as plain text. */
  proof: string;
  problemTitle: string;
  problemBullets: [string, string, string];
  /** FAQ 1: "Is this the same as {sameAs}?" */
  sameAs: string;
  /** FAQ answers name the guidance this way: "{guidanceShort} tells you what to prepare." */
  guidanceShort: string;
  /** "family" in the US, "household" elsewhere, for the final call to action. */
  household: "household" | "family";
}
