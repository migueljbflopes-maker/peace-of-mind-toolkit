import { MARKETS } from "@/funnel/markets/registry";
import { GUIDE_PATHS, waterTable } from "./shared";
import { emergencyBinderUsMeta } from "./meta";
import type { Guide } from "./types";

/** P7 (S2.6): the US family emergency binder, with the Smiths as the example. */
export const emergencyBinderUs: Guide = {
  ...emergencyBinderUsMeta,
  intro: [
    "A family emergency binder is a few printed pages that hold what your household would need to know if the power, the phones or the house itself were gone: who lives here, what medication they take, who to call, where to meet and where the shutoffs are. It is not a shelf of supplies. It is the paper that tells someone else, or a stressed version of you, what to do.",
    "Below are the 8 sections we use, a filled-in example from the Smith family in Columbus, Ohio, what never to put in a binder, and the parts of the [Ready.gov](https://www.ready.gov/plan) plan it covers. Everything prints on US Letter and fits a standard 3-ring binder.",
  ],
  sections: [
    {
      title: "The 8 sections",
      blocks: [
        {
          kind: "p",
          text: "Each section is one page, so you can update one without reprinting the rest. Put them in this order: the first three are what a neighbor, a babysitter or a first responder needs in the first minutes.",
        },
        {
          kind: "table",
          caption: "One page per section",
          head: ["Section", "What it holds"],
          rows: [
            ["1. Household and medical", "Each person's name, date of birth, allergies, medication with dose, blood type if known"],
            ["2. Contacts and numbers", "Local contacts, an out-of-town contact, the doctor, the school, 911 and the Poison Help line"],
            ["3. Plans", "Where to shelter at home, where to meet if you can't get in, where to go if you have to leave"],
            ["4. Supplies", "What is in the kit, where it is, and the water and food sized to your household"],
            ["5. Documents", "Which documents you copied, and where the originals are"],
            ["6. House and phone", "Water, gas and power shutoffs; pets; the things only you know about the house"],
            ["7. Fridge sheet", "A one-page summary for the fridge door, for anyone who walks in"],
            ["8. Wallet cards and labels", "In-case-of-emergency (ICE) cards for every wallet, and tabs for the binder"],
          ],
        },
        {
          kind: "p",
          text: "Sections 7 and 8 are taken out of the binder and used elsewhere: one page goes on the fridge, the cards go in wallets and backpacks. The rest stays together.",
        },
      ],
    },
    {
      title: "A filled-in example: the Smith family",
      blocks: [
        {
          kind: "p",
          text: "The Smiths are an example household we made up: Michael, Laura, their daughter Emma, and Milo the cat, in a house in Columbus. Laura carries an EpiPen for bee stings, Emma has an inhaler for asthma, and Michael takes a daily blood pressure tablet. Those three lines are the reason the binder exists: a babysitter or a neighbor has to find them in seconds.",
        },
        {
          kind: "example",
          pages: [1, 2, 3],
          caption: "The Smith family's household, contacts and plans pages",
        },
        {
          kind: "ul",
          items: [
            "The medical page puts medication and allergies in the first columns, not at the bottom.",
            "The contacts page names a neighbor with a spare key, the family doctor, Emma's school, and an out-of-town contact: Michael's sister Susan in Indianapolis.",
            "The plans page has two meeting points: Dave Miller's porch next door if they can't get into the house, and the public library parking lot if the street is closed. It also says where they shelter for a tornado warning: the basement corner by the furnace.",
          ],
        },
      ],
    },
    {
      title: "What not to put in it",
      blocks: [
        {
          kind: "p",
          text: "A binder sits on a shelf where guests, contractors and babysitters can open it. Treat it as a page anyone might read, and leave out what would let a stranger open an account or empty one.",
        },
        {
          kind: "table",
          caption: "Keep out of the binder",
          head: ["Leave out", "Write instead"],
          rows: [
            ["Full Social Security numbers", "\"Social Security cards: in the safe\""],
            ["Passwords, PINs, security answers", "Nothing. Use a password manager with an emergency-access contact"],
            ["Card and bank account numbers", "The bank's name and the phone number to report a lost card"],
            ["Copies of passports or the deed", "Which documents you copied, and where the copies are kept"],
          ],
        },
        {
          kind: "note",
          text: "Copies of documents belong in a separate sealed envelope or a fire-resistant box, not in the binder everyone uses. The [important documents checklist](/guides/important-documents-checklist) says which ones to copy and which only to list.",
        },
      ],
    },
    {
      title: "Where to keep it",
      blocks: [
        {
          kind: "ol",
          items: [
            "One place everyone in the house knows, near the way out: a hall closet shelf or next to the go-bag, not a drawer in the home office.",
            "Not in the basement if your area floods, and not in a locked safe: someone has to be able to grab it in a hurry.",
            "Tell the people in section 2 where it is: the neighbor with the key and the out-of-town contact.",
            "Keep a second copy of pages 1 to 3 in the car or at work, so the medical and contact pages exist outside the house.",
            "Put the fridge sheet on the fridge door, and an ICE card in every wallet and school backpack.",
          ],
        },
      ],
    },
    {
      title: "Your family communication plan, filled in",
      blocks: [
        {
          kind: "p",
          text: "[Ready.gov](https://www.ready.gov/plan) asks every household to answer four questions with the people they live with. The binder is where the answers end up in writing.",
        },
        {
          kind: "table",
          caption: "The four Ready.gov questions, and where the binder answers them",
          head: ["Question", "Where it goes", "The Smiths' answer"],
          rows: [
            ["How will we receive emergency alerts and warnings?", "Section 3", "Wireless Emergency Alerts on both phones"],
            ["What is our shelter plan?", "Section 3", "Basement corner by the furnace"],
            ["What is our evacuation route?", "Section 3", "Library parking lot, then Susan's house in Indianapolis"],
            ["What is our family communication plan?", "Section 2", "Everyone texts Susan, who passes the news on"],
          ],
        },
        {
          kind: "p",
          text: "Two parts of that plan matter most. First, an out-of-town contact: after a local disaster it can be easier to reach someone in another city than across town, so everyone calls or texts the same person. Second, text before you call: a short text often gets through when the network is too busy for a voice call.",
        },
        {
          kind: "p",
          text: "Ready.gov also publishes a [fillable family communication plan card](https://www.ready.gov/sites/default/files/2025-06/family-communication-plan_fillable-card.pdf). If you use it, put a copy in section 2 and give one to each person.",
        },
      ],
    },
    {
      title: "Water and food for 3 days, in gallons",
      blocks: [
        {
          kind: "p",
          text: `Ready.gov's kit list starts with water: ${MARKETS.us.water.perPersonPerDay} gallon per person per day, for several days, for drinking and sanitation. For a 3-day supply that is:`,
        },
        waterTable("us", "Water for 3 days"),
        {
          kind: "ul",
          items: [
            "Food: a 3-day supply that needs no fridge and no cooking, and a manual can opener.",
            "Pets count too: add water and food for each animal. For the Smiths that means cat food and extra water for Milo.",
            "Medication: someone who takes something every day needs more than the 3 days, so write the refill date in section 1.",
            "Write where the water is stored on the supplies page, and the date you last replaced it.",
          ],
        },
        {
          kind: "example",
          pages: [4],
          caption: "The Smith family's supplies page",
        },
      ],
    },
    {
      title: "Free printables or a binder made for your family",
      blocks: [
        {
          kind: "p",
          text: "You can build a good binder for free. Ready.gov's plan card covers section 2 and part of section 3, and our blank [fridge sheet](/guides/fridge-emergency-sheet) and [ICE wallet cards](/guides/ice-card) cover sections 7 and 8. Print them, fill them in by hand, and put them behind tabs.",
        },
        {
          kind: "table",
          caption: "The honest comparison",
          head: ["", "Free printables", "Our Red Folder"],
          rows: [
            ["Price", "Free", "One-time purchase"],
            ["Filled in", "By hand", "Once, on screen; each page uses the same answers"],
            ["Sized to your household", "You do the math", "Water, food and pets worked out for your family"],
            ["Your answers stored by us", "No", "No: they stay in your browser"],
            ["Updating", "Rewrite the page", "Change the answer, print again"],
          ],
        },
        {
          kind: "p",
          text: "If you would rather answer the questions once and print a binder sized to your family, the button below starts the household check. If not, the free pages and this guide are enough to start tonight.",
        },
      ],
    },
  ],
  cta: {
    title: "Or fill it in once and print a binder sized to your family",
    text: "Answer a few questions about your household. Each page of the binder uses the same answers, sized for your family. Your answers stay in your browser.",
    label: "Start my family's binder",
  },
};
