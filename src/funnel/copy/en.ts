import type { Market } from "../markets";
import { MEALS_PER_PERSON_PER_DAY } from "../supplyList";
import { RED_FOLDER_CONTENTS } from "@/config/redFolder";

/**
 * Every line of funnel copy on /start, /result, /folder and /preview, in
 * English (CLAUDE.md, conversion sprint: English only). Lines that change
 * by market take the market and read its variables; components never
 * write a price, a unit or an emergency number themselves.
 */

const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

export const START = {
  title: "Household check",
  intro: "Eight quick questions. Your answers stay on this device.",
  back: "Back",
  next: "Continue",
  finish: "See my supply list",
};

/** The live panel beside /start and /folder, and its one-line phone bar (C15e). */
export const LIVE = {
  title: "Your Red Folder — Live",
  barLabel: "Live",
  kit: "Red Folder",
  savedLocally: "Saved locally",
  /** The phone bar below 400 px. */
  savedShort: "Saved",
  fromAnswers: "Calculated from your answers so far.",
  household: "Household",
  water: "Drinking water, 3 days",
  meals: "Meals, 3 days",
  pets: "Pet food and water",
  medication: "Medication reserve",
  added: "Added",
  notYet: "—",
  pagesTitle: "What's inside",
  people: (n: number) => (n === 1 ? "1 person" : `${n} people`),
  pagesReady: (n: number, total: number) => `${n} of ${total} sections with your answers`,
  bar: (n: number, total: number) => `${n}/${total} sections`,
  familyFallback: "Your household",
  address: "Home address",
  callFirst: "Call first",
  medicalAlerts: "Medical alerts",
  noAlerts: "None entered yet",
  statusFilled: "Filled",
  statusAuto: "Made for you",
  statusOpen: "To fill",
  /** True: what is typed in the builder never leaves the browser (docs/data-inventory.md). */
  localOnly: "Stored only on this device · none of it is sent",
  /** /start: true, except the country and household size if the visitor asks for the list by email. */
  checkFooter: "Saved on this device. Sent only if you ask us to email your list.",
  notSaved: "Not saved",
};

/** What the answers have added to the Red Folder so far (src/funnel/live/unlocks.ts). */
export const UNLOCKS = {
  title: "Built from your answers",
  calculated: (water: string, meals: number, cash: number | null) => `Calculated: ${water} water · ${meals} meals${cash === null ? "" : ` · €${cash} cash`}`,
  calculatedShort: (water: string, meals: number) => `${water} · ${meals} meals`,
  bilingual: { text: "+ Dutch & English responder sheet and door sign", short: "+ Dutch & English sheets" },
  children: { text: "+ Children: school pick-up & school-bag ICE cards", short: "+ Children section" },
  pets: { text: "+ Pet section & fridge quick card", short: "+ Pet section" },
  apartment: { text: "+ Apartment steps: stay high, skip the lift", short: "+ Apartment steps" },
  gas: { text: "+ Gas leak & shut-off steps", short: "+ Gas shut-off steps" },
  pages: (n: number) => `${n} tailored pages ready`,
  pagesShort: (n: number) => `${n} pages`,
  more: "See everything added so far",
};

/** Accessible names of the /start controls. */
export const CHECK_CONTROLS = {
  fewer: (what: string) => `Fewer ${what}`,
  more: (what: string) => `More ${what}`,
  max: "or more",
  country: "Country",
  countryPlaceholder: "Select a country",
};

