import { lazy, Suspense, useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { Check, Lock } from "lucide-react";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { FLAGS } from "@/config/flags";
import { loadFolder } from "../folderStorage";
import { loadCheck } from "../storage";
import { isCheckComplete } from "../householdCheck";
import { startCheckout, verifyPurchase } from "../leads";
import { loadUnlock } from "../unlockStorage";
import { DownloadPanel } from "../success/DownloadPanel";
import { PageOne } from "../preview/PageOne";
import { IceCard } from "../preview/IceCard";
import { FOLDER_PATH, START_PATH } from "../paths";
import { useMarket, type Market } from "../markets";
import { PAPER_SHADOW } from "../landing/MockupStack";
import type { PagePlan } from "../pdf/redFolderPdf";
import { ALREADY_BOUGHT, EDIT, INCLUDES, SHOWCASE } from "../copy/en";
import { PREVIEW } from "../copy/preview";
import { activeEditAccess, saveEditAccess } from "../edit/editAccess";
import { PaidBanner } from "../edit/EditControls";
import { track } from "@/analytics/track";
import { sendAdEvent, viewContentOnPreview } from "@/analytics/adEvent";

// The page viewer and the PDF code it shares: loaded only on /preview, never on the landing pages.
const Showcase = lazy(() => import("../preview/Showcase"));

type State = "idle" | "opening" | "failed";

const CONSENT_ID = "digital-delivery-consent";

const label = "font-mono text-[11px] uppercase leading-4 tracking-[0.12em] text-ink-muted";

function Heading({ market, owned }: { market: Market; owned: boolean }) {
  return (
    <>
      <h1 className="text-[32px] font-semibold leading-[1.05] tracking-[-0.03em] text-ink md:text-[48px]">
        {PREVIEW.title}
      </h1>
      <p className="mt-3 text-lg text-ink-muted">
        {owned ? PREVIEW.ownedSubtitle : PREVIEW.subtitle(market)}
      </p>
    </>
  );
}

/**
 * /preview (docs/BOARD_DECISIONS.md 3.4): page 1 drawn from the visitor's
 * own answers; the other sections blurred with a PREVIEW mark, using the fictional
 * example's images (approved hybrid preview). Then the checkout.
 */
export default function PreviewPage({
  checkoutEnabled = FLAGS.redFolderCheckout,
  onCheckoutStarted,
}: { checkoutEnabled?: boolean; onCheckoutStarted?: () => void } = {}) {
  const [params] = useSearchParams();
  const market = useMarket();
  const [check] = useState(() => loadCheck(market.defaultCountry));
  const [folder] = useState(loadFolder);
  const [updatedAt] = useState(() => new Date());
  const [state, setState] = useState<State>("idle");
  // EU digital content: express consent to immediate delivery, before payment.
  const [consent, setConsent] = useState(false);
  const [consentMissing, setConsentMissing] = useState(false);
  // Bought already on this device: the server re-checks the stored token. Since the
  // feedback of 2026-12-16 only inside the 30-day window; `editableUntil` dates the banner.
  const [owned, setOwned] = useState<{ editableUntil?: string } | null>(() => activeEditAccess());

  const ready = isCheckComplete(check) && !!folder;
  useEffect(() => {
    if (ready) track("preview_viewed");
  }, [ready]);
  // Meta ViewContent, only after "Allow ad measurement" (also when it is given on this page).
  useEffect(() => (ready ? viewContentOnPreview() : undefined), [ready]);
  // This household's real pages, from the same layout as the PDF (V1-7; value showcase 2026-12-16).
  const [plan, setPlan] = useState<PagePlan | null>(null);
  // If the pages cannot be laid out in this browser, page 1 and an ICE card are drawn in HTML instead.
  const [showcaseFailed, setShowcaseFailed] = useState(false);

  useEffect(() => {
    const unlock = loadUnlock();
    const local = activeEditAccess();
    if (!unlock) return;
    let live = true;
    void verifyPurchase({ token: unlock.token }).then((r) => {
      if (!live) return;
      if (r.ok && r.canEdit !== false) {
        if (r.paidAt && r.editableUntil) saveEditAccess({ sessionId: local?.sessionId ?? "", paidAt: r.paidAt, editableUntil: r.editableUntil });
        setOwned({ editableUntil: r.editableUntil ?? local?.editableUntil });
      } else if (r.ok === false && r.reason === "unavailable" && local) {
        // Offline-first: the window this device was given still holds without a network.
        setOwned({ editableUntil: local.editableUntil });
      } else setOwned(null);
    });
    return () => {
      live = false;
    };
  }, []);

  if (!isCheckComplete(check)) return <Navigate to={START_PATH} replace />;
  if (!folder) return <Navigate to={FOLDER_PATH} replace />;

  // NL has no consent box (owner, 2026-12-25): its buyers keep the statutory 14 days.
  const asksConsent = market.id !== "nl";

  const checkout = async () => {
    if (!checkoutEnabled) return;
    track("buy_clicked", { from: "preview" });
    if (asksConsent && !consent) {
      setConsentMissing(true);
      document.getElementById(CONSENT_ID)?.focus();
      return;
    }
    setState("opening");
    // Meta InitiateCheckout, only after "Allow ad measurement"; never waited for.
    sendAdEvent("InitiateCheckout", market.id);
    const result = await startCheckout(market.id, { consent: asksConsent });
    if (result.ok) {
      track("checkout_started", {});
      onCheckoutStarted?.();
      window.location.assign(result.url);
    } else setState("failed");
  };

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Navbar />
      <main className="mx-auto w-full max-w-[1200px] px-4 py-8 md:px-8 md:py-14">
        {params.get("checkout") === "cancelled" && (
          <p role="status" className="mb-6 border-l-2 border-ink bg-paper-sunk p-3 text-sm text-ink">
            {PREVIEW.cancelled}
          </p>
        )}

        <div className="mb-6 md:hidden">
          <Heading market={market} owned={!!owned} />
        </div>

        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left: every real page of their folder, watermarked. */}
          <div className="min-w-0 lg:col-span-7">
            {showcaseFailed ? (
              <div className="grid items-start gap-8 sm:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] sm:gap-6">
                <figure className="mx-auto w-full max-w-[380px] sm:max-w-none">
                  <div style={{ boxShadow: PAPER_SHADOW }}>
                    <PageOne folder={folder} check={check} updatedAt={updatedAt} market={market} />
                  </div>
                  <figcaption className={`${label} mt-4`}>{PREVIEW.pageOneCaption}</figcaption>
                </figure>
                <div className="mx-auto w-full max-w-[300px] sm:mt-16 sm:max-w-none">
                  <div className="-rotate-1" style={{ boxShadow: PAPER_SHADOW }}>
                    <IceCard folder={folder} check={check} />
                  </div>
                </div>
              </div>
            ) : (
              <Suspense fallback={<p role="status" className="text-sm text-ink-muted">{SHOWCASE.building}</p>}>
                <Showcase folder={folder} check={check} market={market} updatedAt={updatedAt} onPlan={setPlan} onFail={() => setShowcaseFailed(true)} />
              </Suspense>
            )}
          </div>

          {/* Right: the checkout, as a ruled form. */}
          <aside className="lg:sticky lg:top-24 lg:col-span-5" aria-label={PREVIEW.checkoutLabel}>
            <div className="hidden md:block">
              <Heading market={market} owned={!!owned} />
            </div>

            <div className="mt-6 border border-ink bg-paper-raised">
              <div className="flex items-baseline justify-between border-b border-rule px-5 py-4">
                <span className={label}>{PREVIEW.checkoutLabel}</span>
                {!owned && (
                  <span className="flex items-baseline gap-2">
                    <span className="font-mono text-[34px] font-medium leading-none tabular-nums text-ink">{market.price.label}</span>
                    <span className={label}>{PREVIEW.once}</span>
                  </span>
                )}
              </div>

              <div className="px-5 py-5">
                {owned ? (
                  <div className="space-y-3">
                    {owned.editableUntil ? (
                      <PaidBanner editableUntil={owned.editableUntil} />
                    ) : (
                      <p role="status" className="font-semibold text-ink">
                        {ALREADY_BOUGHT.title}
                      </p>
                    )}
                    <DownloadPanel market={market} label={owned.editableUntil ? EDIT.regenerate : undefined} />
                  </div>
                ) : (
                  <div className="space-y-3">
                    {asksConsent && (
                      <div className="flex items-start gap-3">
                        <input
                          id={CONSENT_ID}
                          type="checkbox"
                          checked={consent}
                          onChange={(e) => {
                            setConsent(e.target.checked);
                            if (e.target.checked) setConsentMissing(false);
                          }}
                          aria-invalid={consentMissing || undefined}
                          aria-describedby={consentMissing ? `${CONSENT_ID}-error` : undefined}
                          className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded-[2px] border border-ink accent-[var(--ink)]"
                        />
                        <label htmlFor={CONSENT_ID} className="cursor-pointer text-[13px] leading-5 text-ink">
                          {PREVIEW.consent}{" "}
                          <Link to="/terms#digital-content" className="underline underline-offset-2">
                            {PREVIEW.termsLink}
                          </Link>
                        </label>
                      </div>
                    )}
                    {consentMissing && (
                      <p id={`${CONSENT_ID}-error`} role="alert" className="text-sm text-destructive">
                        {PREVIEW.consentRequired}
                      </p>
                    )}
                    <Button
                      variant="cta"
                      size="lg"
                      className="h-14 w-full rounded-[4px] text-base md:text-lg"
                      onClick={checkout}
                      disabled={!checkoutEnabled || state === "opening"}
                    >
                      <Lock className="mr-2 h-4 w-4" strokeWidth={1.75} />
                      {state === "opening" ? PREVIEW.opening : PREVIEW.checkout(market)}
                    </Button>
                    {state === "failed" && (
                      <p role="alert" className="text-sm text-destructive">
                        {PREVIEW.failed}
                      </p>
                    )}
                    {checkoutEnabled ? (
                      <>
                        <p className="text-xs leading-5 text-ink-muted">{PREVIEW.paymentNote}</p>
                        <p className="text-xs leading-5 text-ink-muted">
                          {asksConsent ? (
                            PREVIEW.support
                          ) : (
                            <Link to="/terms#digital-content" className="text-ink underline underline-offset-2">
                              {PREVIEW.cancelTerms}
                            </Link>
                          )}
                        </p>
                      </>
                    ) : (
                      <p role="note" className="text-xs leading-5 text-ink-muted">
                        {PREVIEW.closed}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* The three things that take the risk out of paying, next to the button. */}
              <ul aria-label={PREVIEW.assurancesLabel} className="border-t border-rule text-sm text-ink">
                {INCLUDES.assurances.map((line) => (
                  <li key={line} className="flex items-center gap-2 border-b border-rule px-5 py-3">
                    <Check className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
                    {line}
                  </li>
                ))}
              </ul>

              <div className="px-5 pb-5 pt-4">
                <h2 className="text-sm font-semibold text-ink" data-testid="page-count">
                  {plan ? INCLUDES.title(plan.pages.length) : INCLUDES.counting}
                </h2>
                {plan && (
                  <ul className="mt-2 border-t border-rule text-[13px] text-ink" aria-label={PREVIEW.includesLabel}>
                    {[
                      INCLUDES.cover,
                      INCLUDES.core(plan.corePages),
                      ...(plan.modules ? [INCLUDES.modules(plan.modules)] : []),
                      INCLUDES.fridge(market.id === "nl"),
                      INCLUDES.ice(plan.iceCards),
                      INCLUDES.door,
                    ].map((line) => (
                      <li key={line} className="flex items-start gap-3 border-b border-rule py-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <Link to={FOLDER_PATH} className="mt-6 inline-flex min-h-11 items-center text-sm text-ink underline underline-offset-4">
              {PREVIEW.backToEdit}
            </Link>
          </aside>
        </div>
      </main>
    </div>
  );
}
