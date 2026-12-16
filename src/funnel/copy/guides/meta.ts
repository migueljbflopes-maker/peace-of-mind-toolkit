import type { MarketId } from "@/funnel/markets/types";
import { GUIDE_PATHS } from "./paths";
import type { GuideMeta } from "./types";

/**
 * What the rest of the site needs to know about each guide without its body
 * (SEO_MASTERPLAN S2.1): head, structured data (FAQ, sources, headline),
 * footer and landing links. Kept apart from the guide bodies so the
 * landing's bundle carries a few kilobytes, not the 7 guides; the bodies
 * load with the guide page. Each body file spreads its meta. No market
 * data is imported here, so src/seo/routes.ts and the e2e specs can read
 * it without the build's settings.
 */

export const kitNetherlandsMeta: GuideMeta = {
  slug: "72-hour-kit-netherlands-english",
  path: GUIDE_PATHS.kitNl,
  market: "nl",
  title: "Noodpakket list in English: the Dutch 72-hour kit, checked",
  description:
    "The Denk Vooruit 72-hour emergency kit list in English, with litres of water and meals for your household. Sources linked. Print-ready.",
  label: "72-hour kit in the Netherlands (in English)",
  eyebrow: "Guide · Netherlands · Noodpakket",
  h1: "The Dutch 72-hour emergency kit (noodpakket), in English",
  faq: [
    {
      q: "Is there an English version of the Denk Vooruit advice?",
      a: "Yes. The campaign has an English website, english.denkvooruit.nl, with the emergency kit advice in English. This page summarises the kit list and links to it and to the same list on government.nl.",
    },
    {
      q: "How much water do I need for 72 hours?",
      a: "The Dutch government's rule is 3 litres of water per person per day. For 3 days that is 9 litres per person: 18 litres for two people, 36 litres for a family of four.",
    },
    {
      q: "Do I need to buy a ready-made noodpakket?",
      a: "No. The government asks you to have the items, not to buy a particular kit. Most of the list is already in your home; a ready-made kit is fine too, but check it against the list and add water, food and what your household needs.",
    },
  ],
  // The NL market's sources (src/funnel/markets/nl.ts); guides.test.ts keeps them equal.
  sources: [
    {
      label: "Government of the Netherlands: What does the emergency kit contain?",
      href: "https://www.government.nl/documents/question-and-answer/the-emergency-kit",
    },
    {
      label: "Denk Vooruit: Putting together an emergency kit",
      href: "https://english.denkvooruit.nl/prepare-yourself/putting-together-an-emergency-kit",
    },
  ],
};

export const expatsNetherlandsMeta: GuideMeta = {
  slug: "netherlands-emergency-plan-expats",
  path: GUIDE_PATHS.expatsNl,
  market: "nl",
  title: "72-hour emergency plan for expats in the Netherlands",
  description:
    "What to write down before a power or network outage in NL: 112, NL-Alert, an out-of-country contact, BSN and insurance details, meeting points.",
  label: "Emergency plan for expats in the Netherlands",
  eyebrow: "Guide · Netherlands · For expats",
  h1: "Your 72-hour emergency plan in the Netherlands, if you're not Dutch",
  faq: [
    {
      q: "What is the non-emergency police number in the Netherlands?",
      a: "0900-8844. Use 112 only when life or property is in danger right now.",
    },
    {
      q: "Do I need an app to get NL-Alert?",
      a: "No. NL-Alert reaches mobile phones in the area by cell broadcast. It is free and anonymous and needs no app or sign-up.",
    },
    {
      q: "Who should be my out-of-area contact if my family lives abroad?",
      a: "One person who is not in the same emergency, often a relative in your home country. Write their number with the country code and make sure everyone in the household has it on paper.",
    },
  ],
  sources: [
    { label: "NL-Alert: information in English", href: "https://www.nl-alert.nl/english" },
    { label: "Denk Vooruit: This is how you'll be alerted", href: "https://english.denkvooruit.nl/prepare-yourself/this-is-how-youll-be-alerted" },
    {
      label: "Government of the Netherlands: What does the emergency kit contain?",
      href: "https://www.government.nl/documents/question-and-answer/the-emergency-kit",
    },
  ],
};

