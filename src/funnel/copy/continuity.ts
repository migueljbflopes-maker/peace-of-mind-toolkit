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
