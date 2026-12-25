import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FLAGS } from "@/config/flags";
import { track } from "@/analytics/track";
import { useMarket } from "../markets";
import { activeEditAccess } from "../edit/editAccess";
import { loadUnlock } from "../unlockStorage";
import { hasFolder } from "../folderPresence";
import { isCheckComplete } from "../householdCheck";
import { loadCheck } from "../storage";
import { PREVIEW_PATH } from "../paths";
import { PREVIEW } from "../copy/preview";
import { OFFER } from "../copy/offer";
import { useStartTarget } from "./StartCta";
import { mono } from "./editorial";

/** offer_viewed counts once a visit, whether the box was seen in the page or in the panel. */
let viewed = false;

/** Where this device downloads a Red Folder it has already paid for, or null. */
export function ownedHref(): string | null {
  if (!activeEditAccess()) return null;
  // A filled-in folder opens on /preview, which also works without a network.
  if (hasFolder() && isCheckComplete(loadCheck())) return PREVIEW_PATH;
  const unlock = loadUnlock();
  return unlock ? `/unlock?token=${encodeURIComponent(unlock.token)}` : PREVIEW_PATH;
}

/** The page the payment opens from: cancelling at Stripe goes back there. */
export type BuyFrom = "landing" | "builder";

/** The price and the payment button of the pay-first pages; `sheet` when it is in the panel. */
export function BuyBox({ sheet = false, from = "landing" }: { sheet?: boolean; from?: BuyFrom }) {
  const market = useMarket();
  const price = market.price.label;
  const box = useRef<HTMLDivElement>(null);
  const start = useStartTarget();
  const [owned] = useState(ownedHref);
  const [state, setState] = useState<"idle" | "opening" | "failed">("idle");

  // offer_viewed: half of the box on screen for a second, once a visit.
  useEffect(() => {
    if (owned || viewed || !box.current || typeof IntersectionObserver === "undefined") return;
    let timer: number | undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        window.clearTimeout(timer);
        if (!entry.isIntersecting) return;
        timer = window.setTimeout(() => {
          if (!viewed) track("offer_viewed");
          viewed = true;
          observer.disconnect();
        }, 1000);
      },
      { threshold: 0.5 },
    );
    observer.observe(box.current);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [owned]);

  // Back from Stripe with the browser's Back button: the page returns as it was left.
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => e.persisted && setState("idle");
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  // Closing the panel while the payment page is on its way cancels the trip.
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);

  const buy = async () => {
    track("buy_clicked", { from });
    setState("opening");
    try {
      // The server client loads here, not with the page.
      const { startCheckout } = await import("../leads");
      const result = await startCheckout(market.id, { from });
      if (!here.current) return;
      if (!result.ok) return setState("failed");
      track("checkout_started", { from });
      window.location.assign(result.url);
    } catch {
      setState("failed");
    }
  };

  if (owned) {
    return (
      <div className="border border-ink bg-paper-raised p-5">
        <p className="font-semibold text-ink">{OFFER.ownedTitle}</p>
        <Link to={owned} className="mt-4 flex h-14 items-center justify-center rounded-[4px] bg-dossier px-5 text-base font-semibold text-white hover:bg-dossier-ink">
          {OFFER.ownedCta}
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div ref={box} className="border border-ink bg-paper-raised" data-testid={sheet ? "buy-sheet-box" : "buy-box"}>
        <p className="flex items-baseline justify-between border-b border-rule px-5 py-4">
          <span className={mono}>{OFFER.index.offer}</span>
          <span className="flex items-baseline gap-2">
            <span className="font-mono text-[34px] font-medium leading-none tabular-nums text-ink">{price}</span>
            <span className={mono}>{PREVIEW.once}</span>
          </span>
        </p>
        <div className="space-y-3 px-5 py-5">
          <Button variant="cta" size="lg" className="h-14 w-full rounded-[4px] text-base md:text-lg" onClick={buy} disabled={!FLAGS.redFolderCheckout || state === "opening"}>
            <Lock className="mr-2 h-4 w-4" strokeWidth={1.75} />
            {state === "opening" ? PREVIEW.opening : OFFER.buy(price)}
          </Button>
          {state === "failed" && (
            <p role="alert" className="text-sm text-destructive">
              {PREVIEW.failed}
            </p>
          )}
          <p className="text-xs leading-5 text-ink-muted">
            {OFFER.seller}{" "}
            <Link to="/terms#digital-content" className="text-ink underline underline-offset-2">
              {PREVIEW.cancelTerms}
            </Link>
          </p>
        </div>
        <ul className="border-t border-rule text-sm text-ink">
          {OFFER.terms.map((line) => (
            <li key={line} className="flex items-center gap-2 border-b border-rule px-5 py-3 last:border-b-0">
              <Check className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
              {line}
            </li>
          ))}
        </ul>
      </div>
      {!sheet && (
        <Link to={start.href} className="mt-3 inline-flex min-h-11 items-center text-[15px] text-ink underline underline-offset-4">
          {start.resumeLabel ?? OFFER.fillFirst}
        </Link>
      )}
    </div>
  );
}