export const planUkMeta: GuideMeta = {
  slug: "uk-household-emergency-plan",
  path: GUIDE_PATHS.planUk,
  market: "uk",
  title: "Household emergency plan (UK): a filled-in example to copy",
  description:
    "A real household emergency plan, filled in: contacts, medication, meeting points, a 3-day water list in litres and what to do in a power cut.",
  label: "Household emergency plan (UK)",
  eyebrow: "Guide · United Kingdom · Household plan",
  h1: "A household emergency plan, filled in",
  faq: [
    {
      q: "What should a household emergency plan include in the UK?",
      a: "UK guidance asks for escape routes and a meeting point, a backup plan for anyone who needs extra support, neighbours to check on, a paper list of key phone numbers and medication, and copies of important documents kept with the plan.",
    },
    {
      q: "How much water should I store for an emergency in the UK?",
      a: "Plan for 3 litres of drinking water per person per day, for 3 days, plus extra for cooking and washing. That is 9 litres per person, 36 litres for a family of four.",
    },
    {
      q: "What number do I call in a power cut?",
      a: "105 in England, Scotland and Wales, or 03457 643643 in Northern Ireland. Call 999 if someone is in immediate danger.",
    },
  ],
  sources: [
    { label: "UK Government: Be ready for emergencies", href: "https://beready.campaign.gov.uk/be-ready-for-emergencies/" },
    { label: "Priority Services Register", href: "https://www.thepsr.co.uk/" },
  ],
};

export const fridgeSheetMeta: GuideMeta = {
  slug: "fridge-emergency-sheet",
  path: GUIDE_PATHS.fridgeSheet,
  market: null,
  title: "Fridge emergency sheet: what to write on it (free blank)",
  description:
    "One page on the fridge: allergies, medication and doses, GP, address and who to call. What to put on it, a filled-in example and a blank to print.",
  label: "Fridge emergency sheet",
  eyebrow: "Guide · Fridge sheet",
  h1: "The fridge emergency sheet",
  faq: [
    {
      q: "What should be on a fridge emergency sheet?",
      a: "The home address with postcode or ZIP code, the emergency number, and for each person their name, date of birth, allergies, medication with doses, conditions, the family doctor and two people to call.",
    },
    {
      q: "What should I not put on a fridge sheet?",
      a: "Nothing that helps a stranger more than a paramedic: no PINs, passwords, alarm codes, bank details or passport numbers.",
    },
    {
      q: "Is a fridge sheet the same as Vial of Life or Message in a Bottle?",
      a: "It does the same job in plain view. Those schemes keep a form inside the fridge with a sticker on the door and are run locally; if one runs where you live, join it as well.",
    },
  ],
  sources: [
    { label: "North East Ambulance Service (NHS): Message in a bottle", href: "https://www.neas.nhs.uk/community-learning/message-bottle" },
    { label: "St. Louis Park Fire Department (Minnesota): File of Life", href: "https://www.stlouisparkmn.gov/government/departments-divisions/fire-department/file-of-life" },
    { label: "Vial of Life (Wikipedia)", href: "https://en.wikipedia.org/wiki/Vial_of_Life" },
  ],
};

export const iceCardMeta: GuideMeta = {
  slug: "ice-card",
  path: GUIDE_PATHS.iceCard,
  market: null,
  title: "ICE card: what to write on an In Case of Emergency card",
  description:
    "What fits on a wallet-sized ICE card and what doesn't: contacts, allergies, medication, blood type. Filled-in example and 3 blank cards to print.",
  label: "ICE wallet card",
  eyebrow: "Guide · ICE card",
  h1: "What to write on an ICE card",
  faq: [
    {
      q: "What should I write on an ICE card?",
      a: "Six lines: your name and date of birth, two contacts with their relation and number, allergies, medication and conditions, and your blood type if known with your family doctor.",
    },
    {
      q: "Is a phone Medical ID enough?",
      a: "It helps, but it fails if the phone is flat, broken or lost, or if the responder doesn't know where to look. Keep a paper card as well.",
    },
    {
      q: "Should children carry an ICE card?",
      a: "Yes, in a zipped pocket of the school bag, especially a child with an allergy. Tell the child it is there and give the school a copy.",
    },
  ],
  sources: [{ label: "UK Government: Be ready for emergencies", href: "https://beready.campaign.gov.uk/be-ready-for-emergencies/" }],
};

