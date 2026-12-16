import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { track } from "@/analytics/track";
import { HOW_IT_WORKS_ANCHOR, PRICING_ANCHOR } from "@/config/routes";
import { useMarket } from "../markets";
import { mockupFor } from "@/components/RedFolderMockup";
import { LANDING, landingAngleHero, landingFaq } from "../copy/en";
import { angleOf, rememberAngle } from "@/analytics/angle";
import { StartCta } from "./StartCta";
import { MockupStack, MockupStrip } from "./MockupStack";
import { PageGallery } from "./PageGallery";

const eyebrow = "font-mono text-[12px] uppercase leading-snug tracking-[0.08em] text-ink-muted md:text-[13px]";
const h2 = "text-[26px] font-semibold leading-[1.2] tracking-[-0.01em] text-ink md:text-[34px]";
const section = "border-t border-rule py-14 md:py-20";
const wrap = "mx-auto w-full max-w-[1200px] px-4 md:px-6";

/** The contents of the printed pack, as a dossier index: mono, rules, no cards. */
function ContentsIndex() {
  return (
    <div className="font-mono text-[13px] tabular-nums text-ink">
      <p className="border-b border-rule-strong pb-2 text-[12px] uppercase tracking-[0.08em] text-ink-muted">{LANDING.contentsTitle}</p>
      <ol>
        {LANDING.contents.map((line, i) => (
          <li key={line} className="flex gap-4 border-b border-rule py-2">
            <span className="text-ink-muted">{String(i + 1).padStart(2, "0")}</span>
            <span>{line}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function TrustLine() {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono md:gap-x-0 text-[12px] uppercase tracking-[0.06em] text-ink-muted">
      {LANDING.trust.map((t, i) => (
        <li key={t} className={i > 0 ? "md:ml-3 md:border-l md:border-rule-strong md:pl-3" : ""}>
          {t}
        </li>
      ))}
    </ul>
  );
}

/**
 * The landing page of each market: / (NL), /uk and /us (C13, launch spec
 * and docs/DESIGN_SYSTEM.md). Board section order: hero, problem, how it
 * works, what you get, price, FAQ, final call to action.
 */
export default function LandingPage() {
  const market = useMarket();
  const copy = market.landing;
  const family = mockupFor(market).family;
  const { search } = useLocation();
  const angle = angleOf(search);
  // Banner message match (C15e): fridge, blackout and kit get their own hero.
  const hero = angle && angle !== "gov" ? landingAngleHero(market, angle) : copy;
  useEffect(() => {
    rememberAngle(search);
  }, [search]);
  useEffect(() => track("landing_view"), []);

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Navbar />
      <main>
        {/* 1. Hero */}
        <section className="pb-10 pt-6 md:pb-20 md:pt-16">
          <div className={`${wrap} grid gap-y-5 md:grid-cols-12 md:gap-x-6`}>
            <div className="md:col-span-6 md:pt-6">
              <p className={eyebrow}>{hero.eyebrow}</p>
              <h1 className="mt-3 max-w-[16ch] text-[32px] font-semibold leading-[36px] tracking-[-0.015em] text-ink md:mt-5 md:text-[56px] md:leading-[60px]">
                {hero.h1}
              </h1>
              <p className="mt-3 max-w-[52ch] text-base leading-6 text-ink-muted md:hidden">{hero.subShort}</p>
              <p className="mt-6 hidden max-w-[52ch] text-[19px] leading-[30px] text-ink-muted md:block">{hero.sub}</p>
              <div className="mt-5 md:mt-8">
                <StartCta className="w-full md:w-auto" />
                <p className="mt-3 text-sm tabular-nums text-ink-muted">{LANDING.microcopy(market)}</p>
              </div>
              <MockupStrip angle={angle} className="mt-5 md:hidden" />
              <div className="mt-6 md:mt-8">
                <TrustLine />
              </div>
            </div>
            <div className="hidden md:col-span-6 md:block md:pl-10">
              <MockupStack angle={angle} className="mt-10 w-[72%] max-w-[400px]" />
              <p className="mt-10 text-center text-xs text-ink-muted">{LANDING.exampleNote(family)}</p>
            </div>
            <div className="md:col-span-6 md:col-start-7 md:pl-10">
              <ContentsIndex />
            </div>
          </div>
        </section>

        {/* 2. Problem */}
        <section className={section}>
          <div className={`${wrap} grid gap-8 md:grid-cols-12`}>
            <h2 className={`${h2} md:col-span-6`}>{copy.problemTitle}</h2>
            <ul className="space-y-4 text-[17px] leading-7 text-ink md:col-span-5 md:col-start-8">
              {copy.problemBullets.map((b) => (
                <li key={b} className="border-l-2 border-rule-strong pl-4">
                  {b}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 3. How it works */}
        <section id={HOW_IT_WORKS_ANCHOR} className={`${section} scroll-mt-16`}>
          <div className={wrap}>
            <h2 className={h2}>{LANDING.howTitle}</h2>
            <ol className="mt-8 border-t border-rule-strong">
              {LANDING.how.map((step, i) => (
                <li key={step.title} className="grid gap-2 border-b border-rule py-6 md:grid-cols-12 md:gap-6">
                  <span className="font-mono text-[40px] leading-none text-ink-muted md:col-span-2 md:text-[56px]">{String(i + 1).padStart(2, "0")}</span>
                  <div className="md:col-span-8">
                    <h3 className="text-xl font-semibold text-ink">{step.title}</h3>
                    <p className="mt-1 max-w-[60ch] text-base leading-7 text-ink-muted">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-6 max-w-[70ch] text-sm leading-6 text-ink-muted">{copy.proof}</p>
          </div>
        </section>

        {/* 4. This is what you get */}
        <section className={section}>
          <div className={wrap}>
            <h2 className={h2}>{LANDING.getTitle}</h2>
            <p className="mb-10 mt-3 max-w-[60ch] text-base leading-7 text-ink-muted">{LANDING.getIntro(market)}</p>
            <PageGallery />
          </div>
        </section>

        {/* 5. Price */}
        <section id={PRICING_ANCHOR} className={`${section} scroll-mt-16`}>
          <div className={`${wrap} max-w-[760px]`}>
            <div className="rounded-xl border border-rule bg-paper-raised p-6 md:p-10">
              <h2 className={`${h2} tabular-nums`}>{LANDING.priceTitle(market)}</h2>
              <p className="mt-3 text-base leading-7 text-ink-muted">{LANDING.priceText}</p>
              <p className="mt-4 text-base leading-7 text-ink" data-testid="value-stack">
                {LANDING.priceIncludes(market)}
              </p>
              <StartCta label={LANDING.priceCta} className="mt-6 w-full sm:w-auto" />
            </div>
          </div>
        </section>

        {/* 6. FAQ */}
        <section id="faq" className={section}>
          <div className={`${wrap} max-w-[760px]`}>
            <h2 className={h2}>{LANDING.faqTitle}</h2>
            <div className="mt-6 border-t border-rule-strong">
              {landingFaq(market).map((item) => (
                <details key={item.q} className="group border-b border-rule py-4">
                  <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-medium text-ink">
                    {item.q}
                    <span aria-hidden className="font-mono text-ink-muted group-open:rotate-45 transition-transform duration-150">+</span>
                  </summary>
                  <p className="mt-2 max-w-[65ch] text-base leading-7 text-ink-muted">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Final call to action */}
        <section className={section}>
          <div className={`${wrap} max-w-[760px] text-center`}>
            <h2 className={h2}>{LANDING.finalTitle}</h2>
            <StartCta className="mt-8 w-full sm:w-auto" />
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
