import type { Market } from "../markets";

/** The checkout copy of /preview, also used by the pay-first pages. Kept out of en.ts, which every page loads. */
export const PREVIEW = {
  title: "Your Red Folder is ready.",
  ownedSubtitle: "It's paid. Download the clean, printable PDF.",
  subtitle: (market: Market) => `Download the clean, printable PDF for ${market.price.label} — once.`,
  checkout: (market: Market) => `Download my Red Folder — ${market.price.label}`,
  opening: "Opening secure payment…",
  failed: "The payment page did not open. Check your connection and try again.",
  /**
   * EU digital content (Consumer Rights Directive art. 16(m)): the buyer asks
   * for immediate delivery and acknowledges the 14-day withdrawal right ends
   * once the PDF is unlocked. Ticked before the payment page opens, in the UK
   * and the US only: Dutch buyers are not asked and keep that right.
   */
  consent:
    "I want my Red Folder PDF delivered immediately, and I understand that I lose my statutory 14-day right of withdrawal once it is unlocked for download. The 14-day refund below still applies.",
  consentRequired: "Tick the box above to continue to payment.",
  support:
    "Not for you? Email welcome@am-i-ready.com within 14 days of paying for a full refund. No reason needed.",
  termsLink: "Terms",
  /** Where there is no consent box: the buyer must still be able to read about the right before paying. */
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
