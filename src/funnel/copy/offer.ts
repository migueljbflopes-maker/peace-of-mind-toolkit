import { MEALS_PER_PERSON_PER_DAY } from "../supplyList";

/**
 * The pay-first landing at / (Board #3, 2026-12-24): the 72-hour numbers in
 * the hero, then the Red Folder with its price and a buy button. Kept out of
 * en.ts so it loads with that page's chunk, not with every page.
 */
export const OFFER = {
  h1: "When the network goes down, paper still works.",
  sub: "What your home needs for 72 hours:",
  adults: "Adults",
  children: "Children",
  meals: (n: number) => `${n} meals`,
  cash: (n: number) => `€${n} cash`,
  forDays: "For 3 days",
  heroCta: "Show my full list, free",
  heroCtaOpen: "See the list below",
  heroNote: (price: string) => `No email, no account. The full Red Folder is ${price}, once.`,

  listTitle: "Your 72-hour list",
  listSource: `Water, cash and kit items: Dutch government advice. Meals: our estimate, ${MEALS_PER_PERSON_PER_DAY} a day per person.`,
  bridge: "That's what to buy. It doesn't say who to call, where to meet or which medication, and your phone may be dead.",
  bridgeCta: "Put the rest on paper",

  index: { offer: "The Red Folder", how: "How it works", inside: "What prints" },
  title: (price: string) => `Your household's emergency folder, as a PDF you print. ${price}, once.`,
  intro: "Print it tonight and fill it in with a pen, or type it in on your phone first. Anyone at home can use it without a signal. About a dozen A4 pages; binder not included.",
  contentsTitle: "In the PDF",
  contents: [
    "Fridge sheet for sitters, with the medical table for paramedics in Dutch and English",
    "An ICE wallet card for each person",
    "Plan A (stay) and Plan B (leave), with meeting points",
    "Your contacts, allergies, medication and doses, as you fill them in",
    "72-hour supply list, calculated for your household",
    "Where the documents and shut-offs are",
    "EVACUATED door sign and binder label",
  ],
  twoHomes: "For two homes: yours and one other, such as your parents'. Open the link in your receipt on their device within 30 days.",
  buy: (price: string) => `Get the Red Folder: ${price}`,
  terms: ["One payment, no subscription", "Edit and download again for 30 days", "What you write in it never leaves your device"],
  seller: "Sold by Shire NL B.V., the Netherlands. Payment by Stripe.",
  fillFirst: "Rather fill it in first? Do that free, and pay only to download",
  cancelled: "You left the payment page. Nothing was charged.",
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
};

/** /success and /unlock on a device with no answers: print it blank, or fill it in. */
export const BLANK = {
  title: "Print it blank now, or fill it in first",
  text: "Your folder isn't filled in on this device yet. Print the pages now and write on them by hand, or type your answers in and download it again.",
  elsewhere: "Already filled it in on another device? Your answers stay there, so open this link on that device.",
  download: "Download the blank Red Folder (PDF)",
  onDevice: "Made on this device. Nothing was sent to us.",
};
