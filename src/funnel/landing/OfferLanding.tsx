import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Minus, Plus } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { mockupFor } from "@/components/RedFolderMockup";
import { track } from "@/analytics/track";
import { angleOf, rememberAngle } from "@/analytics/angle";
import { HOW_IT_WORKS_ANCHOR, PRICING_ANCHOR } from "@/config/routes";
import { PRINTED_BINDER_PRICE_LABEL } from "@/config/pricing";
import { useMarket } from "../markets";
import { MAX_COUNT, type HouseholdCheck } from "../householdCheck";
import { hasFolder } from "../folderPresence";
import { loadCheck, saveCheck } from "../storage";
import { DAYS, MEALS_PER_PERSON_PER_DAY, supplyList, waterLabel } from "../supplyList";
import { CHECK_CONTROLS, GUIDE_UI, LANDING, landingAngleHero, landingFaq } from "../copy/en";
import { OFFER } from "../copy/offer";
import { guidesForMarket } from "../copy/guides/meta";
import { MockupStack, MockupStrip } from "./MockupStack";
import { PageGallery } from "./PageGallery";
import { BuyBox, ownedHref } from "./BuyBox";
import { SupplyListEmail } from "./SupplyListEmail";
import { Section, mono, wrap } from "./editorial";

const LIST_ID = "your-list";
const red =
  "inline-flex items-center justify-center rounded-[4px] bg-dossier px-6 text-center text-base font-semibold text-white transition-colors duration-150 hover:bg-dossier-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

