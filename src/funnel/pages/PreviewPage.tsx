import { useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { Check, Lock, Minus, ShieldCheck } from "lucide-react";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { FLAGS } from "@/config/flags";
import { mockupFor } from "@/components/RedFolderMockup";
import { loadFolder } from "../folderStorage";
import { loadCheck } from "../storage";
import { isCheckComplete } from "../householdCheck";
import { startCheckout, verifyPurchase } from "../leads";
import { loadUnlock } from "../unlockStorage";
import { DownloadPanel } from "../success/DownloadPanel";
import { ALL_PAGE_TITLES } from "../pdf/content";
import { PageOne } from "../preview/PageOne";
import { IceCard, filledPages } from "../preview/IceCard";
import { FOLDER_PATH, START_PATH } from "../paths";
import { useMarket, type Market } from "../markets";
import { PAPER_SHADOW } from "../landing/MockupStack";
import { ALREADY_BOUGHT, EDIT, PREVIEW } from "../copy/en";
import { activeEditAccess, saveEditAccess } from "../edit/editAccess";
import { PaidBanner } from "../edit/EditControls";
import { track } from "@/analytics/track";
import { countRedFolderPages } from "../pdf/lazy";

export const GUARANTEE = PREVIEW.guarantee;

type State = "idle" | "opening" | "failed";

const CONSENT_ID = "digital-delivery-consent";

const label = "font-mono text-[11px] uppercase leading-4 tracking-[0.12em] text-ink-muted";

function Heading({ market }: { market: Market }) {
  return (
    <>
      <h1 className="text-[32px] font-semibold leading-[1.05] tracking-[-0.03em] text-ink md:text-[48px]">
        {PREVIEW.title}
      </h1>
      <p className="mt-3 text-lg text-ink-muted">
        {PREVIEW.subtitle(market)}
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
  const [owned, setOwned] = useState<{ editableUntil?: string } | null>(null);
  const mockup = mockupFor(market);

  const ready = isCheckComplete(check) && !!folder;
  useEffect(() => {
    if (ready) track("preview_viewed");
  }, [ready]);
  // The real total for this household, counted by building the PDF here (V1-7).
  const [pageCount, setPageCount] = useState<number | null>(null);
  useEffect(() => {
    if (!ready || !folder) return;
    let live = true;
    countRedFolderPages({ folder, check, updatedAt, market })
      .then((n) => live && setPageCount(n))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [ready, folder, check, updatedAt, market]);

  useEffect(() => {
    const unlock = loadUnlock();
    const local = activeEditAccess();
    if (!unlock) {
      if (local) setOwned({ editableUntil: local.editableUntil });
      return;
    }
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

  const checkout = async () => {
    if (!checkoutEnabled) return;
    if (!consent) {
      setConsentMissing(true);
      document.getElementById(CONSENT_ID)?.focus();
      return;
    }
    setState("opening");
    const result = await startCheckout(market.id, { consent: true });
    if (result.ok) {
      track("checkout_started");
      onCheckoutStarted?.();
      window.location.assign(result.url);
    } else setState("failed");
  };

  const filled = filledPages(folder);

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
          <Heading market={market} />
        </div>

        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left: what is already theirs, sharp. */}
          <div className="lg:col-span-7">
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

            {/* Pages 2 to 8: the example's tops, blurred and locked. */}
            <h2 className={`${label} mt-14`}>{PREVIEW.alsoInFolder}</h2>
            <p className="mt-2 max-w-[60ch] text-sm leading-6 text-ink-muted">{PREVIEW.valueStack}</p>
            <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4" aria-label={PREVIEW.blurredLabel}>
              {ALL_PAGE_TITLES.slice(1).map((title, i) => (
                <li key={title}>
                  <p className={`${label} mb-2 flex items-center gap-1.5 text-[10px]`}>
                    <Lock className="h-3 w-3" strokeWidth={1.75} aria-hidden />
                    {PREVIEW.lockedTag(i + 2)}
                  </p>
                  <div className="relative aspect-[4/3] overflow-hidden bg-white" style={{ boxShadow: PAPER_SHADOW }}>
                    <img
                      src={mockup.pages[i + 1]}
                      alt=""
                      width={mockup.width}
                      height={mockup.height}
                      loading="lazy"
                      className="absolute inset-x-0 top-0 w-full scale-105 select-none blur-[2.5px]"
                      draggable={false}
                    />
                    <span aria-hidden className="absolute inset-0 flex items-center justify-center font-mono text-[10px] font-medium tracking-[0.3em] text-ink/55 select-none">
                      {PREVIEW.watermark}
                    </span>
                  </div>
                  <span className="mt-2 block text-[13px] leading-5 text-ink">{title}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-ink-muted">{PREVIEW.blurredNote}</p>
          </div>

          {/* Right: the checkout, as a ruled form. */}
          <aside className="lg:sticky lg:top-24 lg:col-span-5" aria-label={PREVIEW.checkoutLabel}>
            <div className="hidden md:block">
              <Heading market={market} />
            </div>

            <div className="mt-6 border border-ink bg-paper-raised">
              <div className="flex items-baseline justify-between border-b border-rule px-5 py-4">
                <span className={label}>{PREVIEW.checkoutLabel}</span>
                <span className="flex items-baseline gap-2">
                  <span className="font-mono text-[34px] font-medium leading-none tabular-nums text-ink">{market.price.label}</span>
                  <span className={label}>{PREVIEW.once}</span>
                </span>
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
                        <p className="text-xs leading-5 text-ink-muted">{PREVIEW.support}</p>
                      </>
                    ) : (
                      <p role="note" className="text-xs leading-5 text-ink-muted">
                        {PREVIEW.closed}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <ul className="grid grid-cols-1 border-t border-rule text-sm text-ink sm:grid-cols-2">
                <li className="flex items-center gap-2 border-b border-rule px-5 py-3 sm:border-r">
                  <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
                  {GUARANTEE}
                </li>
                <li className="flex items-center gap-2 border-b border-rule px-5 py-3 font-mono text-[11px] uppercase tracking-[0.1em]">
                  <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
                  {PREVIEW.neverUploaded}
                </li>
              </ul>

              <div className="px-5 pb-5 pt-4">
                <p className="text-sm text-ink" data-testid="page-count">{PREVIEW.pageCount(pageCount)}</p>
                <h2 className={`${label} mt-3`}>{PREVIEW.pagesTitle}</h2>
                <ol className="mt-2 border-t border-rule font-mono text-[13px]" aria-label={PREVIEW.pagesTitle}>
                  {ALL_PAGE_TITLES.map((title, i) => (
                    <li key={title} className="flex items-start gap-3 border-b border-rule py-2">
                      <span className="tabular-nums text-ink-muted">{String(i + 1).padStart(2, "0")}</span>
                      <span className="flex-1 text-ink">{title}</span>
                      {filled[i] ? (
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-label={PREVIEW.filled} />
                      ) : (
                        <span className="flex items-center gap-1 text-xs text-ink-muted">
                          <Minus className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                          <span className="sr-only">{PREVIEW.blankLines}</span>
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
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
