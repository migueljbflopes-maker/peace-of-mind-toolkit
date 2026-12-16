/*
 * Guide and printable paths. No imports: e2e specs and src/seo/routes.ts
 * read this without loading the market data (and its build-time settings).
 */

/** Guide paths, the one place they are written (SEO_MASTERPLAN 3.2). */
export const GUIDE_PATHS = {
  kitNl: "/72-hour-kit-netherlands-english",
  expatsNl: "/guides/netherlands-emergency-plan-expats",
  planUk: "/uk/guides/household-emergency-plan",
  fridgeSheet: "/guides/fridge-emergency-sheet",
  iceCard: "/guides/ice-card",
  documents: "/guides/important-documents-checklist",
  binderUs: "/us/guides/emergency-binder",
} as const;

/** The free blank printables (decision D2), served from public/printables. */
export const PRINTABLES = {
  "fridge-sheet": {
    title: "Blank fridge emergency sheet",
    a4: "/printables/blank-fridge-emergency-sheet-a4.pdf",
    letter: "/printables/blank-fridge-emergency-sheet-letter.pdf",
  },
  "ice-cards": {
    title: "3 blank ICE wallet cards",
    a4: "/printables/blank-ice-wallet-cards-a4.pdf",
    letter: "/printables/blank-ice-wallet-cards-letter.pdf",
  },
} as const;
