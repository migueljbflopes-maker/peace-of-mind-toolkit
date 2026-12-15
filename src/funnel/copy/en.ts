import type { Market } from "../markets";
import { MEALS_PER_PERSON_PER_DAY } from "../supplyList";
import { RED_FOLDER_VALUE_STACK } from "@/config/redFolder";

/**
 * Every line of funnel copy on /start, /result, /folder and /preview, in
 * English (CLAUDE.md, conversion sprint: English only). Lines that change
 * by market take the market and read its variables; components never
 * write a price, a unit or an emergency number themselves.
 */

const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

export const START = {
  title: "Household check",
  intro: "Six quick questions. Your answers stay on this device.",
  back: "Back",
  next: "Continue",
  finish: "See my supply list",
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
  cta: "Fill in your Red Folder (10 min)",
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
  back: "Back",
  next: "Next section",
  finish: "Preview my Red Folder",
  saved: "Saved on this device only. Nothing you type here is sent to us.",
  notSaved: "This browser would not save your answers. Keep this page open until you download the PDF.",
  addressLabel: "Home address (optional)",
  addressHint: (market: Market) =>
    `Printed on page 1, for whoever calls ${market.emergencyNumber} for you. Leave it empty to write it in by hand. Saved on this device only.`,
};

export const PREVIEW = {
  title: "Your Red Folder is ready.",
  subtitle: (market: Market) => `Download the clean, printable PDF for ${market.price.label} — once.`,
  checkout: (market: Market) => `Download my Red Folder — ${market.price.label}`,
  opening: "Opening secure payment…",
  failed: "The payment page did not open. Check your connection and try again.",
  guarantee: "14-day refund, no questions.",
  paymentNote: "Payment by Stripe. The PDF is made on this device after payment; your answers are never sent to us.",
  closed: "Payment is not open yet. Your folder stays saved on this device until it is.",
  cancelled: "You left the payment page. Nothing was charged, and your folder is still saved on this device.",
  pageOneCaption: "Page 1, with your answers.",
  alsoInFolder: "Also in your folder",
  blurredLabel: "Pages 2 to 8, blurred until you download",
  watermark: "PREVIEW",
  blurredNote: "Pages 2–8 are shown blurred, with example data. Yours hold your own answers.",
  valueStack: RED_FOLDER_VALUE_STACK,
  backToEdit: "Back to edit your folder",
};

export const DOWNLOAD = {
  preparing: "Preparing your PDF on this device…",
  download: "Download my Red Folder (PDF)",
  share: "Save or share",
  open: "Open the PDF",
  failed: "The PDF could not be made in this browser. Try again, or open this page in Safari or Chrome.",
  retry: "Try again",
  printTip: "Print all 8 pages. Pages 7 and 8 are the fridge sheet and the cut-out kit.",
  onDevice: "Made on this device from your answers. Nothing was sent to us.",
  noFolder: "Your answers are not on this device. They stay where you typed them. Fill in your folder here, then download it.",
  noFolderCta: "Fill in my Red Folder",
};

export const SUCCESS = {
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
    `You're in the ${app} app's browser, which often can't save a PDF. Open this page in Safari or Chrome: tap ··· and choose "Open in browser".`,
};

export const ALREADY_BOUGHT = {
  title: "You've already bought your Red Folder on this device.",
};