function Count({ label, value, min, onChange }: { label: string; value: number; min: number; onChange: (n: number) => void }) {
  const what = label.toLowerCase();
  const button =
    "flex h-11 w-11 shrink-0 items-center justify-center text-ink disabled:opacity-35 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink";
  return (
    <div className="min-w-0 flex-1">
      <p className="mb-1 text-sm font-medium leading-5 text-ink">{label}</p>
      <div className="flex items-center justify-between rounded-[4px] border border-rule-strong bg-paper-raised">
        <button type="button" className={button} aria-label={CHECK_CONTROLS.fewer(what)} disabled={value <= min} onClick={() => onChange(value - 1)}>
          <Minus className="h-4 w-4" strokeWidth={1.75} />
        </button>
        <output aria-live="polite" aria-label={what} className="font-mono text-xl font-medium tabular-nums text-ink">
          {value}
          {value >= MAX_COUNT && "+"}
        </output>
        <button type="button" className={button} aria-label={CHECK_CONTROLS.more(what)} disabled={value >= MAX_COUNT} onClick={() => onChange(value + 1)}>
          <Plus className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </div>
    </div>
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
function PriceBar({ price }: { price: string }) {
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
      <a href={`#${PRICING_ANCHOR}`} className={`${red} h-11`}>
        {OFFER.barCta}
      </a>
    </div>
  );
}

/**
 * The Dutch landing page since Board #3 (2026-12-24). The ads bring people
 * who will not start an eight-question form, so the page gives them their
 * own 72-hour numbers with two taps, then sells the Red Folder on the same
 * page with its price: pay first, print it blank or fill it in afterwards.
 * Filling it in first stays free and one link away.
 */
export default function OfferLanding() {
  const market = useMarket();
  const { search } = useLocation();
  const angle = angleOf(search);
  const h1 = angle && angle !== "gov" ? landingAngleHero(market, angle).h1 : OFFER.h1;
  const price = market.price.label;
  const [stored] = useState(() => loadCheck(market.defaultCountry));
  const [adults, setAdults] = useState(stored.adults ?? 2);
  const [children, setChildren] = useState(stored.children ?? 0);
  const [owned] = useState(() => ownedHref() !== null);
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    rememberAngle(search);
  }, [search]);
  useEffect(() => track("landing_view"), []);

  const check: HouseholdCheck = { ...stored, adults, children };
  // Kept on this device only once the visitor asked for the list.
  useEffect(() => {
    // With a folder already started, its own check stays as it is.
    if (open && !hasFolder()) saveCheck({ ...stored, adults, children });
  }, [open, stored, adults, children]);

  const showList = () => {
    if (!open) track("list_opened");
    setOpen(true);
    window.setTimeout(() => {
      list.current?.scrollIntoView();
      list.current?.focus({ preventScroll: true });
    });
  };

  const people = adults + children;
  const cash = market.cashAdvice ? adults * market.cashAdvice.perAdult + children * market.cashAdvice.perChild : null;
  const figures = [waterLabel(people, market), OFFER.meals(people * MEALS_PER_PERSON_PER_DAY * DAYS), ...(cash === null ? [] : [OFFER.cash(cash)])];
  const sources = [...market.sources, ...(market.cashAdvice ? [market.cashAdvice.source] : [])];
  const cancelled = new URLSearchParams(search).get("checkout") === "cancelled";

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Navbar />
      <main>
        {cancelled && (
          <p role="status" className="border-b border-rule bg-paper-sunk">
            <span className={`${wrap} block py-3 text-[15px] text-ink`}>{OFFER.cancelled}</span>
          </p>
        )}
        <section className="pb-10 pt-3 md:pb-20 md:pt-14">
          <div className={`${wrap} grid gap-y-6 md:grid-cols-12 md:gap-x-8`}>
            <div className="md:col-span-7 md:pr-6">
              <h1 className="max-w-[17ch] text-[30px] font-semibold leading-[1.05] tracking-[-0.03em] text-ink md:text-[60px]">{h1}</h1>
              <p className="mt-2 max-w-[42ch] text-base leading-6 text-ink-muted md:mt-6 md:text-[19px] md:leading-[30px]">{OFFER.sub}</p>
              <div className="mt-2 flex max-w-[460px] gap-3 md:mt-7">
                <Count label={OFFER.adults} value={adults} min={1} onChange={setAdults} />
                <Count label={OFFER.children} value={children} min={0} onChange={setChildren} />
              </div>
              <ul aria-label={OFFER.forDays} data-testid="figures" className="mt-2 flex max-w-[460px] justify-between gap-3 border-y border-rule py-2 font-mono text-[15px] font-medium tabular-nums leading-6 text-ink md:mt-5 md:py-3 md:text-lg">
                {figures.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              <button type="button" id="hero-cta" onClick={showList} className={`${red} mt-2 min-h-[52px] w-full max-w-[460px] md:mt-6 md:min-h-[56px] md:text-[17px]`}>
                {open ? OFFER.heroCtaOpen : OFFER.heroCta}
              </button>
              <p className="mt-2 text-sm leading-5 tabular-nums text-ink-muted">{OFFER.heroNote(price)}</p>
              <MockupStrip angle={angle} className="mt-4 md:hidden" />
            </div>
            <div className="hidden md:col-span-5 md:block">
              <MockupStack angle={angle} className="mt-6 w-[70%] max-w-[340px]" />
              <p className="mt-12 text-center text-xs text-ink-muted">{LANDING.exampleNote(mockupFor(market).family)}</p>
            </div>
          </div>
        </section>

        {open && (
          <section aria-labelledby={LIST_ID} className="border-t border-rule py-10 md:py-16" data-testid="offer-list">
            <div className={`${wrap} grid gap-y-8 lg:grid-cols-12 lg:gap-x-8`}>
              <div className="lg:col-span-7">
                <h2 id={LIST_ID} ref={list} tabIndex={-1} className="scroll-mt-20 text-[28px] font-semibold leading-[1.1] tracking-[-0.02em] text-ink outline-none md:text-[40px]">
                  {OFFER.listTitle}
                </h2>
                <ul className="mt-5 border-t border-rule-strong">
                  {supplyList(check, market).map((line) => (
                    <li key={line.id} className="flex gap-3 border-b border-rule py-3 text-base leading-6 text-ink">
                      <span aria-hidden className="mt-1.5 h-3 w-3 shrink-0 border border-ink" />
                      <span>
                        {line.item}
                        {(line.amount || (line.id === "cash" && cash !== null)) && (
                          <span className="block font-mono text-[13px] tabular-nums text-ink-muted">{line.amount ?? `€${cash}, in small notes and coins`}</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-xs leading-5 text-ink-muted">
                  {OFFER.listSource}{" "}
                  {sources.map((s, i) => (
                    <span key={s.href}>
                      {i > 0 && ", "}
                      <a href={s.href} target="_blank" rel="noopener noreferrer" className="text-ink underline underline-offset-2">
                        {s.label}
                      </a>
                    </span>
                  ))}
                </p>
              </div>
              <div className="space-y-8 lg:col-span-5">
                <div className="border-l-2 border-ink pl-5">
                  <p className="text-[20px] font-medium leading-7 text-ink">{OFFER.bridge}</p>
                  <a href={`#${PRICING_ANCHOR}`} className="mt-3 inline-flex min-h-11 items-center text-base font-semibold text-ink underline underline-offset-4">
                    {OFFER.bridgeCta}
                  </a>
                </div>
                <SupplyListEmail country={check.country} people={people} market={market.id} />
              </div>
            </div>
          </section>
        )}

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

        <section className="border-t border-rule py-10 md:py-20">
          <div className={wrap}>
            <h2 className={`${mono} mb-6`}>{OFFER.index.inside}</h2>
            <PageGallery />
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
      {!owned && <PriceBar price={price} />}
    </div>
  );
}