export const RESULT = {
  eyebrow: "Your result",
  title: "Your 72-hour supply list",
  sizedFor: (n: number, country: string) => `Sized for ${people(n)} in ${country}.`,
  changeAnswers: "Change answers",
  forHousehold: "For your household",
  alsoInKit: "Also in the kit",
  /** The source note: the official rule is credited, the meals are ours. */
  sourceIntro: "From the official guidance (",
  sourceRule: (market: Market) =>
    `): be ready for 72 hours, with ${market.water.officialRule}, and the kit items listed. ` +
    `The number of meals (${MEALS_PER_PERSON_PER_DAY} a day per person) is our practical estimate, not an official figure.`,
  print: "Print this list",
  gapsTitle: "3 gaps in your plan",
  /** The report's spec line (C15f). */
  fiche: { household: "Household", country: "Country", water: "Water", meals: "Meals", duration: "Duration", hours: "72 hours" },
  gapLabel: (n: number) => `Gap ${String(n).padStart(2, "0")}`,
  listTitle: "The list",
  cta: "Fill in your Red Folder (10 min)",
  /** CRO 4, endowed progress: the check already counts. */
  endowed: "Already done: your household and your 72-hour list. 5 short sections left.",
  ctaNote: "Free to fill in. Your answers stay on this device.",
  emailLabel: "Email me this supply list",
  optional: "(optional)",
  emailNote: "We keep only your email, country and household size. Nothing else you answered.",
  emailPlaceholder: "you@example.com",
  emailButton: "Email me this list",
  emailSending: "Sending…",
  emailSent: (email: string) => `We've emailed this list to ${email}. Check your inbox, and the spam folder.`,
  emailRecent: (email: string) => `We already emailed this list to ${email} in the last 24 hours. Check your inbox, and the spam folder.`,
  emailNotSent: (email: string) => `We saved ${email}, but the email could not be sent right now. Print the list above to keep it.`,
  emailRetry: "That didn't go through. Please try again.",
  emailInvalid: "Please enter a valid email address.",
};

export const FOLDER = {
  title: "Your Red Folder",
  section: (n: number, total: number) => `Section ${n}/${total}`,
  /** CRO 3: a way past a section without guilt. True: the PDF prints blank lines. */
  skip: "Skip — it prints as blank lines to fill in by hand",
  back: "Back",
  next: "Next section",
  finish: "Preview my Red Folder",
  saved: "Saved on this device only. Nothing you type here is sent to us.",
  notSaved: "This browser would not save your answers. Keep this page open until you download the PDF.",
  addressLabel: "Home address (optional)",
  addressHint: (market: Market) =>
    `Printed on the cover and the fridge sheet, for whoever calls ${market.emergencyNumber} for you. Leave it empty to write it in by hand. Saved on this device only.`,
  /** Red Folder v2 (V2-3), Netherlands only. */
  postcodeLabel: "Postcode, 4 digits (optional)",
  postcodeHint:
    "Only the 4 digits, such as 3581. The PDF then prints your safety region and its calamity broadcaster. Looked up on this device, never sent.",
  postcodeInvalid: "Use the 4 digits only, such as 3581.",
  postcodeSuggest: (pc: string) => `Use ${pc} from your address`,
  /** Red Folder v2: the promise repeated on every optional block (spec, P1 rules). */
  optionalNote: "Optional. Stays on this device. Leave anything blank and write it by hand after printing.",
  needsLabel: "Needs help in an emergency (optional)",
  needsOptions: [
    { value: "mobility", label: "Mobility" },
    { value: "hearing", label: "Hearing" },
    { value: "vision", label: "Sight" },
  ],
  petsTitle: "Your pets (optional)",
  petName: "Name",
  petSpecies: "Animal",
  addPet: "Add a pet",
  neighboursTitle: "Neighbours (optional)",
  weCheckOn: (n: number) => `Who we check on ${n}`,
  checkOnUs: (n: number) => `Who checks on us ${n}`,
};

export const PREVIEW = {
  title: "Your Red Folder is ready.",
  subtitle: (market: Market) => `Download the clean, printable PDF for ${market.price.label} — once.`,
  checkout: (market: Market) => `Download my Red Folder — ${market.price.label}`,
  opening: "Opening secure payment…",
  failed: "The payment page did not open. Check your connection and try again.",
  /**
   * EU digital content (Consumer Rights Directive art. 16(m)): the buyer asks
   * for immediate delivery and acknowledges the 14-day withdrawal right ends
   * once the PDF is unlocked. Ticked before the payment page opens.
   */
  consent:
    "I want my Red Folder PDF delivered immediately, and I understand that I lose my 14-day right of withdrawal once it is unlocked for download.",
  consentRequired: "Tick the box above to continue to payment.",
  support:
    "If the PDF won't download or print properly, email welcome@am-i-ready.com and we'll fix it or refund you.",
  termsLink: "Terms",
  paymentNote: "Payment by Stripe. The PDF is made on this device after payment; your answers are never sent to us.",
  closed: "Payment is not open yet. Your folder stays saved on this device until it is.",
  cancelled: "You left the payment page. Nothing was charged, and your folder is still saved on this device.",
  pageOneCaption: "Page 1, with your answers.",
  assurancesLabel: "Before you pay",
  includesLabel: "What your PDF includes",
  backToEdit: "Back to edit your folder",
  iceLabel: "Your ICE card, from your answers",
  iceCaption: "One of your ICE cards (one per person), with your answers.",
  /** C15f: the checkout panel. True: the folder and the PDF never leave the browser. */
  checkoutLabel: "Checkout",
  once: "once",
};

