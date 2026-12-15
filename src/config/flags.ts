/**
 * Feature flags for the Red Folder v1.1 conversion sprint
 * (docs/BOARD_DECISIONS.md, section 1).
 *
 * A module that is switched off stays in the code: its routes, nav items,
 * pricing lines, CTAs and copy are hidden, nothing is deleted. Turning one
 * back on is an owner decision.
 */
export const FLAGS = {
  panicButton: false,
  vault: false, // document upload / encrypted vault UI
  safeTriggers: false, // incl. "consult experts"
  cloudBackup: false, // Backup & Restore / sync
  aiExitRoutes: false, // Plan A/B AI assistance
  libraryInNav: false, // keep /library routes live for SEO, hide from nav
  languageSwitcher: false, // false = the app is English only
  riskCheckFull: false, // false = 6-question version
  // The /preview payment button. Off until the backend that verifies a
  // payment and unlocks the PDF exists (C10, C11): before that a payment
  // would land on no download, and the legacy webhook would still act on it.
  redFolderCheckout: false,
} as const;

export type FlagName = keyof typeof FLAGS;

/** The locale the app is pinned to while the language switcher is off. */
export const FORCED_LOCALE = FLAGS.languageSwitcher ? undefined : ("en" as const);
