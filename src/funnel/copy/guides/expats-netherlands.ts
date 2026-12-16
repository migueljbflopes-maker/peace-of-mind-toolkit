import { GUIDE_PATHS } from "./shared";
import { expatsNetherlandsMeta } from "./meta";
import type { Guide } from "./types";

/** P2 (S2.3): the household plan for people who moved to the Netherlands. */
export const expatsNetherlands: Guide = {
  ...expatsNetherlandsMeta,
  intro: [
    "If you grew up somewhere else, the Dutch emergency advice can feel written for someone who already knows the system: which number to call that isn't 112, what an NL-Alert sounds like, where the BSN is written down. This guide is the plan for the first 72 hours of a power cut or network outage, written for people who moved here.",
    "It is the companion to [the Dutch 72-hour kit list in English](/72-hour-kit-netherlands-english). The kit is what you keep; the plan is what you write down and agree with your household before you need it.",
  ],
  sections: [
    {
      title: "What changes when the network is down",
      blocks: [
        {
          kind: "p",
          text: "Most of what an expat relies on day to day runs through a phone: contacts, maps, the bank app, translation, the school's group chat. In a long power cut the mobile network can stop within hours, once masts run out of backup power. Plan for these to fail at the same time:",
        },
        {
          kind: "ul",
          items: [
            "Calls and messages, including WhatsApp. The phone in your pocket may still work as a torch and a camera.",
            "Card and phone payments. Shops that do open may only take cash, which is why the kit list asks for some.",
            "Maps and route planners. Know your meeting points well enough to walk there without a screen.",
            "Translation apps. Write the few Dutch words you need on paper: your address, the names of medicines, \"allergie\" and what someone is allergic to.",
            "Your contacts. Few people know more than two numbers by heart. That is the main reason for this plan.",
          ],
        },
      ],
    },
    {
      title: "Numbers to write on paper",
      blocks: [
        {
          kind: "p",
          text: "These are the national numbers. Write them on paper and keep the paper with the kit. Next to them, write the local numbers only you can look up.",
        },
        {
          kind: "table",
          caption: "Numbers for a household in the Netherlands",
          head: ["Who", "Number", "When"],
          rows: [
            ["Emergency: police, fire, ambulance", "112", "Life or property in danger, now"],
            ["Police, non-emergency", "0900-8844", "Report something that is not urgent"],
            ["Gas or power outage", "0800-9009", "Report a gas smell or an outage to the grid operator"],
            ["Your huisarts (GP)", "Write it in", "During opening hours"],
            ["Huisartsenpost (out-of-hours GP)", "Write it in", "Evenings, nights and weekends; regional, so look up yours"],
            ["Your embassy or consulate", "Write it in", "Lost passport, an arrest, a death abroad"],
          ],
        },
        {
          kind: "p",
          text: "The huisartsenpost has no single national number: each region has its own. Find yours on your huisarts's website or answering message, and write it down today rather than searching for it on a phone with 5 % battery.",
        },
      ],
    },
    {
      title: "NL-Alert: what it is and what to do when you get one",
      blocks: [
        {
          kind: "p",
          text: "NL-Alert is the Dutch public warning system. It is used for harmful and life-threatening situations: a large fire with smoke, a flood risk, a severe storm, an incident with dangerous substances. The message arrives on mobile phones in the area by cell broadcast, with a loud, penetrating alarm, even when the phone is on silent. It also appears on digital screens at many train, bus, tram and metro stops.",
        },
        {
          kind: "ul",
          items: [
            "You don't need an app or a subscription. It is free and anonymous; there is nothing to sign up for.",
            "Read it straight away and do what it says. The message is written in Dutch; if it has no English part, ask a neighbour rather than wait.",
            "Learn the Dutch for the usual instructions now: \"ga naar binnen\" (go inside), \"sluit ramen en deuren\" (close windows and doors), \"zet ventilatie uit\" (switch off ventilation).",
            "Help others: neighbours who don't read Dutch, older people, anyone without a phone.",
          ],
        },
        {
          kind: "p",
          text: "The government sends a national test message from time to time; the date is announced in advance on [nl-alert.nl](https://www.nl-alert.nl/english). If you got the test, your phone is set up.",
        },
        {
          kind: "note",
          text: "Ventilation matters here: many Dutch homes have mechanical ventilation (WTW). Find its switch now, so you can turn it off when an NL-Alert says to.",
        },
      ],
    },
    {
      title: "Your out-of-country contact",
      blocks: [
        {
          kind: "p",
          text: "Every household plan asks for an \"out-of-area\" contact: one person everyone checks in with, who is not caught up in the same emergency. For an expat that person often lives in another country, and that works in your favour. When local lines are busy, a call or message to a number abroad may get through, and a relative abroad is the person your family back home will ring anyway.",
        },
        {
          kind: "ol",
          items: [
            "Choose one person, and a second in case the first can't be reached.",
            "Write their number with the country code, as you would dial it from the Netherlands.",
            "Tell them they are the contact, and what you'd like them to do: take a message from each of you and pass it on.",
            "Give the number to everyone in the household, including children old enough to use a phone.",
          ],
        },
      ],
    },
    {
      title: "Documents an expat needs copies of",
      blocks: [
        {
          kind: "p",
          text: "The kit list asks for copies of ID documents. If you moved here, the papers that matter are partly Dutch and partly from home:",
        },
        {
          kind: "checklist",
          caption: "Copies for each adult",
          items: [
            "Passport, the photo page",
            "Residence document (verblijfsdocument) from the IND, both sides",
            "Your BSN (citizen service number), as written on a letter from your municipality or the residence document",
            "Health insurance card (zorgpas) and the policy number of your zorgverzekering",
            "Rental contract or mortgage statement, the first page with the address",
            "Birth and marriage certificates, if you have them, especially for children",
          ],
        },
        {
          kind: "p",
          text: "Never write down passwords or DigiD log-in details. For what to copy, what only to list and where to keep the originals, see [the documents checklist](/guides/important-documents-checklist).",
        },
      ],
    },
    {
      title: "Meeting points: one near home, one outside the neighbourhood",
      blocks: [
        {
          kind: "p",
          text: "Agree two places and write them down with the address, so someone who has never been there can find them:",
        },
        {
          kind: "ol",
          items: [
            "Near home, for a fire or a gas leak: a neighbour's door, the corner by the supermarket, a spot you can all walk to in two minutes.",
            "Outside the neighbourhood, for when you can't get back to the street: a library, a sports centre, a relative's house in another town.",
          ],
        },
        {
          kind: "p",
          text: "Walk to both once with the children. If you have a dog, check the second place would let it in.",
        },
      ],
    },
    {
      title: "Kids at school or daycare",
      blocks: [
        {
          kind: "p",
          text: "Ask the school or kinderopvang what they do in an emergency and who may collect your child. Make sure at least two adults on the list can reach the school without a car. Put a card in each child's bag with your names, numbers and any allergy: [what to write on an ICE card](/guides/ice-card) shows what fits.",
        },
        {
          kind: "p",
          text: "For the babysitter or the grandparent visiting from abroad, a single page on the fridge saves the most time: see [the fridge emergency sheet](/guides/fridge-emergency-sheet).",
        },
      ],
    },
    {
      title: "Print it",
      blocks: [
        {
          kind: "p",
          text: "A plan on a phone fails at the moment you need it. Print it, put one copy with the kit and one in the car or at work, and check it twice a year when you check the kit.",
        },
        {
          kind: "example",
          pages: [2],
          caption: "The contacts section of a filled-in Red Folder: contacts, the out-of-area contact and the national numbers, for the Jansens in Eindhoven.",
        },
      ],
    },
  ],
  cta: {
    title: "Write it down once, for your household",
    text: "Answer eight questions, then fill in your contacts, meeting points, medication and documents in a printable folder in English, sized to your household. Your answers stay on this device.",
    label: "Start my household's plan",
  },
};
