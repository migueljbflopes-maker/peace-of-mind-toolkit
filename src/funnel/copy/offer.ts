import type { Angle } from "@/analytics/angle";
import { MEALS_PER_PERSON_PER_DAY } from "../supplyList";

/**
 * The pay-first landing at / (Board #3, 2026-12-24): the 72-hour numbers in
 * the hero, then the Red Folder with its price and a buy button. Kept out of
 * en.ts so it loads with that page's chunk, not with every page.
 */
export const OFFER = {
  cta: (price: string) => `Get my Red Folder: ${price}`,
  heroCheck: "See what my home is missing, free",
  heroNote: "One payment. Full refund within 14 days, no reason needed.",

  checkTitle: "What is your home missing tonight?",
  checkIntro: "Tick what you already have.",
  paperTitle: "On paper",
  paper: [
    { id: "numbers", text: "Phone numbers written down, not only in your phone" },
    { id: "meeting", text: "A meeting point everyone at home knows" },
    { id: "medical", text: "Allergies, medication and doses, for someone who doesn't know you" },
    { id: "shutoffs", text: "Where to shut off water, gas and power" },
    { id: "dutch", text: "What a Dutch emergency alert says, in English" },
  ],
  paperMissing: (n: number, total: number) => `${n} of ${total} missing on paper`,
  paperSell: "The Red Folder has a page or a line ready for every one of these.",
  paperDone: "Your paper side is done. You may not need the Red Folder.",
  shopTitle: "In the cupboard, for 3 days",
  shopOpen: (n: number) => `Show all ${n} things to buy`,
  shopMissing: (n: number, total: number) => `${n} of ${total} still to buy`,

  alertLabel: "NL-Alert",
  alertTitle: "It's 3 a.m. Your phone sounds the alarm. Can you read this?",
  alertTag: "An example we wrote, not a real alert",
  alertText: "Grote brand met giftige rook. Blijf binnen. Sluit ramen en deuren. Zet de ventilatie uit.",
  alertQuestion: "What must you switch off?",
  alertAnswers: ["The gas", "The ventilation", "The lights"],
  alertRight: 1,
  alertYes: "Correct: the ventilation.",
  alertNo: "It was the ventilation.",
  alertEnglish: "Large fire with toxic smoke. Stay indoors. Close windows and doors. Switch off the ventilation.",
  alertWhy: "NL-Alerts are in Dutch, sometimes with a line of English. The Red Folder prints the common phrases with their English, and what to say to 112, with your address on the page.",
  siren: (date: string) => `The sirens are tested on ${date} at 12:00. Know what to do before the day it isn't a test: go inside, close windows and doors, and follow the news.`,

  compareTitle: (price: string) => `The government's plan is free. Here is what ${price} adds.`,
  compareIntro: "If the free plan is enough for you, use it. It's good.",
  compareHead: ["Free government plan", "Red Folder"],
  compare: [
    ["Who lives here, contacts, meeting place", "Yes", "Yes"],
    ["Water, meals and cash for your household", "Rules on the website", "Worked out"],
    ["Medical details", "Special assistance", "Allergies, medication and doses, per person"],
    ["Common alert phrases and 112 sentences in Dutch", "No", "Yes"],
    ["Shopping list with Dutch product names", "No", "Yes"],
    ["Wallet card for each person", "Not in the plan", "Yes"],
    ["EVACUATED sign for the front door", "No", "Yes"],
  ],
  compareSource: "Compared on 25 December 2026 with the plan PDF at",

  /** The Netherlands' two Dutch sheets (scripts/build-mockup.mjs). */
  dutchHero: {
    front: "/mockup/page-9-hero.webp",
    alt: "The alerts sheet of the Red Folder: common NL-Alert phrases in Dutch with their English, and what to say when calling 112",
  },
  dutchPages: [
    { src: "/mockup/page-9.webp", tag: "Bonus · Dutch alerts", caption: "NL-Alert phrases, and what to say to 112" },
    { src: "/mockup/page-10.webp", tag: "Bonus · Shopping list", caption: "The 72-hour list by shop, in Dutch" },
  ],

  sheetTitle: "Your Red Folder",
  sheetText: "About 14 A4 pages. The download opens as soon as you've paid.",
  close: "Close",

  adults: "Adults",
  children: "Children",
  meals: (n: number) => `${n} meals`,
  cash: (n: number) => `€${n} cash`,
  forDays: "For 3 days",

  listSource: `Water, cash and kit items: Dutch government advice. Meals: our estimate, ${MEALS_PER_PERSON_PER_DAY} a day per person.`,

  index: { offer: "The Red Folder", how: "How it works", inside: "What prints" },
  title: (price: string) => `Your family's emergency folder, printed tonight. ${price}, once.`,
  intro: "Print it tonight and fill it in with a pen, or type it in on your phone first. Anyone at home can use it without a signal. A PDF of about 14 A4 pages; binder not included.",
  contentsTitle: "In the PDF",
  contents: [
    "Fridge sheet for sitters, with a medical table for paramedics, headed in Dutch and English",
    "Alerts & 112 in Dutch: the common phrases with their English, and your address to read out",
    "72-hour shopping list by shop, with the Dutch product names",
    "An ICE wallet card for each person",
    "Plan A (stay) and Plan B (leave), with meeting points",
    "Your contacts, allergies, medication and doses, as you fill them in",
    "72-hour supply list, calculated for your household",
    "Where the documents and shut-offs are",
    "EVACUATED door sign and binder label",
  ],
  twoHomes: "For two homes: yours and one other, such as your parents'. Open the link in your receipt on their device within 30 days.",
  buy: (price: string) => `Pay ${price} and download`,
  terms: ["One payment, no subscription", "Edit and download again for 30 days", "What you write in it never leaves your device"],
  seller: "Sold by Shire NL B.V., the Netherlands. Payment by Stripe.",
  fillFirst: "Rather fill it in first? Do that free, and pay only to download",
  cancelled: "You left the payment page. Nothing was charged.",
  cancelledAsk: "What stopped you? One tap, no contact details.",
  cancelledReasons: [
    { a: "price", text: "The price" },
    { a: "see_first", text: "I want to see it first" },
    { a: "method", text: "My payment method wasn't there" },
    { a: "later", text: "Not now" },
  ],
  cancelledStart: "Fill it in free",
  cancelledThanks: {
    price: "Thank you. The check and the list below stay free.",
    see_first: "Fair. Fill it in free and look through your own pages before you pay.",
    method: "Thank you. Email welcome@am-i-ready.com with the method you use and we'll see if we can add it.",
    later: "No problem. Email yourself the list below if it helps.",
  },
  ownedTitle: "You've already bought the Red Folder on this device.",
  ownedCta: "Open my Red Folder",

  how: [
    { title: "Pay once", text: "Stripe takes the payment. We email you a receipt with your download link." },
    { title: "Print it, or fill it in first", text: "Print it blank straight away, or answer the questions on your phone and print it filled in. Allow about 20 minutes for the essentials." },
    { title: "Fridge, wallet, folder", text: "One sheet on the fridge, a card in each wallet, the rest with your kit." },
  ],

  emailTitle: "Not today? Keep the list.",
  emailText: "One email with this 72-hour list, no newsletter. We keep only your email, country and household size, up to 12 months.",

  printedTitle: "Would you rather have it printed, in a red binder, at your door?",
  printedText: (price: string) =>
    `Not on sale yet. We're counting who would want it. Planned price ${price}, with blank pages you fill in by pen, so your details never pass through us.`,
  printedCta: "I'd buy the printed one",
  printedThanks: "Thank you. Nothing was ordered or charged, and we didn't ask for your contact details.",

  barLabel: (price: string) => `Red Folder · ${price} once`,
  barCta: "Get it",
} as const;

