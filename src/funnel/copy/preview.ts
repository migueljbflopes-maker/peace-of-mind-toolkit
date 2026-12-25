import type { Market } from "../markets";

/** The checkout copy of /preview, also used by the pay-first pages. Kept out of en.ts, which every page loads. */
export const PREVIEW = {
  title: "Your Red Folder is ready.",
  ownedSubtitle: "It's paid. Download the clean, printable PDF.",
  subtitle: (market: Market) => `Download the clean, printable PDF for ${market.price.label} — once.`,
  checkout: (market: Market) => `Download my Red Folder — ${market.price.label}`,
  opening: "Opening secure payment…",
  failed: "The payment page did not open. Check your connection and try again.",
  /** Next to every payment button: there is no consent box (owner, 2026-12-25), so the buyer keeps the 14 days and can read so before paying. */
  cancelTerms: "Terms and your 14-day right to cancel",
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
