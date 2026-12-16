import { documents } from "./documents";
import { emergencyBinderUs } from "./emergency-binder-us";
import { expatsNetherlands } from "./expats-netherlands";
import { fridgeSheet } from "./fridge-sheet";
import { iceCard } from "./ice-card";
import { kitNetherlands } from "./kit-netherlands";
import { planUk } from "./plan-uk";
import type { Guide } from "./types";

export type { Block, Guide, GuideFaq, GuideMeta, GuideSection, Inline } from "./types";
export { GUIDE_PATHS, PRINTABLES } from "./shared";
export { GUIDE_META, guideMetaByPath, guidesForMarket } from "./meta";

/** The 7 pillar guides (SEO_MASTERPLAN 3.2), in sitemap order. */
export const GUIDES: readonly Guide[] = [
  kitNetherlands,
  expatsNetherlands,
  planUk,
  fridgeSheet,
  iceCard,
  documents,
  emergencyBinderUs,
];

export function guideByPath(path: string): Guide | undefined {
  return GUIDES.find((g) => g.path === path);
}

/** Plain words of a guide, links reduced to their text: what a reader reads. */
export function guideText(g: Guide): string {
  const parts: string[] = [g.h1, ...g.intro];
  for (const s of g.sections) {
    parts.push(s.title);
    for (const b of s.blocks) {
      switch (b.kind) {
        case "p":
        case "note":
        case "printable":
          parts.push(b.text);
          break;
        case "ul":
        case "ol":
          parts.push(...b.items);
          break;
        case "checklist":
          parts.push(b.caption, ...b.items);
          break;
        case "table":
          parts.push(b.caption, ...b.head, ...b.rows.flat());
          break;
        case "example":
          parts.push(b.caption);
          break;
      }
    }
  }
  for (const f of g.faq) parts.push(f.q, f.a);
  parts.push(g.cta.title, g.cta.text, g.cta.label);
  return parts.join("\n").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
}

export function wordCount(g: Guide): number {
  return guideText(g).split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
}
