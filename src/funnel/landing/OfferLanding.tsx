import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { mockupFor } from "@/components/RedFolderMockup";
import { track } from "@/analytics/track";
import { angleOf, currentAngle, rememberAngle } from "@/analytics/angle";
import { HOW_IT_WORKS_ANCHOR, PRICING_ANCHOR } from "@/config/routes";
import { PRINTED_BINDER_PRICE_LABEL } from "@/config/pricing";
import { useMarket } from "../markets";
import type { HouseholdCheck } from "../householdCheck";
import { hasFolder } from "../folderPresence";
import { loadCheck, saveCheck } from "../storage";
import { GUIDE_UI, LANDING, landingFaq } from "../copy/en";
import { DEFAULT_HERO, HEROES, OFFER } from "../copy/offer";
import { guidesForMarket } from "../copy/guides/meta";
import { MockupStack, MockupStrip } from "./MockupStack";
import { PageGallery } from "./PageGallery";
import { BuyBox, ownedHref } from "./BuyBox";
import { BuySheet } from "./BuySheet";
import { HomeCheck } from "./HomeCheck";
import { AlertTest } from "./AlertTest";
import { useStartTarget } from "./StartCta";
import { Section, h2, mono, wrap } from "./editorial";

const red =
  "inline-flex items-center justify-center rounded-[4px] bg-dossier px-6 text-center text-base font-semibold text-white transition-colors duration-150 hover:bg-dossier-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

