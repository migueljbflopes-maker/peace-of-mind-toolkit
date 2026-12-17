import Navbar from "@/components/Navbar";
import { useState } from "react";
import Footer from "@/components/Footer";
import { adsConsent, setAdsConsent } from "@/analytics/googleAds";

/**
 * Privacy policy for the Red Folder v1.1 (C15b). Every line must match the
 * code and docs/data-inventory.md (CLAUDE.md: "What the app says about
 * privacy and offline matches what the code does").
 */
const CONTACT = "welcome@am-i-ready.com";

const h2 = "text-xl font-semibold text-ink md:text-2xl";
const section = "border-t border-rule-strong pt-6";
const p = "mt-3 text-base leading-7 text-ink-muted";

const STORED: { data: string; why: string; basis: string; kept: string }[] = [
  {
    data: "Purchase: your email, the Stripe payment session id, the time of payment, your market (NL, UK or US) and a random unlock token",
    why: "To confirm your payment, unlock the download, send your receipt and the link to unlock it on another device, and help you if something goes wrong",
    basis: "Contract (Art. 6(1)(b)); legal obligation for tax records (Art. 6(1)(c))",
    kept: "As long as tax law requires us to keep sales records (7 years in the Netherlands)",
  },
  {
    data: "Supply list email (optional): your email, country and household size (a number)",
    why: "To email you the 72-hour supply list you asked for, at most once a day",
    basis: "Consent (Art. 6(1)(a)): you type your email and ask for it",
    kept: `Up to 12 months, or deleted straight away when you ask at ${CONTACT}`,
  },
  {
    data: "Waitlist (optional): your email",
    why: "To tell you if the yearly review service goes live. Nothing is charged",
    basis: "Consent (Art. 6(1)(a))",
    kept: `Up to 12 months, or deleted straight away when you ask at ${CONTACT}`,
  },
  {
    data: "Survey after purchase (optional): which question, and yes or no. Stored with your purchase, so it is linked to your email. The same yes or no also goes to Plausible, without your email",
    why: "To decide what to build next",
    basis: "Legitimate interest (Art. 6(1)(f))",
    kept: "As long as your purchase record. Never linked to anything in your folder",
  },
  {
    data: "Page views: the page address, the address you came from, your browser type, a random id that lasts for the browser tab, and your account id if you are signed in to the earlier app",
    why: "To see which pages are used. It contains no answers and no email",
    basis: "Legitimate interest (Art. 6(1)(f))",
    kept: "Up to 12 months",
  },
];

const ON_DEVICE = [
  "Your household check answers and everything you type in the Red Folder builder",
  "The Red Folder PDF itself, which is made in your browser",
  "Photos of documents you attach in the builder, resized in your browser and kept in its storage (IndexedDB). They are embedded into the PDF on your device, never uploaded, and not in the backup file",
  "Which builder section you were on, and the answers to the two survey questions you already gave",
  "Your unlock token and purchase number, so this device can download the PDF again",
  "For the length of a visit (session storage): your market, the campaign tags (UTM) and ad design of the link you came from, and the random page-view id",
  "Your choice on the cookie banner, if it was shown",
];

/** Lets a visitor who accepted the Google Ads cookie take it back. */
function AdsConsentControl() {
  const [consent, setConsent] = useState(() => adsConsent());
  if (consent !== "granted") return null;
  return (
    <p className={p}>
      You accepted the Google Ads cookie.{" "}
      <button
        type="button"
        className="min-h-11 text-ink underline underline-offset-4"
        onClick={() => {
          setAdsConsent("denied");
          setConsent("denied");
        }}
      >
        Withdraw consent
      </button>
      . Nothing more is sent to Google, and the tag is gone after you reload. To remove the cookie already set, delete
      Google's cookies for this site in your browser settings.
    </p>
  );
}

