import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Navbar from "@/components/Navbar";
import { track } from "@/analytics/track";
import { Button } from "@/components/ui/button";
import { verifyPurchase, type SurveyQuestion } from "../leads";
import { loadUnlock, saveUnlock } from "../unlockStorage";
import { MARKETS, rememberMarket, useMarket } from "../markets";
import { DownloadPanel, hasAnswers } from "../success/DownloadPanel";
import { InAppNotice } from "../success/InAppNotice";
import { Survey } from "../success/Survey";
import { PREVIEW_PATH } from "../paths";
import { EDIT, SUCCESS, UNLOCK } from "../copy/en";
import { formatEditDate, loadEditAccess, saveEditAccess } from "../edit/editAccess";
import { WITHDRAW } from "../copy/withdraw";
import { BackupLink, EditDetailsLink } from "../edit/EditControls";

export interface UnlockEvents {
  /** The server confirmed the purchase on this visit (C12: `purchase`). */
  onVerified?: (purchase: { purchaseId: string; market: string; fresh: boolean }) => void;
  onSurvey?: (question: SurveyQuestion, answer: "yes" | "no") => void;
}

type State =
  | { kind: "verifying" }
  | { kind: "unlocked"; purchaseId: string; receiptSent: boolean; canEdit: boolean; editableUntil?: string }
  | { kind: "refused" }
  | { kind: "unavailable" };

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
    // Feedback 2026-12-16: the 30-day edit window, kept on this device (session id and two dates only).
    const canEdit = result.canEdit !== false;
    if (result.paidAt && result.editableUntil) {
      const known = loadEditAccess();
      saveEditAccess({ sessionId: mode === "success" ? sessionId : (known?.sessionId ?? ""), paidAt: result.paidAt, editableUntil: result.editableUntil });
    }
    rememberMarket(result.market);
    setMarketId(result.market);
    setState({ kind: "unlocked", purchaseId: result.purchaseId, receiptSent: result.receiptSent, canEdit, editableUntil: result.editableUntil });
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
    <div className="min-h-screen bg-paper text-ink">
      <Navbar />
      <main className="mx-auto max-w-[680px] px-4 py-10 md:px-8 md:py-16">
        {mode === "success" && <InAppNotice />}
        {state.kind === "verifying" && (
          <p role="status" className="text-ink-muted">
            {mode === "success" ? SUCCESS.verifying : UNLOCK.verifying}
          </p>
        )}
        {state.kind === "refused" && (
          <div role="alert">
            <p className="text-ink">{mode === "success" ? SUCCESS.notPaid : UNLOCK.invalid}</p>
            <Link to={PREVIEW_PATH} className="inline-block mt-4 text-sm underline underline-offset-2 text-ink-muted">
              {SUCCESS.backToPreview}
            </Link>
          </div>
        )}
        {state.kind === "unavailable" && (
          <div role="alert">
            <p className="text-ink">{SUCCESS.unavailable}</p>
            <Button variant="outline" className="mt-4 h-11" onClick={() => void verify()}>
              {SUCCESS.retry}
            </Button>
          </div>
        )}
        {state.kind === "unlocked" && (
          <>
            <p className="mb-3 border-t border-ink pt-3 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">{SUCCESS.index}</p>
            <h1 className="mb-3 text-[32px] font-semibold leading-[1.05] tracking-[-0.03em] text-ink md:text-[48px]">{!state.canEdit ? EDIT.expiredTitle : mode === "success" ? SUCCESS.title : UNLOCK.title}</h1>
            {mode === "success" && (
              <p role="note" className="mb-8 text-base leading-7 text-ink-muted">
                {state.receiptSent ? SUCCESS.emailNote : SUCCESS.emailPending}
              </p>
            )}
            {state.canEdit ? (
              <div className={`space-y-4 ${mode === "success" ? "" : "mt-6"}`}>
                <DownloadPanel market={market} />
                {state.editableUntil && hasAnswers() && <EditDetailsLink editableUntil={state.editableUntil} />}
                <BackupLink />
              </div>
            ) : (
              <div className="mt-6 space-y-3" role="note">
                <p className="text-ink">{EDIT.expired(state.editableUntil ? formatEditDate(state.editableUntil) : "")}</p>
                <Link to={PREVIEW_PATH} className="inline-block text-sm underline underline-offset-2 text-ink-muted">
                  {SUCCESS.backToPreview}
                </Link>
              </div>
            )}
            {mode === "success" && <Survey purchaseId={state.purchaseId} market={market} onAnswer={events?.onSurvey} />}
          </>
        )}
        <p className="mt-10 border-t border-rule pt-3">
          <Link to="/withdraw" className="inline-flex min-h-11 items-center text-sm text-ink-muted underline underline-offset-4">
            {WITHDRAW.title}
          </Link>
        </p>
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