/** /preview's page viewer (value showcase, 2026-12-16): the household's real pages, watermarked. */
export const SHOWCASE = {
  label: "Your Red Folder, page by page",
  tabsLabel: "Open at",
  tabs: { fridge: "Fridge sheet", cutout: "ICE cards & door sign", plans: "Plans & 72-hour kit" },
  building: "Laying out your pages on this device…",
  cover: "Cover",
  continued: " (continued)",
  previous: "Previous page",
  next: "Next page",
  pageOf: (n: number, total: number) => `Page ${n} of ${total}`,
  allPages: (total: number) => `All ${total} pages`,
  allPagesLabel: "Every page of your Red Folder",
  thumbLabel: (n: number, title: string) => `Page ${n}: ${title}`,
  note: "Your own answers, laid out exactly as they print. The clean PDF has no PREVIEW mark and prints sharp on A4 or US Letter.",
};

/** /preview's buy box: what this household's PDF holds, from its real page plan. */
export const INCLUDES = {
  title: (pages: number) => `Your ${pages}-page print-ready PDF includes:`,
  counting: "Counting your pages on this device…",
  cover: "Cover + 20-minute start guide",
  core: (n: number) => `${n} household pages: medical, contacts, plans, 72-hour kit, documents, house`,
  modules: (title: string) => `${title} section`,
  fridge: (bilingual: boolean) => (bilingual ? "Fridge responder sheet, Dutch & English" : "Fridge responder sheet"),
  ice: (n: number) => `${n} cut-out ICE wallet cards`,
  door: "Front-door evacuation sign + binder spine label",
  assurances: ["One-time payment · No subscription", "Free edits & re-downloads for 30 days", "Built on this device · Your folder is never uploaded"],
};

export const DOWNLOAD = {
  preparing: "Preparing your PDF on this device…",
  download: "Download my Red Folder (PDF)",
  share: "Save or share",
  open: "Open the PDF",
  failed: "The PDF could not be made in this browser. Try again, or open this page in Safari or Chrome.",
  retry: "Try again",
  printTip: "Print every page. The last two bonus sheets are the fridge sheet and the cut-out kit.",
  onDevice: "Made on this device from your answers. Nothing was sent to us.",
  noFolder: "Your answers are not on this device. They stay where you typed them. Fill in your folder here, then download it.",
  noFolderCta: "Fill in my Red Folder",
};

export const SUCCESS = {
  index: "Receipt · Red Folder",
  verifying: "Checking your payment…",
  title: "Payment received. Your Red Folder is unlocked.",
  emailNote: "We've also emailed you a receipt and a link to unlock the download on another device.",
  emailPending:
    "We could not email your receipt yet. Reload this page in a minute to try again; this device keeps your download unlocked meanwhile.",
  notPaid: "We could not confirm this payment. If you were charged, use the link in your receipt email, or reply to it.",
  unavailable: "We could not check your payment right now. Check your connection and try again.",
  retry: "Check again",
  backToPreview: "Back to my preview",
  surveyTitle: "Two quick questions (one click each)",
  thanks: "Thanks, noted.",
  surveyFailed: "That didn't save. Please try again.",
  yes: "Yes, I'd use this",
  yesShort: "Yes",
  no: "No",
};

