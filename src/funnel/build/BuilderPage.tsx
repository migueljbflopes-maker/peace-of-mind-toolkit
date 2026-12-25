import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, Check, PenLine } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { track } from "@/analytics/track";
import { angleOf, currentAngle, rememberAngle } from "@/analytics/angle";
import { MARKETS } from "../markets";
import { MAX_COUNT, type HouseholdCheck } from "../householdCheck";
import { DAYS, MEALS_PER_PERSON_PER_DAY, waterLabel } from "../supplyList";
import { hasFolder } from "../folderPresence";
import { loadCheck, saveCheck } from "../storage";
import { DEFAULT_HERO, HEROES, OFFER } from "../copy/offer";
import { BUILD, householdLabel } from "../copy/build";
import { BuySheet } from "../landing/BuySheet";
import { ownedHref } from "../landing/BuyBox";
import { Cancelled, Compare, PriceBar, red } from "../landing/offerParts";
import { SupplyListEmail } from "../landing/SupplyListEmail";
import { useStartTarget } from "../landing/StartCta";
import { mono, wrap } from "../landing/editorial";
import type { LivePagesProps } from "./LivePages";

// The PDF code (about 290 KB) loads after the first question is on screen.
// If it cannot be fetched, the page sells without them.
const LivePages = lazy(() => import("./LivePages").catch(() => ({ default: NoPages })));

function NoPages({ onFail }: LivePagesProps) {
  useEffect(onFail, [onFail]);
  return null;
}

const STEPS = ["adults", "children", "medication", "pets"] as const;
type Step = (typeof STEPS)[number];
type Answers = Pick<HouseholdCheck, "adults" | "children" | "medication"> & { pets: HouseholdCheck["pets"] | null };

const BUY_SPOTS = ["hero-cta", "build-cta"] as const;

// No filled hover: after a tap the pointer rests on the next question, where it would look like an answer already given.
const option =
  "flex min-h-14 items-center justify-center rounded-[4px] border border-ink bg-paper-raised px-2 text-center text-lg font-semibold text-ink transition-colors duration-150 [@media(hover:hover)]:hover:bg-paper-sunk active:bg-ink active:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

const chip =
  "inline-flex min-h-11 items-center rounded-[4px] border border-rule-strong bg-paper-raised px-3 text-[15px] text-ink transition-colors duration-150 [@media(hover:hover)]:hover:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

const nextOpen = (a: Answers): Step | "done" => STEPS.find((s) => a[s] === null) ?? "done";