export const documentsMeta: GuideMeta = {
  slug: "important-documents-checklist",
  path: GUIDE_PATHS.documents,
  market: null,
  title: "Important documents checklist for emergencies",
  description:
    "Which documents to copy, where to keep the originals and what to list instead of copying. Country notes for the Netherlands, UK and US.",
  label: "Important documents checklist",
  eyebrow: "Guide · Documents",
  h1: "Which documents to copy before an emergency, and where to keep them",
  faq: [
    {
      q: "Which documents should I copy for an emergency?",
      a: "For each person: passport or ID card, residence permit if you have one, driving licence, birth and marriage certificates, health insurance card, a medication list, and the policy page of your home insurance and tenancy or mortgage.",
    },
    {
      q: "Should I copy bank cards and passwords?",
      a: "No. Write down only the bank's name and the number to block a card. Never write down card numbers, PINs or passwords.",
    },
    {
      q: "Where should I keep the original documents?",
      a: "In one fire-resistant box or bag that everyone in the household knows about, near the way out and not where it can flood. Write its location on your household plan.",
    },
  ],
  sources: [
    {
      label: "Government of the Netherlands: What does the emergency kit contain?",
      href: "https://www.government.nl/documents/question-and-answer/the-emergency-kit",
    },
    { label: "UK Government: Be ready for emergencies", href: "https://beready.campaign.gov.uk/be-ready-for-emergencies/" },
    { label: "Ready.gov: Safeguard Critical Documents and Valuables", href: "https://www.ready.gov/collection/safeguard-critical-documents-valuables" },
  ],
};

export const emergencyBinderUsMeta: GuideMeta = {
  slug: "us-emergency-binder",
  path: GUIDE_PATHS.binderUs,
  market: "us",
  title: "Family emergency binder: what goes in it (with example)",
  description:
    "The 8 sections of a family emergency binder, a filled-in example, and what to keep out of it. Prints on US Letter for a 3-ring binder.",
  label: "Family emergency binder",
  eyebrow: "Guide · United States",
  h1: "What goes in a family emergency binder",
  faq: [
    {
      q: "What size binder do I need for a family emergency binder?",
      a: "A 1-inch 3-ring binder holds the 8 sections with room for the Ready.gov plan card and a few sheet protectors. The pages print on US Letter.",
    },
    {
      q: "Should I put my Social Security number in the emergency binder?",
      a: "No. A binder is meant to be easy to grab, which also makes it easy to read. Write where the Social Security cards are kept, not the numbers.",
    },
    {
      q: "How often should I update the binder?",
      a: "Whenever medication, a phone number or a school changes, and once a year at a fixed date. Replace stored water at the same time.",
    },
  ],
  sources: [
    { label: "Ready.gov: Make a Plan", href: "https://www.ready.gov/plan" },
    { label: "Ready.gov: Build a Kit", href: "https://www.ready.gov/kit" },
    {
      label: "Ready.gov: Family Emergency Communication Plan card",
      href: "https://www.ready.gov/sites/default/files/2025-06/family-communication-plan_fillable-card.pdf",
    },
    {
      label: "Ready.gov: Safeguard Critical Documents and Valuables",
      href: "https://www.ready.gov/collection/safeguard-critical-documents-valuables",
    },
  ],
};

/** In sitemap order. */
export const GUIDE_META: readonly GuideMeta[] = [
  kitNetherlandsMeta,
  expatsNetherlandsMeta,
  planUkMeta,
  fridgeSheetMeta,
  iceCardMeta,
  documentsMeta,
  emergencyBinderUsMeta,
];

export function guideMetaByPath(path: string): GuideMeta | undefined {
  return GUIDE_META.find((g) => g.path === path);
}

/** Guides linked from each market's footer and landing (S2.9): its own first. */
const BY_MARKET: Record<MarketId, string[]> = {
  nl: [GUIDE_PATHS.kitNl, GUIDE_PATHS.expatsNl, GUIDE_PATHS.fridgeSheet, GUIDE_PATHS.documents],
  uk: [GUIDE_PATHS.planUk, GUIDE_PATHS.fridgeSheet, GUIDE_PATHS.iceCard, GUIDE_PATHS.documents],
  us: [GUIDE_PATHS.binderUs, GUIDE_PATHS.fridgeSheet, GUIDE_PATHS.iceCard, GUIDE_PATHS.documents],
};

export function guidesForMarket(market: MarketId): GuideMeta[] {
  return BY_MARKET[market].map((p) => guideMetaByPath(p)!);
}
