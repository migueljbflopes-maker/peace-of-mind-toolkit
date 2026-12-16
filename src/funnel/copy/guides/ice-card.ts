import { GUIDE_PATHS } from "./shared";
import { iceCardMeta } from "./meta";
import type { Guide } from "./types";

/** P5 (S2.5): the ICE wallet card, with 3 blank cards to print (D2). */
export const iceCard: Guide = {
  ...iceCardMeta,
  intro: [
    "An ICE card (\"In Case of Emergency\") is a small card in a wallet, a coat pocket or a school bag that tells a stranger who you are, who to call and what could hurt you. It is read by paramedics, police, teachers on a school trip, or a passer-by, usually when you can't speak for yourself.",
    "It is the smallest emergency document you can own, so the hard part is choosing what fits. This guide gives the six lines that matter, a filled-in example, and three blank cards to print for free.",
  ],
  sections: [
    {
      title: "What ICE means and who reads it",
      blocks: [
        {
          kind: "p",
          text: "ICE started as advice to save an emergency contact in your phone under the name \"ICE\". Phones are now locked, and a locked phone keeps its contacts to itself, so the idea moved back to paper and to the phone's lock screen.",
        },
        {
          kind: "p",
          text: "Think about who will hold the card. A paramedic wants allergies, medication and conditions. A police officer or a hospital receptionist wants a name and someone to call. A teacher on a trip wants both, fast. Everything on the card should make sense to all of them without asking you a question.",
        },
      ],
    },
    {
      title: "The 6 lines that fit",
      blocks: [
        {
          kind: "p",
          text: "A wallet card is about 85 by 55 mm, the size of a bank card. In handwriting that small, six lines is the honest limit:",
        },
        {
          kind: "table",
          caption: "One line each",
          head: ["Line", "What to write", "Example"],
          rows: [
            ["1", "Full name and date of birth", "Sanne Jansen · 21 Jun 2015"],
            ["2", "First contact: name, relation, number with country code", "Eva (mother) +31 6 1234 5600"],
            ["3", "Second contact, in another place if you can", "Marloes (aunt) +31 6 1234 5603"],
            ["4", "Allergies, and what to do", "Peanuts: EpiPen in school bag"],
            ["5", "Medication and conditions", "No daily medication"],
            ["6", "Blood type if known, and the family doctor", "A+ · Dr Bakker 040 123 4567"],
          ],
        },
        {
          kind: "p",
          text: "Write \"none known\" rather than leaving a line empty: an empty line could mean nobody asked. Use the country code on numbers if the card might travel.",
        },
      ],
    },
    {
      title: "Phone lock-screen medical ID vs a paper card",
      blocks: [
        {
          kind: "p",
          text: "UK guidance suggests adding emergency and medical information to your phone, often called ICE or Medical ID. Do it: on iPhone it is Medical ID in the Health app, on Android it is called emergency information, and both can be read from the lock screen without your code.",
        },
        {
          kind: "table",
          caption: "Which one works when",
          head: ["Situation", "Phone medical ID", "Paper card"],
          rows: [
            ["Phone is flat, broken or lost", "No", "Yes"],
            ["Responder doesn't know where to look on your model of phone", "Often not", "Yes"],
            ["A child too young for a phone", "No", "Yes, in the bag"],
            ["You changed a dose this morning", "Yes, if you updated it", "Only if you rewrote it"],
          ],
        },
        {
          kind: "p",
          text: "Use both. They fail in different ways.",
        },
      ],
    },
    {
      title: "One card per person, kids included",
      blocks: [
        {
          kind: "ul",
          items: [
            "Adults: in the wallet, behind the bank card, where someone looking for ID will find it.",
            "Children: in a zipped pocket of the school bag, and a second one in the sports or swim bag. Tell the child it is there.",
            "Older relatives: in the wallet and in the coat they wear most.",
            "A child with an allergy: the card says where the auto-injector is, and the school has a copy.",
          ],
        },
        {
          kind: "p",
          text: "A card is a short version of a bigger page. The long version, with every dose and the address, belongs on [the fridge emergency sheet](/guides/fridge-emergency-sheet).",
        },
      ],
    },
    {
      title: "Five mistakes that make a card useless",
      blocks: [
        {
          kind: "table",
          caption: "Check your card against these",
          head: ["Mistake", "Why it matters", "Fix"],
          rows: [
            ["Only one contact", "That person may be the one in the accident with you, or asleep", "Two contacts who don't live together"],
            ["A number without a country code", "A hospital abroad can't dial it", "Write +31, +44 or +1 in front"],
            ["\"Mum\" instead of a name", "The nurse doesn't know who Mum is", "Name, then relation: \"Marloes Visser, aunt\""],
            ["Medication without a dose", "\"Insulin\" alone doesn't help the doctor", "Name, dose and how often"],
            ["Written in pencil, never updated", "Numbers change; pencil fades", "Pen, and a new card every year"],
          ],
        },
        {
          kind: "p",
          text: "A last check: hand the card to someone who doesn't know you and ask them who they would call. If they hesitate, rewrite it.",
        },
      ],
    },
    {
      title: "Example",
      blocks: [
        {
          kind: "example",
          pages: [8],
          caption: "The cut-out kit of a filled-in Red Folder: an ICE card for each person, an EVACUATED door sign and a binder spine label.",
        },
        {
          kind: "p",
          text: "Cut along the dashed lines and fold or laminate the card. Clear tape over both sides works if you have no laminator. Paper in a wallet wears out: replace it once a year, or whenever a number or dose changes.",
        },
      ],
    },
    {
      title: "Print 3 blank cards",
      blocks: [
        {
          kind: "printable",
          printable: "ice-cards",
          text: "Free, no email asked. Three bank-card-size ICE cards on one page, with cutting lines, to fill in by hand. A4 or US Letter.",
        },
        {
          kind: "p",
          text: "The other people on the card should know they are on it, and that they may get a call from a hospital. If you have to leave home, the [documents checklist](/guides/important-documents-checklist) covers what else to take.",
        },
      ],
    },
  ],
  cta: {
    title: "Three cards per person, already filled in",
    text: "Type your household's details once and print an ICE card for each person, with the fridge sheet and the rest of the Red Folder. Your answers stay on this device.",
    label: "Fill in my ICE cards",
  },
};
