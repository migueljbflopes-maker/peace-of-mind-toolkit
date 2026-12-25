import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Check } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { track } from "@/analytics/track";
import { HOW_IT_WORKS_ANCHOR, PRICING_ANCHOR } from "@/config/routes";
import { useMarket } from "../markets";
import { mockupFor } from "@/components/RedFolderMockup";
import { GUIDE_UI, LANDING, landingAngleHero, landingFaq } from "../copy/en";
import { guidesForMarket } from "../copy/guides/meta";
import { angleOf, rememberAngle } from "@/analytics/angle";
import { StartCta } from "./StartCta";
import { MockupStack, MockupStrip } from "./MockupStack";
import { PageGallery } from "./PageGallery";
import { Section, mono, wrap } from "./editorial";

/** The contents of the printed pack, as a dossier index: mono, rules, no cards. */
function ContentsIndex() {
  return (
    <div className="font-mono text-[13px] tabular-nums text-ink">
      <p className={`${mono} border-b border-rule-strong pb-2`}>{LANDING.contentsTitle}</p>
      <ol className="sm:columns-2 sm:gap-8">
        {LANDING.contents.map((line, i) => (
          <li key={line} className="flex break-inside-avoid gap-4 border-b border-rule py-2.5">
            <span className="text-ink-muted">{String(i + 1).padStart(2, "0")}</span>
            <span>{line}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Three short facts in a ruled spec line. */
function TrustLine() {
  return (
    <ul className="grid grid-cols-3 border-y border-rule font-mono text-[11px] uppercase leading-4 tracking-[0.1em] text-ink">
      {LANDING.trust.map((t, i) => (
        <li key={t} className={`py-3 pr-2 ${i > 0 ? "border-l border-rule pl-3" : ""}`}>
          {t}
        </li>
      ))}
    </ul>
  );
}

/**
 * The landing page of each market: / (NL), /uk and /us. Board section order
 * (hero, problem, how it works, what you get, what's included, FAQ, final call), set in
 * the civic-utility grammar of C15f: indexed sections on a 12-column grid,
 * one dark band for what's included (no price: /preview shows it), the red kept for the folder and the CTA.
 */
export default function LandingPage() {
  const market = useMarket();
  const copy = market.landing;
  const family = mockupFor(market).family;
  const { search } = useLocation();
  const angle = angleOf(search);
  // Banner message match (C15e): fridge, blackout, kit and hackers get their own hero.
  const hero = angle && angle !== "gov" && angle !== "alert" && angle !== "parents" ? landingAngleHero(market, angle) : copy;
  useEffect(() => {
    rememberAngle(search);
  }, [search]);
  useEffect(() => track("landing_view"), []);
  const paper = market.pdfFormat === "letter" ? "US Letter" : "A4";

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Navbar />
      <main>
        {/* Hero */}
        <section className="pb-12 pt-5 md:pb-20 md:pt-16">
          <div className={`${wrap} grid gap-y-6 md:grid-cols-12 md:gap-x-8`}>
            <div className="md:col-span-7 md:pr-6">
              <p className={`${mono} max-w-[46ch]`}>{hero.eyebrow}</p>
              <h1 className="mt-4 max-w-[15ch] text-[38px] font-semibold leading-[1.05] tracking-[-0.03em] text-ink md:mt-6 md:text-[64px] lg:text-[72px]">
                {hero.h1}
              </h1>
              <p className="mt-4 max-w-[46ch] text-[17px] leading-[26px] text-ink-muted md:hidden">{hero.subShort}</p>
              <p className="mt-7 hidden max-w-[52ch] text-[19px] leading-[30px] text-ink-muted md:block">{hero.sub}</p>
              <div className="mt-6 md:mt-9">
                <StartCta className="w-full md:w-auto" />
                <p className="mt-3 text-sm tabular-nums text-ink-muted">{LANDING.microcopy}</p>
              </div>
              <MockupStrip angle={angle} className="mt-6 md:hidden" />
              <div className="mt-6 max-w-[560px] md:mt-12">
                <TrustLine />
              </div>
            </div>
            <div className="hidden md:col-span-5 md:block">
              <MockupStack angle={angle} className="mt-6 w-[78%] max-w-[380px]" />
              <p className="mt-12 text-center text-xs text-ink-muted">{LANDING.exampleNote(family)}</p>
            </div>
          </div>
          <div className={`${wrap} mt-12 md:mt-20`}>
            <ContentsIndex />
          </div>
        </section>

        {/* 01 · The problem */}
        <Section n={1} label={LANDING.index.problem} title={copy.problemTitle} className="border-t border-rule">
          <ol className="border-t border-rule-strong">
            {copy.problemBullets.map((b, i) => (
              <li key={b} className="grid grid-cols-[3rem_1fr] gap-2 border-b border-rule py-5 text-[18px] leading-7 text-ink md:text-[20px] md:leading-8">
                <span className="font-mono text-sm tabular-nums text-ink-muted md:pt-1">{String(i + 1).padStart(2, "0")}</span>
                <span>{b}</span>
              </li>
            ))}
          </ol>
        </Section>

        {/* 02 · How it works */}
        <Section n={2} id={HOW_IT_WORKS_ANCHOR} label={LANDING.index.how} title={LANDING.howTitle} className="border-t border-rule bg-paper-sunk">
          <ol className="grid gap-px border border-rule bg-rule md:grid-cols-3">
            {LANDING.how.map((step, i) => (
              <li key={step.title} className="bg-paper-sunk p-5 md:p-6">
                <span className="block font-mono text-[44px] font-medium leading-none tabular-nums text-ink md:text-[52px]">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-6 text-lg font-semibold leading-6 text-ink">{step.title}</h3>
                <p className="mt-2 text-base leading-6 text-ink-muted">{step.text}</p>
              </li>
            ))}
          </ol>
          <p className="mt-6 grid max-w-[72ch] gap-1 text-sm leading-6 text-ink-muted md:grid-cols-[6rem_1fr]">
            <span className={mono}>{LANDING.sourceLabel}</span>
            <span>{copy.proof}</span>
          </p>
        </Section>

        {/* 03 · Inside the kit */}
        <section className="border-t border-rule py-14 md:py-24">
          <div className={`${wrap} grid gap-y-6 md:grid-cols-12 md:gap-x-8`}>
            <div className="md:col-span-4">
              <p className={`${mono} flex items-center gap-3 border-t border-rule-strong pt-3`}>
                <span className="tabular-nums">03</span>
                <span aria-hidden>/</span>
                <span>{LANDING.index.kit}</span>
              </p>
              <h2 className="mt-6 text-[28px] font-semibold leading-[1.1] tracking-[-0.02em] text-ink md:text-[40px]">{LANDING.getTitle}</h2>
            </div>
            <p className="max-w-[60ch] text-[17px] leading-7 text-ink-muted md:col-span-6 md:col-start-6 md:pt-[52px]">{LANDING.getIntro(market)}</p>
            <div className="md:col-span-12 md:mt-8">
              <PageGallery />
            </div>
          </div>
        </section>

        {/* 04 · What's included: the one dark band. No price here: it is shown on /preview, next to the visitor's own filled-in folder. */}
        <Section n={4} id={PRICING_ANCHOR} label={LANDING.index.included} title={LANDING.includedTitle} tone="ink">
          <div className="grid gap-10 md:grid-cols-2 md:gap-8">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-paper/70">{LANDING.includedLabel}</p>
              <p className="mt-3 max-w-[46ch] text-[19px] leading-[30px] text-paper" data-testid="included-text">{LANDING.includedText}</p>
              <ul className="mt-6 border-t border-paper/20">
                {LANDING.priceTerms.map((t) => (
                  <li key={t} className="flex items-center gap-3 border-b border-paper/20 py-3 text-[15px] text-paper">
                    <Check className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
                    {t}
                  </li>
                ))}
              </ul>
              <StartCta label={LANDING.priceCta} className="mt-8 w-full sm:w-auto" tone="ink" />
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-paper/70">
                {LANDING.priceListTitle} · {paper}
              </p>
              <ol className="mt-3 border-t border-paper/20 font-mono text-[13px] tabular-nums">
                {LANDING.contents.map((line, i) => (
                  <li key={line} className="flex gap-4 border-b border-paper/20 py-2.5 text-paper">
                    <span className="text-paper/60">{String(i + 1).padStart(2, "0")}</span>
                    <span>{line}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-sm leading-6 text-paper/70" data-testid="value-stack">
                {LANDING.priceIncludes(market)}
              </p>
            </div>
          </div>
        </Section>

        {/* 05 · FAQ */}
        <Section n={5} id="faq" label={LANDING.index.faq} title={LANDING.faqTitle}>
          <div className="border-t border-rule-strong">
            {landingFaq(market).map((item) => (
              <details key={item.q} className="group border-b border-rule">
                <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-6 py-4 text-[17px] font-medium leading-6 text-ink">
                  {item.q}
                  <span aria-hidden className="font-mono text-lg text-ink-muted transition-transform duration-150 group-open:rotate-45">+</span>
                </summary>
                <p className="max-w-[65ch] pb-5 text-base leading-7 text-ink-muted">{item.a}</p>
              </details>
            ))}
          </div>
        </Section>

        {/* Final call to action */}
        <section className="border-t border-rule py-14 md:py-24">
          <div className={`${wrap} grid gap-y-8 md:grid-cols-12 md:items-end md:gap-x-8`}>
            <h2 className="max-w-[20ch] text-[30px] font-semibold leading-[1.08] tracking-[-0.025em] text-ink md:col-span-8 md:text-[48px]">
              {LANDING.finalTitle}
            </h2>
            <div className="md:col-span-4 md:justify-self-end">
              <StartCta className="w-full md:w-auto" />
            </div>
          </div>
        </section>

      </main>
      {/* Guides line (S2.9): a quiet row of the market's guides, outside <main> and the nav */}
      <nav aria-label={GUIDE_UI.guidesLine} className="pb-10" data-testid="landing-guides">
        <div className={`${wrap} flex flex-col gap-x-6 gap-y-1 border-t border-rule pt-3 md:flex-row md:flex-wrap md:items-center`}>
          <span className={mono}>{GUIDE_UI.guidesLine}</span>
          {guidesForMarket(market.id).map((g) => (
            <Link key={g.path} to={g.path} className="inline-flex min-h-[44px] items-center text-[15px] text-ink-muted underline-offset-4 hover:text-ink hover:underline">
              {g.label}
            </Link>
          ))}
        </div>
      </nav>
      <Footer />
    </div>
  );
}