/** The buttons of one question: one tap answers it. */
function Options({ step, onAnswer }: { step: Step; onAnswer: (value: Partial<Answers>) => void }) {
  const counts = (from: number) => Array.from({ length: MAX_COUNT - from + 1 }, (_, i) => from + i);
  if (step === "adults" || step === "children") {
    return (
      <div className={`grid gap-2 ${step === "adults" ? "grid-cols-3" : "grid-cols-4"}`}>
        {counts(step === "adults" ? 1 : 0).map((n) => (
          <button key={n} type="button" className={`${option} tabular-nums`} onClick={() => onAnswer({ [step]: n })}>
            {n === 0 ? BUILD.none : n === MAX_COUNT ? BUILD.sixPlus : n}
          </button>
        ))}
      </div>
    );
  }
  if (step === "medication") {
    return (
      <div className="grid grid-cols-2 gap-2">
        {[true, false].map((yes) => (
          <button key={String(yes)} type="button" className={option} onClick={() => onAnswer({ medication: yes })}>
            {yes ? BUILD.yes : BUILD.no}
          </button>
        ))}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-3 gap-2">
      {BUILD.pets.map(({ label, value }) => (
        <button key={label} type="button" className={option} onClick={() => onAnswer({ pets: value })}>
          {label}
        </button>
      ))}
    </div>
  );
}

/**
 * /build (Miguel, 2026-12-25: "um funil diferente"): the product builds
 * itself in front of the visitor. No start button, nothing to type, no
 * email: four taps, each redrawing a real page, then the finished set with
 * its price. Half of the ads' visitors get this page and half get / through
 * public/go.html. The Netherlands only.
 */
export default function BuilderPage() {
  const market = MARKETS.nl;
  const price = market.price.label;
  const { search } = useLocation();
  const cancelled = new URLSearchParams(search).get("checkout") === "cancelled";
  const angle = angleOf(search) ?? (cancelled ? currentAngle() : null);
  const hero = (angle && HEROES[angle]) || DEFAULT_HERO;
  const start = useStartTarget();
  const [stored] = useState(() => loadCheck(market.defaultCountry));
  const [owned] = useState(ownedHref);
  const [filled] = useState(hasFolder);
  // Back from Stripe or on a second visit, the finished folder is still there; anyone else starts at question 1.
  const [answers, setAnswers] = useState<Answers>(() => {
    const kept = { adults: stored.adults, children: stored.children, medication: stored.medication, pets: stored.pets.length ? stored.pets : null };
    return nextOpen(kept) === "done" ? kept : { adults: null, children: null, medication: null, pets: null };
  });
  const [step, setStep] = useState<Step | "done">(() => nextOpen(answers));
  const [pages, setPages] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [buying, setBuying] = useState(false);
  const started = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const done = step === "done";
  // One finished answer is being corrected: any answer, or Back, returns to the finished folder.
  const editing = !done && nextOpen(answers) === "done";

  useEffect(() => {
    rememberAngle(search);
  }, [search]);
  useEffect(() => {
    track("landing_view");
    setReady(true);
  }, []);

  const adults = answers.adults ?? 2;
  const children = answers.children ?? 0;
  const { medication, pets } = answers;
  // The same check the paid blank PDF is built from (success/BlankPanel.tsx).
  const check = useMemo<HouseholdCheck>(
    () => ({ ...stored, adults, children, pets: pets ?? [], medication: medication ?? true, home: null, hasGas: null, hasCar: null }),
    [stored, adults, children, pets, medication],
  );
  const household = householdLabel(adults, children, pets ?? []);
  const people = adults + children;
  const cash = market.cashAdvice ? adults * market.cashAdvice.perAdult + children * market.cashAdvice.perChild : 0;
  const figures = [waterLabel(people, market), OFFER.meals(people * MEALS_PER_PERSON_PER_DAY * DAYS), OFFER.cash(cash)];

  const answer = (value: Partial<Answers>) => {
    if (!started.current) track("build_started");
    started.current = true;
    const next = { ...answers, ...value };
    const to = nextOpen(next);
    setAnswers(next);
    setStep(to);
    if (to !== "done") return;
    if (nextOpen(answers) !== "done") track("build_done");
    // Kept on this device only once all four are answered. A folder already started keeps its own check.
    if (!hasFolder()) saveCheck({ ...stored, adults: next.adults, children: next.children, medication: next.medication, pets: next.pets ?? [] });
  };

  // The pressed button is gone: the focus goes to what replaced it.
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    heading.current?.focus({ preventScroll: true });
    if (heading.current && heading.current.getBoundingClientRect().top < 0) heading.current.scrollIntoView();
  }, [step]);

  const buy = () => {
    track("buy_opened");
    setBuying(true);
  };
  const onFail = useCallback(() => setFailed(true), []);

  const cta = (id: string) =>
    owned ? (
      <Link id={id} to={owned} className={`${red} min-h-[56px] w-full max-w-[460px] text-[17px]`}>
        {OFFER.ownedCta}
      </Link>
    ) : (
      <button type="button" id={id} onClick={buy} className={`${red} min-h-[56px] w-full max-w-[460px] text-[17px] tabular-nums md:text-lg`}>
        {BUILD.cta(pages, price)}
      </button>
    );

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Navbar />
      <main>
        {cancelled && <Cancelled startHref={start.href} thanks={BUILD.cancelledThanks} />}
        <section className="pb-10 pt-4 md:pb-20 md:pt-12">
          <div className={`${wrap} grid gap-y-6 md:grid-cols-12 md:gap-x-10`}>
            <div className="md:col-span-6 lg:col-span-7">
              <h1 className={`max-w-[18ch] font-semibold leading-[1.08] tracking-[-0.03em] text-ink ${done ? "text-xl md:text-[28px]" : "text-[28px] md:text-[52px]"}`}>{hero.h1}</h1>
              {!done && <p className="mt-2 max-w-[46ch] text-[15px] leading-[22px] text-ink-muted md:mt-5 md:text-[19px] md:leading-[30px]">{BUILD.sub(price)}</p>}

              <div className="mt-4 md:mt-8" data-testid="build-panel">
                {done ? (
                  <>
                    <h2 ref={heading} tabIndex={-1} className="scroll-mt-20 text-[30px] font-semibold leading-[1.08] tracking-[-0.02em] outline-none md:text-[44px]">
                      {BUILD.doneTitle}
                    </h2>
                    <p className="mb-4 mt-2 text-lg leading-7 text-ink" data-testid="build-summary">
                      {BUILD.doneText(pages, household)}
                    </p>
                    {cta("hero-cta")}
                    <p className="mt-2 text-sm leading-5 text-ink-muted">{BUILD.ctaNote}</p>
                    <div className="mt-1 flex flex-wrap gap-x-6">
                      <Link to={start.href} className="inline-flex min-h-11 items-center text-base font-semibold text-ink underline underline-offset-4">
                        {start.resumeLabel ?? BUILD.fillFirst}
                      </Link>
                    </div>
                    {filled ? (
                      <p className="mt-1 text-sm leading-5 text-ink-muted">{BUILD.filled}</p>
                    ) : (
                      <div className="mt-2">
                        <p className="text-sm leading-5 text-ink-muted">{BUILD.change}</p>
                        <div className="mt-1 flex flex-wrap gap-2">
                          {STEPS.map((s) => (
                            <button key={s} type="button" onClick={() => setStep(s)} className={chip}>
                              {BUILD.answer[s](answers)}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {Math.max(adults, children) === MAX_COUNT && <p className="mt-2 text-sm leading-5 text-ink-muted">{BUILD.most(MAX_COUNT)}</p>}
                  </>
                ) : (
                  <div className="max-w-[460px]">
                    <div className="flex min-h-6 items-center justify-between">
                      <p className={mono}>{editing ? BUILD.change : BUILD.step(STEPS.indexOf(step) + 1)}</p>
                      {(editing || step !== "adults") && (
                        <button
                          type="button"
                          onClick={() => setStep(editing ? "done" : STEPS[STEPS.indexOf(step) - 1])}
                          className="-my-3 inline-flex min-h-11 items-center gap-1 px-2 text-sm text-ink underline-offset-4 hover:underline"
                        >
                          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                          {BUILD.back}
                        </button>
                      )}
                    </div>
                    <h2 ref={heading} tabIndex={-1} className="mb-3 mt-1 scroll-mt-20 text-xl font-semibold leading-7 outline-none md:text-2xl">
                      {BUILD.questions[step]}
                    </h2>
                    <Options step={step} onAnswer={answer} />
                    <p className="mt-2 text-[13px] leading-5 text-ink-muted">{BUILD.local}</p>
                  </div>
                )}
              </div>

              <div className="mt-4 max-w-[460px] border-y border-rule-strong py-3 md:mt-8">
                <p aria-live="polite" data-testid="build-figures" className="flex justify-between gap-3 font-mono text-[17px] font-medium tabular-nums md:text-xl">
                  {figures.map((f) => (
                    <span key={f}>{f}</span>
                  ))}
                </p>
                <p className="mt-1 text-[13px] leading-5 text-ink-muted">{answers.adults === null ? BUILD.example : BUILD.figures(household)}</p>
              </div>
            </div>

            <div className="md:col-span-6 lg:col-span-5">
              {failed ? (
                <p role="status" className="text-sm leading-5 text-ink-muted">{BUILD.noPages}</p>
              ) : (
                <Suspense fallback={<div className="aspect-[210/297] w-full border border-rule-strong bg-white p-5 text-sm text-ink-muted">{BUILD.drawing}</div>}>
                  {ready ? (
                    <LivePages check={check} market={market} all={done} onPages={setPages} onFail={onFail} />
                  ) : (
                    <div className="aspect-[210/297] w-full border border-rule-strong bg-white p-5 text-sm text-ink-muted">{BUILD.drawing}</div>
                  )}
                </Suspense>
              )}
            </div>
          </div>
        </section>

        {done && (
          <>
            <section className="border-t border-rule bg-paper-sunk py-10 md:py-20" data-testid="build-contents">
              <div className={`${wrap} grid gap-y-8 md:grid-cols-2 md:gap-x-10`}>
                {(
                  [
                    [BUILD.readyTitle, BUILD.ready({ children: children > 0, pets: (pets ?? []).some((p) => p !== "none") }), Check],
                    [BUILD.writeTitle, BUILD.write, PenLine],
                  ] as const
                ).map(([title, lines, Icon]) => (
                  <div key={title}>
                    <h2 className="text-[22px] font-semibold leading-7 tracking-[-0.01em] md:text-[28px] md:leading-9">{title}</h2>
                    <ul className="mt-4 border-t border-rule-strong">
                      {lines.map((line) => (
                        <li key={line} className="flex gap-3 border-b border-rule py-3 text-base leading-6">
                          <Icon className="mt-1 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
                          {line}
                        </li>
                      ))}
                    </ul>
                    {Icon === PenLine && <p className="mt-3 text-sm leading-5 text-ink-muted">{BUILD.writeTime}</p>}
                  </div>
                ))}
                <div className="md:col-span-2">
                  <p className="mb-4 max-w-[54ch] text-base leading-6">{BUILD.twoHomes}</p>
                  {cta("build-cta")}
                </div>
              </div>
            </section>
            <Compare price={price} />
            <section className="border-t border-rule py-10 md:py-14">
              <div className={`${wrap} max-w-[1200px]`}>
                <div className="max-w-[460px]">
                  <SupplyListEmail country={check.country} people={people} market={market.id} />
                </div>
              </div>
            </section>
          </>
        )}
      </main>
      <Footer />
      {done && !owned && <PriceBar price={price} onBuy={buy} hideFor={BUY_SPOTS} />}
      <BuySheet open={buying} onClose={() => setBuying(false)} from="builder" text={BUILD.sheetText(pages, household)} />
    </div>
  );
}
