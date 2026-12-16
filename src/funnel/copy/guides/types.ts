import type { MarketId, Source } from "@/funnel/markets/types";

/**
 * A pillar guide (SEO_MASTERPLAN 3.2, S2.1). Content only: GuideLayout
 * renders it, src/seo/routes.ts turns it into a head, a sitemap entry and a
 * prerendered page. English only during the conversion sprint.
 *
 * Inline text may carry links as `[words](/path)` or `[words](https://…)`
 * and nothing else: no HTML, no emphasis. Internal links point to other
 * guides or a landing; the one call to action is the guide's `cta`.
 */
export type Inline = string;

export type Block =
  | { kind: "p"; text: Inline }
  | { kind: "ul"; items: Inline[] }
  | { kind: "ol"; items: Inline[] }
  /** A table; numbers in cells are set in tabular figures. */
  | { kind: "table"; caption: string; head: string[]; rows: string[][] }
  /** A list with an empty "Have it?" box per line, to print and tick. */
  | { kind: "checklist"; caption: string; items: Inline[] }
  /**
   * A page of the filled-in example folder (public/mockup). The market of
   * the page decides which household is shown: the Jansens (NL), the
   * Hugheses (UK) or the Smiths (US).
   */
  | { kind: "example"; pages: number[]; caption: string }
  /** The free blank printables (decision D2), A4 and US Letter. */
  | { kind: "printable"; printable: "fridge-sheet" | "ice-cards"; text: Inline }
  /** A short boxed aside: a caution or a "what we don't do". */
  | { kind: "note"; text: Inline };

export interface GuideSection {
  /** Shown as "01 / {title}"; also the section's anchor. */
  title: string;
  blocks: Block[];
}

export interface GuideFaq {
  q: string;
  a: string;
}

export interface Guide {
  slug: string;
  path: string;
  /**
   * The market the guide is written for. `null` for the cross-market guides
   * (fridge sheet, ICE card, documents): their example and call to action
   * follow the visitor's market, the Netherlands by default.
   */
  market: MarketId | null;
  /** <title>, at most 60 characters. */
  title: string;
  /** Meta description, at most 155 characters. */
  description: string;
  /** Breadcrumb and footer label. */
  label: string;
  eyebrow: string;
  h1: string;
  intro: Inline[];
  sections: GuideSection[];
  faq: GuideFaq[];
  sources: Source[];
  cta: { title: string; text: string; label: string };
}

/** The part of a guide the rest of the site uses (head, links, JSON-LD); see meta.ts. */
export type GuideMeta = Pick<Guide, "slug" | "path" | "market" | "title" | "description" | "label" | "eyebrow" | "h1" | "faq" | "sources">;
