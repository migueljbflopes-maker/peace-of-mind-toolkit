import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { track } from "@/analytics/track";
import { OFFER } from "../copy/offer";
import { h2, wrap } from "./editorial";

/** What the two Dutch selling pages share: / (OfferLanding) and /build (BuilderPage). */

export const red =
  "inline-flex items-center justify-center rounded-[4px] bg-dossier px-6 text-center text-base font-semibold text-white transition-colors duration-150 hover:bg-dossier-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

/** Back from Stripe without paying: nothing was charged, and one tap on why. */
type Thanks = Record<keyof typeof OFFER.cancelledThanks, string>;

export function Cancelled({ startHref, thanks: texts = OFFER.cancelledThanks }: { startHref: string; thanks?: Thanks }) {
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
            {texts[reason]}{" "}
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
export function Compare({ price }: { price: string }) {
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

/** Phones: the price, one tap away, while no element of `hideFor` (ids) is on screen. */
export function PriceBar({ price, onBuy, hideFor }: { price: string; onBuy: () => void; hideFor: readonly string[] }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const targets = hideFor.map((id) => document.getElementById(id)).filter((el) => el !== null);
    if (!targets.length || typeof IntersectionObserver === "undefined") return;
    // Until the browser reports, the first one (the hero's button) counts as seen.
    const visible = new Map<Element, boolean>(targets.map((el, i) => [el, i === 0]));
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries) visible.set(e.target, e.isIntersecting);
      setShown(![...visible.values()].some(Boolean));
    });
    for (const el of targets) observer.observe(el);
    return () => observer.disconnect();
  }, [hideFor]);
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
