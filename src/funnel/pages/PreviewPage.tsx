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
import { ALREADY_BOUGHT, PREVIEW } from "../copy/en";
import { track } from "@/analytics/track";

export const GUARANTEE = PREVIEW.guarantee;

type State = "idle" | "opening" | "failed";

function Heading({ market }: { market: Market }) {
  return (
    <>
      <h1 className="text-2xl md:text-4xl font-bold text-foreground tracking-tight">
        {PREVIEW.title}
      </h1>
      <p className="text-lg text-muted-foreground mt-2 md:mt-3">
        {PREVIEW.subtitle(market)}
      </p>
    </>
  );
}

/**
 * /preview (docs/BOARD_DECISIONS.md 3.4): page 1 drawn from the visitor's
 * own answers; pages 2–6 blurred with a PREVIEW mark, using the fictional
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
  // Bought already on this device: the server re-checks the stored token.
  const [owned, setOwned] = useState(false);
  const mockup = mockupFor(market);

  const ready = isCheckComplete(check) && !!folder;
  useEffect(() => {
    if (ready) track("preview_viewed");
  }, [ready]);

  useEffect(() => {
    const unlock = loadUnlock();
    if (!unlock) return;
    let live = true;
    void verifyPurchase({ token: unlock.token }).then(
      (r) => live && setOwned(r.ok),
    );
    return () => {
      live = false;
    };
  }, []);

  if (!isCheckComplete(check)) return <Navigate to={START_PATH} replace />;
  if (!folder) return <Navigate to={FOLDER_PATH} replace />;

  const checkout = async () => {
    if (!checkoutEnabled) return;
    setState("opening");
    const result = await startCheckout(market.id);
    if (result.ok) {
      track("checkout_started");
      onCheckoutStarted?.();
      window.location.assign(result.url);
    } else setState("failed");
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 py-6 md:py-10">
        {params.get("checkout") === "cancelled" && (
          <p
            role="status"
            className="mb-6 rounded-lg border border-border bg-muted/50 p-3 text-sm"
          >
            {PREVIEW.cancelled}
          </p>
        )}

        <div className="md:hidden mb-5">
          <Heading market={market} />
        </div>

        <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-8 md:gap-12 items-start">
          <div className="md:sticky md:top-24 max-w-[340px] md:max-w-none mx-auto w-full">
            <PageOne
              folder={folder}
              check={check}
              updatedAt={updatedAt}
              market={market}
            />
            <p className="text-xs text-muted-foreground mt-3 text-center">
              {PREVIEW.pageOneCaption}
            </p>
            <div className="mt-8">
              <IceCard folder={folder} check={check} />
            </div>
          </div>

          <div>
            <div className="hidden md:block">
              <Heading market={market} />
            </div>

            {owned ? (
              <div className="md:mt-6 space-y-3">
                <p role="status" className="font-semibold text-foreground">
                  {ALREADY_BOUGHT.title}
                </p>
                <DownloadPanel market={market} />
              </div>
            ) : (
              <div className="md:mt-6 space-y-3">
                <Button
                  variant="cta"
                  size="lg"
                  className="w-full h-14 text-base md:text-lg"
                  onClick={checkout}
                  disabled={!checkoutEnabled || state === "opening"}
                >
                  <Lock className="mr-2 h-4 w-4" />
                  {state === "opening"
                    ? PREVIEW.opening
                    : PREVIEW.checkout(market)}
                </Button>
                {state === "failed" && (
                  <p role="alert" className="text-sm text-destructive">
                    {PREVIEW.failed}
                  </p>
                )}
                <p className="flex items-center gap-2 text-sm text-foreground">
                  <ShieldCheck className="h-4 w-4 text-foreground" strokeWidth={1.75} />
                  {GUARANTEE}
                </p>
                {checkoutEnabled ? (
                  <p className="text-xs text-muted-foreground">
                    {PREVIEW.paymentNote}
                  </p>
                ) : (
                  <p role="note" className="text-xs text-muted-foreground">
                    {PREVIEW.closed}
                  </p>
                )}
              </div>
            )}

            <h2 className="mt-10 mb-2 font-semibold text-foreground">{PREVIEW.pagesTitle}</h2>
            <ol className="mb-8 border-t border-border font-mono text-[13px]" aria-label={PREVIEW.pagesTitle}>
              {ALL_PAGE_TITLES.map((title, i) => {
                const filled = filledPages(folder)[i];
                return (
                  <li key={title} className="flex items-start gap-3 border-b border-border py-2">
                    <span className="tabular-nums text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                    <span className="flex-1 text-foreground">{title}</span>
                    {filled ? (
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-foreground" strokeWidth={1.75} aria-label={PREVIEW.filled} />
                    ) : (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Minus className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                        <span className="sr-only">{PREVIEW.blankLines}</span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>

            <h2 className="mb-1 font-semibold text-foreground">
              {PREVIEW.alsoInFolder}
            </h2>
            <p className="mb-3 text-sm text-muted-foreground">
              {PREVIEW.valueStack}
            </p>
            <ul
              className="grid grid-cols-3 sm:grid-cols-4 gap-3"
              aria-label={PREVIEW.blurredLabel}
            >
              {ALL_PAGE_TITLES.slice(1).map((title, i) => (
                <li key={title} className="text-center">
                  <div
                    className="relative overflow-hidden rounded-[3px] bg-white shadow ring-1 ring-black/5"
                    style={{
                      aspectRatio: `${mockup.width} / ${mockup.height}`,
                    }}
                  >
                    <img
                      src={mockup.pages[i + 1]}
                      alt=""
                      width={mockup.width}
                      height={mockup.height}
                      loading="lazy"
                      className="h-full w-full scale-110 blur-[3px] select-none"
                      draggable={false}
                    />
                    <span
                      aria-hidden
                      className="absolute inset-0 flex items-center justify-center text-[10px] sm:text-xs font-bold tracking-[0.3em] text-ink/60 -rotate-[35deg] select-none"
                    >
                      {PREVIEW.watermark}
                    </span>
                  </div>
                  <span className="mt-1.5 block text-xs text-muted-foreground">
                    {i + 2}. {title}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground mt-3">
              {PREVIEW.blurredNote}
            </p>

            <Link
              to={FOLDER_PATH}
              className="inline-block mt-8 text-sm underline underline-offset-2 text-muted-foreground"
            >
              {PREVIEW.backToEdit}
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