export const SURVEY_QUESTIONS = {
  compiler: () => "Want to merge your scanned passports, deeds and insurance policies into this PDF — offline, in your browser?",
  continuity: (priceLabel: string) =>
    `Would you pay ${priceLabel}/year for a yearly review reminder and a trusted-contact notice if you stop responding for months?`,
};

export const UNLOCK = {
  verifying: "Checking your unlock link…",
  title: "Your Red Folder is unlocked on this device.",
  invalid: "This unlock link is not valid. Use the link in your receipt email, or reply to it for help.",
};

export const IN_APP = {
  warning: (app: string) =>
    `${app}'s browser often can't save a PDF. Tap ··· and choose "Open in browser".`,
};

/** Feedback 2026-12-16: free edits and re-downloads for 30 days after payment, on this device. */
export const EDIT = {
  editCta: "Edit details & regenerate PDF",
  editNote: (date: string) => `Free updates until ${date} on this device`,
  banner: (date: string) => `Paid Red Folder active until ${date} — edit anything and re-download free`,
  regenerate: "Generate & download updated PDF",
  expiredTitle: "Your 30 days of free updates have ended.",
  expired: (date: string) =>
    `Your 30 days of free updates ended on ${date}. The PDF you downloaded is still yours to print. To make a new one, buy again from your preview.`,
  backup: "Save local backup (.json)",
  backupNote: "A file with your answers, saved by you. Open it on another device with “Restore backup”. Never sent to us.",
  restore: "Restore backup (.json)",
  restored: "Backup restored on this device.",
  restoreFailed: "That file is not a Red Folder backup.",
};

export const ALREADY_BOUGHT = {
  title: "You've already bought your Red Folder on this device.",
};

/** The landing pages /, /uk and /us (C13). Market lines come from market.landing. */
/**
 * Banner message match (C15e): the hero for `?angle=fridge|blackout|kit|hackers`.
 * `gov` and no angle keep the market's own hero (src/funnel/markets).
 */
export function landingAngleHero(market: Market, angle: "fridge" | "blackout" | "kit" | "hackers") {
  const units = market.water.unitName[1];
  const home = market.landing.household;
  switch (angle) {
    case "fridge":
      return {
        eyebrow: "For babysitters, grandparents and paramedics.",
        h1: "The one sheet on your fridge that tells anyone what to do.",
        sub: `Answer a few questions and print a fridge sheet a babysitter can read to a paramedic in 10 seconds: your address, ${market.emergencyNumber}, allergies, medication and who to call. It comes with your Red Folder. Works offline. Your answers stay on this device.`,
        subShort: `A fridge sheet a babysitter can read to a paramedic: address, ${market.emergencyNumber}, allergies, medication, who to call.`,
      };
    case "blackout":
      return {
        eyebrow: "No network. Phone dead. Now what?",
        h1: "When the phone is dead, the plan is on paper.",
        sub: `48 hours without mobile network: who do you call, where do you meet, how much water do you need? Your Red Folder puts it on paper: contacts, meeting points and a 72-hour supply list in ${units}. Printable in 10 minutes. Works offline.`,
        subShort: `Contacts, meeting points and a 72-hour list in ${units}, on paper for when the network is down.`,
      };
    case "kit":
      return {
        eyebrow: "Printable · 10 minutes",
        h1: `Your ${home}'s complete emergency kit, printed in 10 minutes.`,
        sub: `Household and medical, contacts, Plan A and Plan B, a 72-hour supply list in ${units}, documents, utilities, a fridge sheet, an ICE wallet card for each person and an EVACUATED door sign. Filled in with your answers. Works offline. Your answers stay on this device.`,
        subShort: `Contacts, medication, plans, a 72-hour list in ${units}, a fridge sheet, ICE cards and a door sign.`,
      };
    // The Meta ad "Hackers lock the cloud. Not paper." (December 2026): the same words, then what the folder holds.
    case "hackers":
      return {
        eyebrow: "The offline household pack",
        h1: "Hackers lock the cloud. Not paper.",
        sub: `When accounts or the network go down, your ${home} still has its contacts, medication, meeting points and a 72-hour supply list in ${units}, printed and in a folder. Answer a few questions and see your own pages in 10 minutes. Works offline. Your answers stay on this device.`,
        subShort: "Your contacts, medication and 72-hour plan, printed. Fill it in free in 10 minutes.",
      };
  }
}

