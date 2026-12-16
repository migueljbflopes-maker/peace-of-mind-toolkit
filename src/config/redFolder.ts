/** What the Red Folder PDF contains (docs/BOARD_DECISIONS.md section 4). */
export const RED_FOLDER_PAGES = [
  "People",
  "Contacts",
  "Plan A / Plan B",
  "72-hour supply list",
  "Documents",
  "House instructions",
] as const;

/** The two bonus sheets printed after the six pages (C9d). */
export const RED_FOLDER_BONUS = "Fridge EMT Sheet, 3 Wallet Cards, Evacuation Door Sign & Binder Label";

/** The whole kit in one line, for the landing, pricing and /preview. */
export const RED_FOLDER_VALUE_STACK = `6-page Red Folder + 2 bonus printable sheets (${RED_FOLDER_BONUS})`;

export const RED_FOLDER_TERMS = ["Works offline", "No account", "No subscription", "One-time payment"] as const;

/** The 8 printed pages, as the landing's contents index (C13). */
export const RED_FOLDER_CONTENTS = [
  "Household & medical",
  "Contacts & wallet cards",
  "Plan A, Plan B & crisis protocols",
  "72-hour supply list (with EXP column)",
  "Documents & accounts index",
  "Utilities & phone SOS",
  "Fridge sheet for sitters and paramedics",
  "3 ICE cards · EVACUATED door sign · spine label",
] as const;
