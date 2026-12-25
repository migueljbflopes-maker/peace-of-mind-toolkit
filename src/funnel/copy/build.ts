import type { Pet } from "../householdCheck";

/**
 * /build (2026-12-25): the second Dutch selling page, on trial beside /.
 * Four taps size the real pages in front of the visitor, then it sells the
 * PDF. The headline comes from the ad (HEROES in offer.ts).
 */
const list = (parts: string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`);
const PET_TEXT: Record<Pet, string> = { none: "", dog: "a dog", cat: "a cat", other: "other pets" };

/** "2 adults, 1 child and a dog". */
export function householdLabel(adults: number, children: number, pets: Pet[]): string {
  const count = (n: number, one: string, many: string) => `${n === 6 ? "6 or more" : n} ${n === 1 ? one : many}`;
  return list([
    count(adults, "adult", "adults"),
    ...(children ? [count(children, "child", "children")] : []),
    ...pets.map((p) => PET_TEXT[p]).filter(Boolean),
  ]);
}

export const BUILD = {
  sub: (price: string) => `Four taps set up your home's emergency folder. See it free, print it for ${price}.`,
  step: (n: number) => `Question ${n} of 4`,
  back: "Back",
  questions: {
    adults: "How many adults live with you, you included?",
    children: "How many children?",
    medication: "Does anyone take daily medication?",
    pets: "Any pets?",
  },
  none: "None",
  sixPlus: "6+",
  yes: "Yes",
  no: "No",
  pets: [
    { label: "None", value: ["none"] },
    { label: "Dog", value: ["dog"] },
    { label: "Cat", value: ["cat"] },
    { label: "Dog and cat", value: ["dog", "cat"] },
    { label: "Other", value: ["other"] },
  ] as { label: string; value: Pet[] }[],
  local: "Your answers stay on this device.",

  figures: (household: string) => `3 days for ${household}`,
  example: "Shown for 2 adults until you answer",
  drawing: "Drawing your page…",
  pageCaption: "A real page of your folder, redrawn after every tap",
  noPages: "Your browser can't draw the pages here. The PDF is not affected.",

  doneTitle: "Your Red Folder is set up.",
  doneText: (pages: number | null, household: string) => `${pages ? `${pages} pages` : "Every page"} for ${household}.`,
  change: "Change an answer",
  cta: (pages: number | null, price: string) => (pages ? `Print my ${pages} pages: ${price}` : `Print my folder: ${price}`),
  ctaNote: "One payment. Full refund within 14 days, no reason needed.",
  fillFirst: "Fill it in on screen first, free",
  pagesTitle: "Your pages",
  pagesHint: "Tap a page to see it larger. The lower part is blurred until you buy, except on the supply list.",
  pageAlt: (n: number, title: string) => `Page ${n}: ${title}`,

  readyTitle: "Already on your pages",
  ready: (o: { children: boolean; pets: boolean }) => [
    "Water, meals and cash for 3 days, worked out for your household",
    "A line in the medical table and a wallet card for each person",
    ...(o.children || o.pets ? [`A page for your ${list([...(o.children ? ["children"] : []), ...(o.pets ? ["pets"] : [])])}`] : []),
    "Common NL-Alert phrases with their English, and what to say to 112",
    "A shopping list by shop, with the Dutch product names",
    "The EVACUATED sign for your door and the binder label",
  ],
  writeTitle: "What you add, by pen or on screen",
  write: ["Names and phone numbers", "Where you meet", "Allergies, medication and doses", "Where the documents and shut-offs are"],
  writeTime: "Allow about 20 minutes for the essentials.",
  twoHomes: "One purchase covers two homes: yours and one other, such as your parents'.",

  sheetText: (pages: number | null, household: string) =>
    pages ? `${pages} A4 pages for ${household}. The download opens as soon as you've paid.` : undefined,
};