/** The quiet line above the nav (C15f): independent, never posing as a government site. */
export const SEAL = (market: Market) => `Independent household tool · Aligned with official ${market.id.toUpperCase()} guidance`;

export const LANDING = {
  cta: "Start my Red Folder — free to fill",
  resume: (section: number, total: number) => `Continue my Red Folder (section ${section}/${total})`,
  microcopy: "Free to build and preview. One-time fee only when you download the PDF.",
  trust: ["Works offline", "No account", "Answers stay on your device"],
  contentsTitle: "Contents",
  contents: RED_FOLDER_CONTENTS,
  exampleNote: (family: string) => `Example: the fictional ${family} family. Yours holds your own answers.`,
  howTitle: "How it works",
  how: [
    { title: "Tell us who lives with you", text: "Adults, kids, pets, medication, type of home. 2 minutes." },
    {
      title: "Fill in your Red Folder",
      text: "Contacts, meeting points, where your documents are. We pre-fill the 72-hour supply list for your household size.",
    },
    { title: "Print it. Put it with your kit.", text: "Paper that works without power, internet or a charged phone." },
  ],
  getTitle: "This is what you get",
  getIntro: (market: Market) =>
    `The Red Folder, sized to your household, and 2 bonus sheets, on ${market.pdfFormat === "letter" ? "US Letter" : "A4"}, filled in with your answers. Slip it into any ring binder.`,
  coverLabel: "The Red Folder",
  coverSub: "Emergency",
  pageCaptions: [
    "Page 1 — Who's in the house",
    "Page 2 — Who to call, and the out-of-area contact",
    "Page 3 — Plan A: stay. Plan B: leave.",
    "Page 4 — Your 72-hour supply list, calculated",
    "Page 5 — Where the documents are",
    "Page 6 — Water, gas, power, and phone SOS",
    "Bonus 1 — The fridge sheet",
    "Bonus 2 — ICE cards, door sign, spine label",
  ],
  fridgeTest: "The 10-second test: could a babysitter read this to a paramedic?",
  /** 04 (post-launch CRO): free to build, the price is shown on /preview next to the filled-in folder. */
  includedTitle: "Free to build. One-time fee to download.",
  includedText:
    "Build and preview your entire Red Folder free — no account, nothing uploaded. One-time payment only when you're ready to download the clean, print-ready PDF. No subscription.",
  priceIncludes: (market: Market) =>
    `A printable PDF (${market.pdfFormat === "letter" ? "US Letter" : "A4"}) sized to your household: the Red Folder, a fridge sheet, an ICE wallet card for each person, an EVACUATED door sign and a spine label.`,
  priceCta: "Start my Red Folder",
  faqTitle: "Questions",
  finalTitle: "10 minutes now, or 10 phone calls when the network is down.",
  /** Editorial section indexes (C15f): "01 / The problem". */
  index: {
    problem: "The problem",
    how: "How it works",
    kit: "Inside the kit",
    included: "What's included",
    faq: "FAQ",
  },
  /** Gallery tags: the six core pages, then the two bonus sheets. */
  pageTags: [
    "Included · Page 01",
    "Included · Page 02",
    "Included · Page 03",
    "Included · Page 04",
    "Included · Page 05",
    "Included · Page 06",
    "Bonus · Fridge sheet",
    "Bonus · Cut-out kit",
  ],
  includedLabel: "How it works",
  priceListTitle: "What you print",
  /** True statements only: see src/pages/Privacy.tsx and docs/data-inventory.md. */
  priceTerms: [
    "Your folder is never uploaded",
    "No account, no subscription",
    "One-time payment, only to download",
  ],
  sourceLabel: "Source",
  footerGuides: "Guides",
  footerContinuity: "Keeping your folder current",
};