export default function Privacy() {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-paper text-ink">
      <Navbar />
      <main className="mx-auto w-full max-w-[760px] flex-1 px-4 py-10 md:py-16">
        <p className="font-mono text-[12px] uppercase tracking-[0.08em] text-ink-muted">Last updated: 15 December 2026</p>
        <h1 className="mt-3 text-[30px] font-semibold leading-[1.15] tracking-[-0.015em] md:text-[44px]">Privacy policy</h1>
        <p className={p}>
          The Red Folder is made in your browser. What you type about your household stays on your device. This page says
          exactly what reaches our servers, why, and for how long.
        </p>

        <div className="mt-10 space-y-10">
          <section className={section}>
            <h2 className={h2}>Your answers and your PDF never reach us</h2>
            <p className={p}>
              Your household check answers, everything you type in the Red Folder builder (names, dates of birth, allergies,
              medication, contacts, meeting points, document locations, house instructions, your home address) and the PDF
              made from them are created and kept in your browser on this device. They are never sent to our servers, to
              analytics or to an advertiser. If you clear your browser data, they are gone; we cannot recover them.
            </p>
            <p className={p}>
              The only exception is one you choose: if you ask us to email you the 72-hour supply list, we receive your email,
              your country and your household size (a number), so we can send the list sized for your household.
            </p>
          </section>

          <section className={section}>
            <h2 className={h2}>What we store on our servers</h2>
            <p className={p}>Our database runs on Supabase. It holds only this:</p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead>
                  <tr className="border-b border-rule-strong font-mono text-[11px] uppercase tracking-[0.06em] text-ink-muted">
                    <th className="py-2 pr-4 font-medium">Data</th>
                    <th className="py-2 pr-4 font-medium">Why</th>
                    <th className="py-2 pr-4 font-medium">Legal basis (GDPR)</th>
                    <th className="py-2 font-medium">How long</th>
                  </tr>
                </thead>
                <tbody>
                  {STORED.map((row) => (
                    <tr key={row.data} className="border-b border-rule align-top">
                      <td className="py-3 pr-4 text-ink">{row.data}</td>
                      <td className="py-3 pr-4 text-ink-muted">{row.why}</td>
                      <td className="py-3 pr-4 text-ink-muted">{row.basis}</td>
                      <td className="py-3 text-ink-muted">{row.kept}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className={p}>
              Like any website, our host and our server functions receive your IP address and browser type with each request,
              to deliver the page and protect the service. We do not store them in the tables above.
            </p>
          </section>

          <section className={section}>
            <h2 className={h2}>What stays in your browser</h2>
            <ul className="mt-3 border-t border-rule">
              {ON_DEVICE.map((item) => (
                <li key={item} className="border-b border-rule py-2.5 text-base leading-7 text-ink-muted">
                  {item}
                </li>
              ))}
            </ul>
            <p className={p}>
              This is ordinary browser storage, not encrypted: anyone who can use this browser profile can read it. Fill in
              the Red Folder on your own device.
            </p>
          </section>

          <section className={section}>
            <h2 className={h2}>Analytics and cookies</h2>
            <p className={p}>
              We count page views and funnel steps with Plausible. It sets no cookies. Each request carries your IP address
              and browser type, which Plausible uses to count unique visitors without storing them. It receives the page
              address without its query (only campaign tags are kept), the other website you came from (its domain only),
              your market, which of our ad designs brought you (if any), how far you scrolled and how long you stayed, and for some steps a section number and whether you
              chose to fill that section in by hand, a survey yes or no, the price paid, or which of our guides you were reading when you clicked its button. Never an answer from your folder.
            </p>
            <p className={p}>
              Google Ads is used only if you accept our cookie banner. Then the Google tag loads on our pages, sets a Google
              advertising cookie, receives the page address without its query, your IP address, your browser details and,
              if you came from an ad, its click id, and is told when a purchase completes (its value and currency). It never
              receives your answers or your email. If you decline, nothing is sent to Google.
            </p>
            <AdsConsentControl />
            <p className={p}>We do not use Google Analytics, a Facebook or Meta pixel, or any other tracker.</p>
          </section>

          <section className={section}>
            <h2 className={h2}>Who processes data for us</h2>
            <ul className="mt-3 border-t border-rule">
              {[
                ["Stripe", "Takes your payment. We never see your card details."],
                ["Resend", "Sends your receipt and unlock link and the supply list; if the yearly service goes live, one notice to the waitlist."],
                ["Supabase", "Hosts our database and the server functions above."],
                ["Cloudflare", "Hosts the website."],
                ["Plausible", "Cookieless analytics, as above."],
                ["Google", "Ads conversion only, and only after you accept the cookie banner."],
              ].map(([name, what]) => (
                <li key={name} className="flex gap-4 border-b border-rule py-2.5 text-base leading-7">
                  <span className="w-28 shrink-0 font-medium text-ink">{name}</span>
                  <span className="text-ink-muted">{what}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className={section}>
            <h2 className={h2}>Your rights</h2>
            <p className={p}>
              Under the GDPR you can ask for a copy of the data we hold about you, ask us to correct or delete it, object to
              processing based on legitimate interest, and withdraw consent at any time (for the Google Ads cookie, with the
              withdraw link above, which appears once you have accepted). Email{" "}
              <a href={`mailto:${CONTACT}`} className="text-ink underline underline-offset-4">
                {CONTACT}
              </a>{" "}
              from the address concerned. We delete supply-list and waitlist emails straight away on request. You can also
              complain to your data protection authority (in the Netherlands, the Autoriteit Persoonsgegevens).
            </p>
          </section>

          <section className={section}>
            <h2 className={h2}>If you had an account on the earlier version</h2>
            <p className={p}>
              The earlier account-based app is no longer offered or linked from this site. If you created an account
              before, it may hold your risk check answers, supply plans, encrypted vault and plans, and emergency contacts;
              risk check answers were sent to an AI provider to write your results. That data stays while the account
              exists. Email{" "}
              <a href={`mailto:${CONTACT}`} className="text-ink underline underline-offset-4">
                {CONTACT}
              </a>{" "}
              to have it deleted.
            </p>
          </section>

          <section className={section}>
            <h2 className={h2}>Contact</h2>
            <p className={p}>
              Shire NL B.V., which operates am-i-ready.com from the Netherlands, is the data
              controller. Questions about this policy:{" "}
              <a href={`mailto:${CONTACT}`} className="text-ink underline underline-offset-4">
                {CONTACT}
              </a>
              .
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
