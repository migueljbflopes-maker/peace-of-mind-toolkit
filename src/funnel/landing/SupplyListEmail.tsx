import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { MarketId } from "@/config/pricing";
import type { SupplyListResult } from "../leads";
import { RESULT } from "../copy/en";
import { OFFER } from "../copy/offer";

/**
 * "Keep the list" on the pay-first landing: the same email as on /result
 * (send-supply-list), with only the email, country and household size. The
 * server client loads when the form is sent, not with the page.
 */
export function SupplyListEmail({ country, people, market }: { country: string; people: number; market: MarketId }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "invalid" | "failed">("idle");
  const [sent, setSent] = useState<Extract<SupplyListResult, { ok: true }> | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setState("sending");
    try {
      const { isValidEmail, sendSupplyList } = await import("../leads");
      if (!isValidEmail(email)) return setState("invalid");
      const result = await sendSupplyList({ email, country, householdSize: people }, market);
      if (result.ok) setSent(result);
      else setState("failed");
    } catch {
      setState("failed");
    }
  };

  if (sent) {
    const to = email.trim();
    return (
      <p role="status" className="text-base leading-6 text-ink">
        {"reason" in sent ? (sent.reason === "recent" ? RESULT.emailRecent(to) : RESULT.emailNotSent(to)) : RESULT.emailSent(to)}
      </p>
    );
  }
  return (
    <form onSubmit={submit} noValidate>
      <Label htmlFor="lead-email" className="text-base font-semibold text-ink">
        {OFFER.emailTitle}
      </Label>
      <p className="mb-3 mt-1 text-sm leading-5 text-ink-muted">{OFFER.emailText}{" "}
        <Link to="/privacy" className="underline underline-offset-2">
          Privacy
        </Link>
      </p>
      <div className="flex max-w-[520px] flex-col gap-2 sm:flex-row">
        <Input
          id="lead-email"
          type="email"
          autoComplete="email"
          placeholder={RESULT.emailPlaceholder}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (state !== "sending") setState("idle");
          }}
          className="h-12 rounded-[4px] border-rule-strong bg-paper-raised text-base"
        />
        <Button type="submit" variant="outline" className="h-12 rounded-[4px] border-ink bg-transparent text-ink hover:bg-ink hover:text-paper" disabled={state === "sending"}>
          {state === "sending" ? RESULT.emailSending : RESULT.emailButton}
        </Button>
      </div>
      {(state === "invalid" || state === "failed") && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {state === "invalid" ? RESULT.emailInvalid : RESULT.emailRetry}
        </p>
      )}
    </form>
  );
}
