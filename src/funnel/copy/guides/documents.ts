import { GUIDE_PATHS } from "./shared";
import { documentsMeta } from "./meta";
import type { Guide } from "./types";

/** P6 (S2.8): which documents to copy, list or keep, with notes for NL, UK and US. */
export const documents: Guide = {
  ...documentsMeta,
  intro: [
    "Every official emergency list has one line about documents: in the Netherlands \"copies of ID documents\", in the UK \"printed copies of important documents\", in the US \"safeguard critical documents\". None says which ones, or what to do with the originals. After a fire, a flood or a hurried evacuation, those papers are what you need to prove who you are, claim on insurance and get medication again.",
    "This guide splits documents into three groups: the ones to copy, the ones only to list, and the originals. Then it adds what differs in the Netherlands, the United Kingdom and the United States.",
  ],
  sections: [
    {
      title: "Copy these",
      blocks: [
        {
          kind: "p",
          text: "These are the papers you would need in the first days to prove identity, get care and find somewhere to stay. Make a paper copy of each for every person, and keep the copies together with your household plan.",
        },
        {
          kind: "checklist",
          caption: "Copies, per person",
          items: [
            "Passport or national ID card, the photo page",
            "Residence permit or visa, both sides, if you live in a country you are not a citizen of",
            "Driving licence, both sides",
            "Birth certificate, and marriage or civil partnership certificate",
            "Health insurance card and the policy number",
            "A list of medication with doses, and the latest repeat prescription",
            "Home insurance policy: the page with the policy number and the insurer's claims number",
            "Rental contract or mortgage statement: the page that shows your name and the address",
          ],
        },
        {
          kind: "p",
          text: "A photo on your phone is a good second copy, but not the only one: in a long power cut the phone goes flat before you reach a printer.",
        },
      ],
    },
    {
      title: "List these, don't copy them",
      blocks: [
        {
          kind: "p",
          text: "Some documents are more dangerous to copy than to lose. For these, write down only what they are and where to find them: the name of the bank, the insurer or the pension fund, and a phone number. That is enough to start a claim or block a card, and useless to a thief.",
        },
        {
          kind: "table",
          caption: "Write down where, not what",
          head: ["Document", "Write down", "Never write down"],
          rows: [
            ["Bank accounts and cards", "Bank name, the bank's phone number to block a card", "Card numbers, PINs, online banking log-ins"],
            ["Pensions and investments", "Provider name and phone number", "Account numbers in full, passwords"],
            ["Insurance (life, car, travel)", "Insurer, policy number, claims phone number", "Log-ins to the insurer's website"],
            ["Government log-ins (DigiD, Government Gateway, Login.gov)", "That you have one, and the recovery email", "Username and password"],
            ["Wills and powers of attorney", "Who holds the original: a notary, a solicitor, a lawyer", "Nothing else"],
          ],
        },
      ],
    },
    {
      title: "Where to keep originals",
      blocks: [
        {
          kind: "ol",
          items: [
            "One place in the home that everyone knows: a fire-resistant document box or bag, not a drawer you share with old post.",
            "The box is light enough to carry, near the way out, and not in a cellar that can flood.",
            "Write where it is on your household plan, so someone else can find it if you are not there.",
            "Originals that are hard to replace and that you never need at short notice (property deeds, a will) can live with a notary, a solicitor or in a bank deposit box. Write down which one.",
          ],
        },
        {
          kind: "p",
          text: "If you have to leave in a hurry, take the copies in the grab bag and the box if there is time. Copies you can replace; a passport takes weeks.",
        },
      ],
    },
    {
      title: "Netherlands",
      blocks: [
        {
          kind: "ul",
          items: [
            "The Dutch kit list asks for copies of ID documents and a list of important phone numbers: see [the Dutch 72-hour kit in English](/72-hour-kit-netherlands-english).",
            "Your BSN (citizen service number) is on your passport or ID card if you are Dutch, and on the residence document or a letter from your municipality if you are not. Write it on the list.",
            "Health insurance (zorgverzekering): copy the zorgpas and write the insurer's phone number.",
            "If you moved here: the IND residence document, both sides. See [the emergency plan for expats](/guides/netherlands-emergency-plan-expats).",
            "DigiD: never write down the password. Note only that you have one.",
          ],
        },
      ],
    },
    {
      title: "United Kingdom",
      blocks: [
        {
          kind: "ul",
          items: [
            "UK guidance asks you to keep printed copies of important documents, such as passports, birth certificates and insurance policies, ideally with your household emergency plan.",
            "Write down each person's NHS number and National Insurance number on the list, not on the fridge sheet.",
            "Copy the home insurance schedule and the tenancy agreement or mortgage statement.",
            "If someone is on the Priority Services Register, note the reference your supplier gave you.",
            "For the plan itself, see [a household emergency plan, filled in](/uk/guides/household-emergency-plan).",
          ],
        },
      ],
    },
    {
      title: "United States",
      blocks: [
        {
          kind: "ul",
          items: [
            "Ready.gov asks households to safeguard critical documents: identification, financial and legal papers, medical information and contacts.",
            "Social Security: keep the card itself with the originals. On the list, write only the last four digits.",
            "Health insurance and Medicare or Medicaid cards: copy both sides.",
            "Homeowners or renters insurance: the policy number and the claims phone number.",
            "Immunization records for children, which schools and shelters may ask for.",
            "For a binder that holds all of this, see [what goes in a family emergency binder](/us/guides/emergency-binder).",
          ],
        },
      ],
    },
    {
      title: "Example",
      blocks: [
        {
          kind: "example",
          pages: [5],
          caption: "The documents section of a filled-in Red Folder: where the originals are, which copies are in the folder, and what is listed instead.",
        },
        {
          kind: "p",
          text: "The page does not hold any document. It holds the answer to \"where is it?\", which is the question you can't answer from memory in an emergency.",
        },
      ],
    },
  ],
  cta: {
    title: "Write down where everything is, once",
    text: "Fill in where the originals are and which copies you keep, with the rest of your household's plan, on printable pages. Your answers stay on this device.",
    label: "Start my household's folder",
  },
};
