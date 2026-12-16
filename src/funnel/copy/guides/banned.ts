/**
 * Phrases no guide may use (SEO_MASTERPLAN S2.1): the landing's banned list
 * (e2e/sprint-landing.spec.ts) plus the stock phrases of generated content.
 * Checked on the guide sources (guides.test.ts) and on the rendered pages
 * (e2e/guides.spec.ts). Case-insensitive.
 */
export const GUIDE_BANNED = [
  "peace of mind",
  "Before It's Too Late",
  "Life can change in an instant",
  "Preparedness made simple",
  "global instability",
  "thousands of households",
  "Panic Button",
  "Encrypted Vault",
  "Safe Triggers",
  "in today's uncertain world",
  "unlock",
  "ultimate guide",
  "everything you need to know",
  "game-changer",
  "stay safe out there",
  "official am-i-ready",
] as const;

export function bannedIn(text: string): string[] {
  const lower = text.toLowerCase();
  return GUIDE_BANNED.filter((p) => lower.includes(p.toLowerCase()));
}
