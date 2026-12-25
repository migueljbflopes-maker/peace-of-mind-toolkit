import { forwardRef, useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import type { Market } from "../markets/types";
import { MAX_COUNT, type HouseholdCheck } from "../householdCheck";
import { DAYS, MEALS_PER_PERSON_PER_DAY, supplyList, waterLabel } from "../supplyList";
import { CHECK_CONTROLS } from "../copy/en";
import { OFFER } from "../copy/offer";
import { SupplyListEmail } from "./SupplyListEmail";
import { h2, mono, wrap } from "./editorial";

/** The page's buy buttons away from the hero: ink, so red stays for the hero, the price bar and the payment itself. */
const ink =
  "inline-flex items-center justify-center rounded-[4px] bg-ink px-6 text-center text-base font-semibold text-paper transition-colors duration-150 hover:bg-[color-mix(in_oklab,var(--ink)_85%,var(--paper))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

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

function Tick({ checked, onChange, text, detail }: { checked: boolean; onChange: () => void; text: string; detail?: string }) {
  return (
    <li className="border-b border-rule">
      <label className="flex min-h-[52px] cursor-pointer items-center gap-3 py-2.5 text-base leading-6 text-ink">
        <input type="checkbox" checked={checked} onChange={onChange} className="h-5 w-5 shrink-0 cursor-pointer accent-[var(--ink)]" />
        <span className={checked ? "text-ink-muted" : "font-medium"}>
          {text}
          {detail && <span className="block font-mono text-[13px] font-normal tabular-nums text-ink-muted">{detail}</span>}
        </span>
      </label>
    </li>
  );
}

interface Props {
  market: Market;
  check: HouseholdCheck;
  adults: number;
  kids: number;
  setAdults: (n: number) => void;
  setChildren: (n: number) => void;
  /** First use of the check: a count, a tick or the shopping list. */
  onUse: () => void;
  /** The household size was changed: only then is it worth keeping. */
  onCount: () => void;
  onBuy: () => void;
  /** False for someone who has already bought. */
  sell: boolean;
}

/**
 * "What is your home missing tonight?": five things on paper, then the
 * 72-hour shopping list. Ticks live in this component only: they are not
 * stored, and never sent.
 */
export const HomeCheck = forwardRef<HTMLHeadingElement, Props>(function HomeCheck({ market, check, adults, kids, setAdults, setChildren, onUse, onCount, onBuy, sell }, heading) {
  const [have, setHave] = useState<ReadonlySet<string>>(new Set());
  const [shopOpen, setShopOpen] = useState(false);
  const shop = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (shopOpen) shop.current?.focus({ preventScroll: true });
  }, [shopOpen]);
  const toggle = (id: string) => {
    onUse();
    setHave((before) => {
      const next = new Set(before);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  };
  const people = adults + kids;
  const cash = market.cashAdvice ? adults * market.cashAdvice.perAdult + kids * market.cashAdvice.perChild : null;
  const figures = [waterLabel(people, market), OFFER.meals(people * MEALS_PER_PERSON_PER_DAY * DAYS), ...(cash === null ? [] : [OFFER.cash(cash)])];
  const sources = [...market.sources, ...(market.cashAdvice ? [market.cashAdvice.source] : [])];
  const list = supplyList(check, market);
  const paperMissing = OFFER.paper.filter((p) => !have.has(`paper-${p.id}`)).length;
  const shopMissing = list.filter((l) => !have.has(l.id)).length;

  return (
    <section id="check" className="scroll-mt-16 border-t border-rule py-10 md:py-20">
      <div className={wrap}>
        <h2 ref={heading} tabIndex={-1} className={`${h2} scroll-mt-20 outline-none`}>
          {OFFER.checkTitle}
        </h2>
        <p className="mt-2 text-[17px] leading-7 text-ink-muted">{OFFER.checkIntro}</p>
        <div className="mt-6 grid gap-y-10 md:grid-cols-2 md:gap-x-12">
          <div>
            <h3 className={`${mono} border-b border-rule-strong pb-2`}>{OFFER.paperTitle}</h3>
            <ul>
              {OFFER.paper.map((p) => (
                <Tick key={p.id} text={p.text} checked={have.has(`paper-${p.id}`)} onChange={() => toggle(`paper-${p.id}`)} />
              ))}
            </ul>
            <div role="status" data-testid="paper-score" className="mt-5">
              {paperMissing > 0 ? (
                <>
                  <p className="text-[26px] font-semibold leading-8 tracking-[-0.02em] tabular-nums text-ink">{OFFER.paperMissing(paperMissing, OFFER.paper.length)}</p>
                  <p className="mt-1 max-w-[44ch] text-base leading-6 text-ink-muted">{OFFER.paperSell}</p>
                </>
              ) : (
                <p className="max-w-[44ch] text-lg font-medium leading-7 text-ink">{OFFER.paperDone}</p>
              )}
            </div>
            {sell && paperMissing > 0 && (
              <button type="button" onClick={onBuy} className={`${ink} mt-4 min-h-[52px] w-full max-w-[460px]`}>
                {OFFER.cta(market.price.label)}
              </button>
            )}
          </div>

          <div>
            <h3 className={`${mono} border-b border-rule-strong pb-2`}>{OFFER.shopTitle}</h3>
            <div className="mt-4 flex max-w-[460px] gap-3">
              <Count label={OFFER.adults} value={adults} min={1} onChange={(n) => (onUse(), onCount(), setAdults(n))} />
              <Count label={OFFER.children} value={kids} min={0} onChange={(n) => (onUse(), onCount(), setChildren(n))} />
            </div>
            <ul aria-label={OFFER.forDays} data-testid="figures" className="mt-4 flex max-w-[460px] justify-between gap-3 border-y border-rule py-3 font-mono text-[15px] font-medium tabular-nums leading-6 text-ink md:text-lg">
              {figures.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            {shopOpen ? (
              <div data-testid="offer-list">
                <p ref={shop} tabIndex={-1} role="status" className="mt-4 outline-none text-base font-medium tabular-nums text-ink">
                  {OFFER.shopMissing(shopMissing, list.length)}
                </p>
                <ul className="mt-2 border-t border-rule-strong">
                  {list.map((line) => (
                    <Tick
                      key={line.id}
                      text={line.item}
                      detail={line.amount ?? (line.id === "cash" && cash !== null ? `€${cash}, in small notes and coins` : undefined)}
                      checked={have.has(line.id)}
                      onChange={() => toggle(line.id)}
                    />
                  ))}
                </ul>
                <div className="mt-8">
                  <SupplyListEmail country={check.country} people={people} market={market.id} />
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onUse();
                  setShopOpen(true);
                }}
                className="mt-4 inline-flex min-h-11 items-center text-base font-semibold text-ink underline underline-offset-4"
              >
                {OFFER.shopOpen(list.length)}
              </button>
            )}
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
        </div>
      </div>
    </section>
  );
});
