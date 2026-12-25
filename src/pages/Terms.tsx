import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

/**
 * Terms of sale for the Red Folder (post-launch CRO). They describe only
 * what is sold today: one Red Folder PDF, built in the browser, unlocked by
 * a one-time payment. Every line must match the code (CLAUDE.md: "What the
 * app says about privacy and offline matches what the code does"). The
 * price is never written here: /preview shows it from src/config/pricing.ts.
 */
const CONTACT = "welcome@am-i-ready.com";
const SELLER = "Shire NL B.V.";

const h2 = "text-xl font-semibold text-ink md:text-2xl";
const section = "border-t border-rule-strong pt-6";
const p = "mt-3 text-base leading-7 text-ink-muted";
const ul = "mt-3 list-disc space-y-2 pl-5 text-base leading-7 text-ink-muted";

function Mail() {
  return (
    <a href={`mailto:${CONTACT}`} className="text-ink underline underline-offset-4">
      {CONTACT}
    </a>
  );
}

export default function Terms() {
  // The page is loaded lazily, so the browser's own jump to #digital-content
  // (the link next to the consent box on /preview) happens before it exists.
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
  }, [hash]);

  return (
    <div className="flex min-h-[100dvh] flex-col bg-paper text-ink">
      <Navbar />
      <main className="mx-auto w-full max-w-[760px] flex-1 px-4 py-10 md:py-16">
        <p className="font-mono text-[12px] uppercase tracking-[0.08em] text-ink-muted">Last updated: 24 December 2026</p>
        <h1 className="mt-3 text-[30px] font-semibold leading-[1.15] tracking-[-0.015em] md:text-[44px]">Terms of sale</h1>
        <p className={p}>
          These terms cover the Red Folder sold on am-i-ready.com: what you buy, how you pay, your right of withdrawal, and
          what we do if something does not work. They are short on purpose.
        </p>

        <div className="mt-10 space-y-10">
          <section className={section}>
            <h2 className={h2}>1. Who sells it</h2>
            <p className={p}>
              am-i-ready.com is operated by {SELLER}, a company registered in the Netherlands. For anything about your
              purchase, email <Mail />.
            </p>
          </section>

          <section className={section}>
            <h2 className={h2}>2. What you buy</h2>
            <p className={p}>
              The Red Folder is a printable PDF (A4, or US Letter in the United States) whose length depends on your
              household: a cover and a start page, the household folder in six sections, a section for children, pets or
              support needs when they apply, a fridge sheet, and a cut-out kit with an ICE wallet card for each person (at
              least 3), an EVACUATED door sign and a spine label. If you fill it in before you pay, the
              preview shows its number of pages.
            </p>
            <ul className={ul}>
              <li>
                You can pay first and print it blank or fill it in afterwards, or fill it in and preview it for free and pay to
                download. No account is needed.
              </li>
              <li>
                One purchase covers two homes: your own and one other, such as your parents'. Open the link in your receipt on
                their device within 30 days of paying.
              </li>
              <li>
                You can edit and download it again for 30 days after paying. After that the link stops working, and the PDFs you
                downloaded stay yours.
              </li>
              <li>
                Your answers and the PDF are made and kept on your device. They are never uploaded to us. See the{" "}
                <Link to="/privacy" className="text-ink underline underline-offset-4">
                  privacy policy
                </Link>
                .
              </li>
              <li>
                A one-time payment unlocks the download of the clean PDF. There is no subscription and nothing renews.
              </li>
              <li>
                We email you a receipt with a link that unlocks the download on another device. Your answers do not travel
                with it: on a new device you fill the folder in again.
              </li>
            </ul>
          </section>

          <section className={section}>
            <h2 className={h2}>3. Price and payment</h2>
            <p className={p}>
              The price is shown next to the payment button before you pay. It is a one-time price in
              euros, pounds or US dollars depending on your market, and it includes VAT where VAT applies. Payment is handled
              by Stripe; we never see your card details. The contract is made when Stripe confirms your payment.
            </p>
          </section>

          <section className={section}>
            <h2 id="digital-content" className={`${h2} scroll-mt-24`}>
              4. Immediate delivery and your right of withdrawal
            </h2>
            <p className={p}>
              The Red Folder is digital content that is not supplied on a physical medium. It is unlocked for download as soon
              as your payment is confirmed.
            </p>
            <p className={p}>
              You can cancel within 14 days of paying, without giving a reason, and we refund the full price. Use{" "}
              <Link to="/withdraw" className="text-ink underline underline-offset-4">
                Withdraw from contract here
              </Link>
              , which is also at the bottom of our home page and on the page where you download your PDF, or email <Mail />, ideally from the address on your receipt. Any
              clear message is enough. We refund you within 14 days of your message, to the way you paid, and it costs you
              nothing.
            </p>
            <p className={p}>
              If you buy on our Dutch page, this is your statutory right of withdrawal under EU consumer law (Directive
              2011/83/EU), and downloading the PDF does not end it.
            </p>
            <p className={p}>
              On our UK and US pages, you tick a box before you pay to ask for immediate delivery and to acknowledge that any
              statutory 14-day right of withdrawal ends once the PDF is unlocked for download. We confirm this in your receipt
              email. Our own refund above applies all the same.
            </p>
          </section>

          <section className={section}>
            <h2 className={h2}>5. If something does not work</h2>
            <p className={p}>
              If the PDF will not download, open or print properly, email <Mail /> with your receipt. We will fix it or
              refund you.
            </p>
            <ul className={ul}>
              <li>A duplicate charge is refunded in full.</li>
              <li>
                Nothing in these terms limits your legal rights when digital content is faulty or not as described.
              </li>
            </ul>
          </section>

          <section className={section}>
            <h2 className={h2}>6. What the Red Folder is not</h2>
            <p className={p}>
              The Red Folder is an independent tool to help a household organise its own information on paper. It is not
              medical, legal or financial advice, and it is not an official emergency service or government publication. We
              are not affiliated with any government. Where it refers to official guidance, it names the source.
            </p>
            <ul className={ul}>
              <li>In an emergency, call your local emergency number.</li>
              <li>
                You decide what to write in your folder and are responsible for keeping it accurate and current. The supply
                quantities are estimates based on the official guidance for your market.
              </li>
            </ul>
          </section>

          <section className={section}>
            <h2 className={h2}>7. Using your PDF</h2>
            <p className={p}>
              You may print and copy your Red Folder as often as you like for your household, one other home, and
              the people who look after them, such as carers and babysitters. You may not resell the Red Folder or its design, or offer it as a product or
              service of your own.
            </p>
          </section>

          <section className={section}>
            <h2 className={h2}>8. Liability</h2>
            <p className={p}>
              We make the Red Folder with care, but we cannot guarantee how it is used in a real emergency. As far as the law
              allows, our total liability for a purchase is limited to the amount you paid for it. This does not limit
              liability for death or personal injury caused by our negligence, for intent or gross negligence, or any other
              liability that cannot be limited by law.
            </p>
          </section>

          <section className={section}>
            <h2 className={h2}>9. Changes and applicable law</h2>
            <p className={p}>
              We may update these terms. The version in force when you paid applies to your purchase. These terms are governed
              by Dutch law. If you are a consumer living elsewhere in the EU or in the UK, you also keep the protection of the
              mandatory consumer law of your country.
            </p>
          </section>

          <section className={section}>
            <h2 className={h2}>10. Contact</h2>
            <p className={p}>
              {SELLER}, the Netherlands · <Mail />
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