/** Back from Stripe without paying: nothing was charged, and one tap on why. */
function Cancelled({ startHref }: { startHref: string }) {
  const [reason, setReason] = useState<keyof typeof OFFER.cancelledThanks | null>(null);
  // The pressed button is gone: the focus goes to its answer.
  const thanks = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (reason) thanks.current?.focus({ preventScroll: true });
  }, [reason]);
  return (
    <div className="border-b border-rule bg-paper-sunk">
      <div role="status" className={`${wrap} py-3 text-[15px] leading-6 text-ink`}>
        <p className="font-medium">{OFFER.cancelled}</p>
        {reason ? (
          <p ref={thanks} tabIndex={-1} className="outline-none">
            {OFFER.cancelledThanks[reason]}{" "}
            {reason === "see_first" && (
              <Link to={startHref} className="font-medium underline underline-offset-4">
                {OFFER.cancelledStart}
              </Link>
            )}
          </p>
        ) : (
          <>
            <p className="text-ink-muted">{OFFER.cancelledAsk}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {OFFER.cancelledReasons.map(({ a, text }) => (
                <button
                  key={a}
                  type="button"
                  className="min-h-11 rounded-[4px] border border-rule-strong bg-paper-raised px-3 text-sm font-medium hover:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink"
                  onClick={() => {
                    track("cancel_reason", { a });
                    setReason(a);
                  }}
                >
                  {text}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** What the price adds to the free government plan, line by line. */
function Compare({ price }: { price: string }) {
  return (
    <section data-testid="compare" className="border-t border-rule py-10 md:py-20">
      <div className={wrap}>
        <h2 className={`${h2} max-w-[24ch]`}>{OFFER.compareTitle(price)}</h2>
        <p className="mt-3 text-[17px] leading-7 text-ink-muted">{OFFER.compareIntro}</p>
        <table className="mt-6 w-full max-w-[860px] border-collapse text-left text-[15px] leading-5 text-ink md:text-base md:leading-6">
          <thead>
            <tr className="border-b border-rule-strong align-bottom">
              <td />
              {OFFER.compareHead.map((head) => (
                <th key={head} scope="col" className="w-[24%] py-2 pl-3 text-[13px] font-semibold leading-4 md:text-base">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {OFFER.compare.map(([what, free, ours]) => (
              <tr key={what} className="border-b border-rule align-top">
                <th scope="row" className="py-3 font-normal">
                  {what}
                </th>
                <td className="py-3 pl-3 text-ink-muted">{free}</td>
                <td className="py-3 pl-3 font-semibold">{ours}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-4 text-xs leading-5 text-ink-muted">
          {OFFER.compareSource}{" "}
          <a href="https://english.denkvooruit.nl/prepare-yourself/make-an-emergency-plan" target="_blank" rel="noopener noreferrer" className="text-ink underline underline-offset-2">
            english.denkvooruit.nl
          </a>
        </p>
      </div>
    </section>
  );
}

/** "I'd buy the printed one": one count, no email, nothing for sale. */
function PrintedInterest() {
  const [counted, setCounted] = useState(false);
  return (
    <section className="border-t border-rule bg-paper-sunk py-10 md:py-14">
      <div className={`${wrap} grid gap-y-5 md:grid-cols-12 md:items-end md:gap-x-8`}>
        <div className="md:col-span-8">
          <h2 className="max-w-[28ch] text-[22px] font-semibold leading-7 tracking-[-0.01em] text-ink md:text-[28px] md:leading-9">{OFFER.printedTitle}</h2>
          <p className="mt-3 max-w-[60ch] text-base leading-7 text-ink-muted">{OFFER.printedText(PRINTED_BINDER_PRICE_LABEL)}</p>
        </div>
        <div className="md:col-span-4 md:justify-self-end">
          {counted ? (
            <p role="status" className="text-base leading-6 text-ink">
              {OFFER.printedThanks}
            </p>
          ) : (
            <Button
              variant="outline"
              className="h-12 w-full rounded-[4px] border-ink bg-transparent px-6 text-ink hover:bg-ink hover:text-paper md:w-auto"
              onClick={() => {
                track("printed_interest");
                setCounted(true);
              }}
            >
              {OFFER.printedCta}
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}

/** Phones: the price, one tap away, while neither the hero's button nor the buy box is on screen. */
function PriceBar({ price, onBuy }: { price: string; onBuy: () => void }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const hero = document.getElementById("hero-cta");
    const offer = document.getElementById(PRICING_ANCHOR);
    if (!hero || !offer || typeof IntersectionObserver === "undefined") return;
    const visible = new Map<Element, boolean>([[hero, true], [offer, false]]);
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries) visible.set(e.target, e.isIntersecting);
      setShown(![...visible.values()].some(Boolean));
    });
    observer.observe(hero);
    observer.observe(offer);
    return () => observer.disconnect();
  }, []);
  if (!shown) return null;
  return (
    <div
      data-testid="price-bar"
      className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-4 border-t border-rule-strong bg-paper-raised px-4 py-2 pb-[max(8px,env(safe-area-inset-bottom))] print:hidden md:hidden"
    >
      <span className="text-[15px] font-medium tabular-nums text-ink">{OFFER.barLabel(price)}</span>
      <button type="button" onClick={onBuy} className={`${red} h-11`}>
        {OFFER.barCta}
      </button>
    </div>
  );
}

/**
 * The Dutch landing page since Board #3 (2026-12-24; second round 2026-12-25).
 * Every ad angle has its own hero and first section. Each buy button opens
 * the payment panel in place; the free check shows what is missing at home,
 * and five of those things are what the folder prints. Pay first, then print
 * it blank or fill it in; filling it in first stays free and one link away.
 */
export default function OfferLanding() {
  const market = useMarket();
  const { search } = useLocation();
  const cancelled = new URLSearchParams(search).get("checkout") === "cancelled";
  // Stripe sends people back without the ad's angle: they return to the page they left.
  const angle = angleOf(search) ?? (cancelled ? currentAngle() : null);
  const hero = (angle && HEROES[angle]) || DEFAULT_HERO;
  const price = market.price.label;
  const start = useStartTarget();
  const [stored] = useState(() => loadCheck(market.defaultCountry));
  const [adults, setAdults] = useState(stored.adults ?? 2);
  const [children, setChildren] = useState(stored.children ?? 0);
  const [owned] = useState(ownedHref);
  const [used, setUsed] = useState(false);
  const [counted, setCounted] = useState(false);
  const [buying, setBuying] = useState(false);
  const checkHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    rememberAngle(search);
  }, [search]);
  useEffect(() => track("landing_view"), []);

  const check: HouseholdCheck = { ...stored, adults, children };
  // Kept on this device only once the visitor changed a number.
  useEffect(() => {
    // With a folder already started, its own check stays as it is.
    if (counted && !hasFolder()) saveCheck({ ...stored, adults, children });
  }, [counted, stored, adults, children]);

  const use = () => {
    if (!used) track("list_opened");
    setUsed(true);
  };
  const buy = () => {
    track("buy_opened");
    setBuying(true);
  };

  const sections = {
    check: (
      <HomeCheck
        key="check"
        ref={checkHeading}
        market={market}
        check={check}
        adults={adults}
        setAdults={setAdults}
        kids={children}
        setChildren={setChildren}
        onUse={use}
        onCount={() => setCounted(true)}
        onBuy={buy}
        sell={!owned}
      />
    ),
    alert: <AlertTest key="alert" price={price} onBuy={buy} sell={!owned} />,
    compare: <Compare key="compare" price={price} />,
  };
  const before = hero.lead === "check" ? (["check", "alert"] as const) : hero.lead === "alert" ? (["alert", "check"] as const) : (["compare", "check", "alert"] as const);

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Navbar />
      <main>
        {cancelled && <Cancelled startHref={start.href} />}
        <section className="pb-10 pt-4 md:pb-20 md:pt-14">
          <div className={`${wrap} grid gap-y-6 md:grid-cols-12 md:gap-x-8`}>
            <div className="md:col-span-7 md:pr-6">
              <h1 className="max-w-[17ch] text-[32px] font-semibold leading-[1.05] tracking-[-0.03em] text-ink md:text-[60px]">{hero.h1}</h1>
              <p className="mt-3 max-w-[46ch] text-base leading-6 text-ink-muted md:mt-6 md:text-[19px] md:leading-[30px]">{hero.sub}</p>
              {owned ? (
                <Link id="hero-cta" to={owned} className={`${red} mt-4 min-h-[56px] w-full max-w-[460px] md:mt-8 md:text-[17px]`}>
                  {OFFER.ownedCta}
                </Link>
              ) : (
                <button type="button" id="hero-cta" onClick={buy} className={`${red} mt-4 min-h-[56px] w-full max-w-[460px] text-[17px] tabular-nums md:mt-8 md:text-lg`}>
                  {OFFER.cta(price)}
                </button>
              )}
              <p className="mt-2 text-sm leading-5 text-ink-muted">{OFFER.heroNote}</p>
              <button
                type="button"
                onClick={() => {
                  use();
                  checkHeading.current?.scrollIntoView();
                  checkHeading.current?.focus({ preventScroll: true });
                }}
                className="mt-1 inline-flex min-h-11 items-center text-left text-base font-semibold text-ink underline underline-offset-4 md:mt-3"
              >
                {OFFER.heroCheck}
              </button>
              <MockupStrip angle={angle} lead={hero.lead === "alert" ? OFFER.dutchHero : undefined} className="mt-3 md:hidden" />
            </div>
            <div className="hidden md:col-span-5 md:block">
              <MockupStack angle={angle} lead={hero.lead === "alert" ? OFFER.dutchHero : undefined} className="mt-6 w-[70%] max-w-[340px]" />
              <p className="mt-12 text-center text-xs text-ink-muted">{LANDING.exampleNote(mockupFor(market).family)}</p>
            </div>
          </div>
        </section>

        {before.map((id) => sections[id])}

        <section id={PRICING_ANCHOR} className="scroll-mt-16 border-t border-rule bg-paper-sunk py-10 md:py-20">
          <div className={`${wrap} grid gap-y-8 md:grid-cols-12 md:gap-x-8`}>
            <div className="md:col-span-6 lg:col-span-7">
              <h2 className="max-w-[20ch] text-[28px] font-semibold leading-[1.1] tracking-[-0.02em] text-ink md:text-[44px]">{OFFER.title(price)}</h2>
              <p className="mt-4 max-w-[54ch] text-[17px] leading-7 text-ink-muted">{OFFER.intro}</p>
              <h3 className={`${mono} mt-7 border-b border-rule-strong pb-2`}>{OFFER.contentsTitle}</h3>
              <ul className="text-base leading-6 text-ink" data-testid="offer-contents">
                {OFFER.contents.map((line) => (
                  <li key={line} className="border-b border-rule py-2.5">
                    {line}
                  </li>
                ))}
              </ul>
              <p className="mt-5 max-w-[54ch] text-base leading-6 text-ink">{OFFER.twoHomes}</p>
            </div>
            <div className="md:col-span-6 lg:col-span-5">
              <BuyBox />
            </div>
          </div>
        </section>

        {hero.lead !== "compare" && sections.compare}

        <section className="border-t border-rule py-10 md:py-20">
          <div className={wrap}>
            <h2 className={`${mono} mb-6`}>{OFFER.index.inside}</h2>
            <PageGallery extra={OFFER.dutchPages} />
            <p className="mt-6 text-sm text-ink-muted">{LANDING.exampleNote(mockupFor(market).family)}</p>
          </div>
        </section>

        <Section n={1} id={HOW_IT_WORKS_ANCHOR} label={OFFER.index.how} title={LANDING.howTitle} className="border-t border-rule">
          <ol className="border-t border-rule-strong">
            {OFFER.how.map((step, i) => (
              <li key={step.title} className="grid grid-cols-[2.5rem_1fr] border-b border-rule py-4">
                <span className="pt-0.5 font-mono text-sm tabular-nums text-ink-muted">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h3 className="text-lg font-semibold leading-6 text-ink">{step.title}</h3>
                  <p className="mt-1 max-w-[60ch] text-base leading-6 text-ink-muted">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </Section>

        <PrintedInterest />

        <Section n={2} id="faq" label={LANDING.index.faq} title={LANDING.faqTitle} className="border-t border-rule">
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
      </main>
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
      {!owned && <PriceBar price={price} onBuy={buy} />}
      <BuySheet open={buying} onClose={() => setBuying(false)} />
    </div>
  );
}
