import { useEffect, useRef, useState } from "react";
import { track } from "@/analytics/track";
import { OFFER } from "../copy/offer";
import { nextSirenTest } from "./siren";
import { wrap } from "./editorial";

/** The page's one dark band: an example alert in Dutch, one question, then its English. */
export function AlertTest({ price, onBuy, sell }: { price: string; onBuy: () => void; sell: boolean }) {
  const [answer, setAnswer] = useState<number | null>(null);
  // Set after the first paint: the page is prerendered, and the date depends on today.
  const [siren, setSiren] = useState<string | null>(null);
  useEffect(() => setSiren(nextSirenTest(new Date())), []);
  // The pressed button is gone: the focus goes to the answer.
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (answer !== null) result.current?.focus({ preventScroll: true });
  }, [answer]);
  const button =
    "min-h-[52px] rounded-[4px] border border-[color-mix(in_oklab,var(--paper)_50%,transparent)] px-4 text-left text-base font-medium text-paper hover:bg-paper hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper";

  return (
    <section data-testid="alert-test" className="bg-ink py-10 text-paper md:py-20">
      <div className={`${wrap} grid gap-y-6 md:grid-cols-12 md:gap-x-8`}>
        <div className="md:col-span-5">
          <h2 className="max-w-[18ch] text-[28px] font-semibold leading-[1.1] tracking-[-0.02em] md:text-[40px]">{OFFER.alertTitle}</h2>
          {siren && <p className="mt-5 hidden max-w-[44ch] text-base leading-6 text-[color-mix(in_oklab,var(--paper)_88%,transparent)] md:block">{OFFER.siren(siren)}</p>}
        </div>
        <div className="md:col-span-7">
          <figure className="border border-[color-mix(in_oklab,var(--paper)_40%,transparent)] p-4 md:p-6">
            <figcaption className="flex flex-wrap justify-between gap-x-4 font-mono text-[11px] uppercase leading-4 tracking-[0.12em] text-paper md:text-xs">
              <span>{OFFER.alertLabel}</span>
              <span>{OFFER.alertTag}</span>
            </figcaption>
            <p lang="nl" className="mt-3 text-[20px] font-medium leading-7 md:text-[24px] md:leading-9">
              {OFFER.alertText}
            </p>
          </figure>
          {answer === null ? (
            <fieldset className="mt-5">
              <legend className="text-lg font-semibold">{OFFER.alertQuestion}</legend>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                {OFFER.alertAnswers.map((text, i) => (
                  <button
                    key={text}
                    type="button"
                    className={button}
                    onClick={() => {
                      track("alert_tried");
                      setAnswer(i);
                    }}
                  >
                    {text}
                  </button>
                ))}
              </div>
            </fieldset>
          ) : (
            <div ref={result} tabIndex={-1} role="status" className="mt-5 outline-none">
              <p className="text-lg font-semibold">{answer === OFFER.alertRight ? OFFER.alertYes : OFFER.alertNo}</p>
              <p className="mt-1 max-w-[60ch] text-base leading-6 text-[color-mix(in_oklab,var(--paper)_88%,transparent)]">{OFFER.alertEnglish}</p>
            </div>
          )}
          <p className="mt-5 max-w-[60ch] text-base leading-6 text-[color-mix(in_oklab,var(--paper)_88%,transparent)]">{OFFER.alertWhy}</p>
          {sell && (
            <button
              type="button"
              onClick={onBuy}
              className="mt-5 min-h-[52px] w-full max-w-[460px] rounded-[4px] bg-paper px-6 text-base font-semibold text-ink hover:bg-paper-sunk focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper"
            >
              {OFFER.cta(price)}
            </button>
          )}
          {siren && <p className="mt-6 text-base leading-6 text-[color-mix(in_oklab,var(--paper)_88%,transparent)] md:hidden">{OFFER.siren(siren)}</p>}
        </div>
      </div>
    </section>
  );
}