/** The landing FAQ (7), with the market's guidance, unit, paper and price. */
export function landingFaq(market: Market): { q: string; a: string }[] {
  const paper = market.pdfFormat === "letter" ? "US Letter" : "A4";
  const unit = market.water.unitName[1];
  return [
    {
      q: `Is this the same as ${market.landing.sameAs}?`,
      a: `No. ${market.landing.guidanceShort} tells you what to prepare. The Red Folder is your ${market.landing.household}'s filled-in version: names, doses, numbers, meeting points, and a supply list sized in ${unit}.`,
    },
    {
      q: "Where is my data stored?",
      a: "Your answers and your PDF are created and kept on this device. We keep your email and purchase record, your survey answers if you give them, your email if you join the waitlist, your household size and country if you ask us to email you the supply list, and a record of the pages visited. See the privacy policy. Switch off Wi-Fi after the page loads if you want to check.",
    },
    {
      q: "Do I need an account?",
      a: "No. After payment you download the PDF here, and we email you a link to unlock the download on another device.",
    },
    {
      q: "Can I use it on another device?",
      a: "Yes, with the unlock link, but you'll fill it in again there. Your answers never travel between devices. That's the point.",
    },
    {
      q: "Can I update it later?",
      a: "Yes, for 30 days after you buy: your answers stay on this device, so edit anything and re-download free. The PDF you downloaded stays yours after that.",
    },
    {
      q: "What exactly do I get?",
      a: `A printable PDF (${paper}) whose length depends on your household: the Red Folder, a fridge sheet for sitters and paramedics, an ICE card for each person's wallet or bag, an EVACUATED door sign and a spine label. Building and previewing is free; you pay once, only to download. No renewal.`,
    },
    {
      q: "What if the PDF doesn't work or won't print?",
      a: "Email welcome@am-i-ready.com and we'll fix it or refund you.",
    },
    ...(market.prioritySupport
      ? [
          {
            q: "Is anyone at home on powered medical equipment?",
            a: "Join the Priority Services Register through your energy supplier and water company. It's free. Your Red Folder prints a reminder box about it on pages 2 and 6.",
          },
        ]
      : []),
  ];
}

/**
 * /continuity: the Offer B smoke test (BOARD_DECISIONS 3.6). A fake door,
 * said plainly: nothing is live, nothing is charged.
 */
export const CONTINUITY = {
  h1: "If something happens to you, would your family know where everything is?",
  sub: "A yearly check that your Red Folder is current, and a notice to the people you choose if you stop responding for months. Your documents stay with you, not on our servers.",
  bullets: [
    "A yearly reminder to review your Red Folder, so the numbers, doses and meeting points stay current.",
    "A notice to up to 3 trusted contacts, only after a multi-step confirmation: several reminders to you, and a verifier you choose who can stop it.",
    "We send only a short message you write, never your documents.",
  ],
  cta: (priceLabel: string) => `Reserve founder price — ${priceLabel}/year`,
  notLive: "Not live yet. Nothing is charged; reserving only puts you on the list.",
  disclaimer: "Not a will or legal estate planning.",
  waitlistTitle: "Reserve the founder price",
  waitlistText: "Not live yet. Leave your email and we'll tell you when it is. No charge.",
  emailLabel: "Email",
  emailPlaceholder: "you@example.com",
  join: "Tell me when it's live",
  joining: "Saving…",
  joined: (email: string) => `Thanks. We'll email ${email} when it's live. Nothing was charged.`,
  failed: "That didn't save. Check your connection and try again.",
  invalid: "Please enter a valid email address.",
  waitlistNote: "We keep only this email, to tell you if it goes live, for up to 12 months. Email welcome@am-i-ready.com and we delete it straight away.",
  back: "Back",
};

/** The pillar guides' fixed words (S2.1); each guide's content is in copy/guides/. */
export const GUIDE_UI = {
  breadcrumb: "Breadcrumb",
  home: "Home",
  contents: "On this page",
  faqTitle: "Questions",
  sourcesTitle: "Sources",
  exampleLabel: (family: string) => `Example · the fictional ${family} family`,
  examplePageAlt: (family: string, n: number) => `Section ${n} of the example Red Folder for the fictional ${family} family`,
  printableA4: "Download A4 (PDF)",
  printableLetter: "Download US Letter (PDF)",
  checklistBox: "Have it?",
  ctaNote: "Free to start. Your answers stay in your browser.",
  guidesLine: "Guides",
};