/**
 * One hero per ad (`?angle=`), saying the ad's own words first. `lead` is the
 * section that follows it. Anything else, `gov` included, gets `DEFAULT_HERO`.
 */
export interface OfferHero {
  h1: string;
  sub: string;
  lead: "check" | "alert" | "compare";
}

export const DEFAULT_HERO: OfferHero = {
  h1: "When the network goes down, paper still works.",
  sub: "Who to call, where to meet, which medication, what to buy. Your family's 72-hour plan, on paper tonight.",
  lead: "check",
};

export const HEROES: Partial<Record<Angle, OfferHero>> = {
  gov: { ...DEFAULT_HERO, lead: "compare" },
  hackers: {
    h1: "Hackers lock the cloud. Not paper.",
    sub: "Your contacts, your plan and your medication list are on your phone. Put them on paper tonight.",
    lead: "check",
  },
  blackout: {
    h1: "When the phone is dead, the plan is on paper.",
    sub: "Who to call, where to meet, how much water you need. Print it while the power is on.",
    lead: "check",
  },
  fridge: {
    h1: "The one sheet on your fridge that tells anyone what to do.",
    sub: "Your address, 112, who to call, and a medical table for a paramedic, headed in Dutch and English.",
    lead: "check",
  },
  kit: {
    h1: "Your household's whole emergency plan, printed tonight.",
    sub: "Contacts, medication, Plan A and Plan B, shopping list, fridge sheet, wallet cards and door sign.",
    lead: "check",
  },
  alert: {
    h1: "Most of an NL-Alert is in Dutch. Can you read it?",
    sub: "Print the common alert phrases in English, what to say to 112, and your family's 72-hour plan.",
    lead: "alert",
  },
  parents: {
    h1: "If the phones go down, will your parents know what to do?",
    sub: "One purchase covers two homes: yours and theirs. Print it, fill it in together, put it on the fridge.",
    lead: "check",
  },
};

/** /success and /unlock on a device with no answers: print it blank, or fill it in. */
export const BLANK = {
  title: "Print it blank now, or fill it in first",
  text: "Your folder isn't filled in on this device yet. Print the pages now and write on them by hand, or type your answers in and download it again.",
  elsewhere: "Already filled it in on another device? Your answers stay there, so open this link on that device.",
  download: "Download the blank Red Folder (PDF)",
  onDevice: "Made on this device. Nothing was sent to us.",
};
