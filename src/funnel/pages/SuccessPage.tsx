import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Navbar from "@/components/Navbar";
import { track } from "@/analytics/track";
import { Button } from "@/components/ui/button";
import { verifyPurchase, type SurveyQuestion } from "../leads";
import { loadUnlock, saveUnlock } from "../unlockStorage";
import { MARKETS, rememberMarket, useMarket } from "../markets";
import { DownloadPanel } from "../success/DownloadPanel";
import { InAppNotice } from "../success/InAppNotice";
import { Survey } from "../success/Survey";
import { PREVIEW_PATH } from "../paths";
import { SUCCESS, UNLOCK } from "../copy/en";

export interface UnlockEvents {
  /** The server confirmed the purchase on this visit (C12: `purchase`). */
  onVerified?: (purchase: { purchaseId: string; market: string; fresh: boolean }) => void;
  onSurvey?: (question: SurveyQuestion, answer: "yes" | "no") => void;
}

type State = { kind: "verifying" } | { kind: "unlocked"; purchaseId: string; receiptSent: boolean } | { kind: "refused" } | { kind: "unavailable" };

/**
 * /success?session_id=… (Stripe's return) and /unlock?token=… (the email
 * link), BOARD_DECISIONS 3.5. The page unlocks only when verify-purchase
 * confirms the purchase; a query parameter alone unlocks nothing.
 */
export function UnlockFlow({ mode, events }: { mode: "success" | "unlock"; events?: UnlockEvents }) {
  const [params] = useSearchParams();
  const fallbackMarket = useMarket();
  const [state, setState] = useState<State>({ kind: "verifying" });
  const [marketId, setMarketId] = useState(fallbackMarket.id);
  const market = MARKETS[marketId];
  const sessionId = params.get("session_id") ?? "";
  const token = params.get("token") ?? "";

  const verify = useCallback(async () => {
    setState({ kind: "verifying" });
    const stored = loadUnlock();
    const proof = mode === "success" ? { sessionId } : { token };
    if ((mode === "success" && !sessionId) || (mode === "unlock" && !token)) {
      setState({ kind: "refused" });
      return;
    }
    const result = await verifyPurchase(proof);
    if (result.ok === false) {
      setState({ kind: result.reason === "not_unlocked" ? "refused" : "unavailable" });
      return;
    }
    const unlockToken = result.unlockToken ?? (mode === "unlock" ? token : stored?.token);
    if (unlockToken) saveUnlock({ token: unlockToken, purchaseId: result.purchaseId, market: result.market });
    rememberMarket(result.market);
    setMarketId(result.market);
    setState({ kind: "unlocked", purchaseId: result.purchaseId, receiptSent: result.receiptSent });
    const fresh = stored?.purchaseId !== result.purchaseId;
    // `purchase` once per purchase on this device, on /success only.
    if (mode === "success" && fresh) track("purchase", { value: MARKETS[result.market].price.amount });
    events?.onVerified?.({ purchaseId: result.purchaseId, market: result.market, fresh });
  }, [mode, sessionId, token, events]);

  useEffect(() => {
    void verify();
    // Verify once per visit; the retry button calls verify again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="max-w-xl mx-auto px-4 py-8 md:py-12">
        {mode === "success" && <InAppNotice />}
        {state.kind === "verifying" && (
          <p role="status" className="text-muted-foreground">
            {mode === "success" ? SUCCESS.verifying : UNLOCK.verifying}
          </p>
        )}
        {state.kind === "refused" && (
          <div role="alert">
            <p className="text-foreground">{mode === "success" ? SUCCESS.notPaid : UNLOCK.invalid}</p>
            <Link to={PREVIEW_PATH} className="inline-block mt-4 text-sm underline underline-offset-2 text-muted-foreground">
              {SUCCESS.backToPreview}
            </Link>
          </div>
        )}
        {state.kind === "unavailable" && (
          <div role="alert">
            <p className="text-foreground">{SUCCESS.unavailable}</p>
            <Button variant="outline" className="mt-4 h-11" onClick={() => void verify()}>
              {SUCCESS.retry}
            </Button>
          </div>
        )}
        {state.kind === "unlocked" && (
          <>
            <h1 className="text-2xl md:text-3xl font-bold text-foreground tracking-tight mb-2">{mode === "success" ? SUCCESS.title : UNLOCK.title}</h1>
            {mode === "success" && (
              <p role="note" className="text-muted-foreground mb-6">
                {state.receiptSent ? SUCCESS.emailNote : SUCCESS.emailPending}
              </p>
            )}
            <div className={mode === "success" ? "" : "mt-6"}>
              <DownloadPanel market={market} />
            </div>
            {mode === "success" && <Survey purchaseId={state.purchaseId} market={market} onAnswer={events?.onSurvey} />}
          </>
        )}
      </main>
    </div>
  );
}

export default function SuccessPage({ events }: { events?: UnlockEvents }) {
  return <UnlockFlow mode="success" events={events} />;
}

export function UnlockPage({ events }: { events?: UnlockEvents }) {
  return <UnlockFlow mode="unlock" events={events} />;
}
