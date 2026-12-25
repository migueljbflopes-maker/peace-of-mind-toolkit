import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { withdrawPurchase } from "../leads";
import { WITHDRAW } from "../copy/withdraw";

const CONTACT = "welcome@am-i-ready.com";
const Mail = () => (
  <a href={`mailto:${CONTACT}`} className="text-ink underline underline-offset-4">
    {CONTACT}
  </a>
);

/** Same rules as supabase/functions/withdraw-purchase/withdraw.ts. */
const NAME = /^(?:[\p{L}\p{M}'’\- ]|\.(?= |$|\p{L}\.)){2,80}$/u;
const ADDRESS = /^[a-z0-9.!#$%&'+=?^_`{|}~-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;

/**
 * /withdraw (Directive 2011/83/EU, article 11a): a statement, a separate
 * "Confirm withdrawal", then what was received and when. Linked from the
 * footer of every page, Terms and the receipt. It says "received" only when
 * the server answered that our own notice was accepted.
 */
export default function WithdrawPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"form" | "review" | "done">("form");
  const [error, setError] = useState<"name" | "email" | "failed" | null>(null);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ submitted: string; confirmationSent: boolean } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else heading.current?.focus();
  }, [step]);

  const review = (event: FormEvent) => {
    event.preventDefault();
    const bad = !NAME.test(name.trim().replace(/\s+/g, " ")) ? "name" : !ADDRESS.test(email.trim()) ? "email" : null;
    setError(bad);
    if (bad) document.getElementById(`withdraw-${bad}`)?.focus();
    else setStep("review");
  };

  const confirm = async () => {
    setSending(true);
    setError(null);
    const answer = await withdrawPurchase({ name, email });
    setSending(false);
    if (!answer.ok) return setError("failed");
    setResult(answer);
    setStep("done");
  };

  const field = (id: "name" | "email", label: string, value: string, set: (v: string) => void, message: string, note?: string) => (
    <div>
      <Label htmlFor={`withdraw-${id}`} className="text-base font-semibold text-ink">
        {label}
      </Label>
      {note && <p className="mt-1 text-sm leading-5 text-ink-muted">{note}</p>}
      <Input
        id={`withdraw-${id}`}
        type={id === "email" ? "email" : "text"}
        autoComplete={id}
        maxLength={id === "email" ? 320 : 80}
        value={value}
        onChange={(e) => set(e.target.value)}
        aria-invalid={error === id || undefined}
        aria-describedby={error === id ? `withdraw-${id}-error` : undefined}
        className="mt-2 h-12 rounded-[4px] border-rule-strong bg-paper-raised text-base"
      />
      {error === id && (
        <p id={`withdraw-${id}-error`} role="alert" className="mt-1 text-sm text-destructive">
          {message}
        </p>
      )}
    </div>
  );
  const h1 = "text-[32px] font-semibold leading-[1.08] tracking-[-0.03em] text-ink outline-none md:text-[48px]";

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Navbar />
      <main className="mx-auto w-full max-w-[640px] px-4 py-8 md:py-16">
        {step === "form" && (
          <>
            <h1 ref={heading} tabIndex={-1} className={h1}>{WITHDRAW.title}</h1>
            <p className="mt-4 text-[17px] leading-7 text-ink-muted">{WITHDRAW.intro}</p>
            <form onSubmit={review} noValidate className="mt-8 space-y-6">
              {field("name", WITHDRAW.name, name, setName, WITHDRAW.badName)}
              {field("email", WITHDRAW.email, email, setEmail, WITHDRAW.badEmail, WITHDRAW.emailNote)}
              <Button type="submit" variant="cta" size="lg" className="h-14 w-full rounded-[4px] text-base md:text-lg">
                {WITHDRAW.next}
              </Button>
            </form>
            <p className="mt-6 text-sm leading-6 text-ink-muted">
              {WITHDRAW.other} <Mail />.
            </p>
          </>
        )}
        {step === "review" && (
          <>
            <h1 ref={heading} tabIndex={-1} className={h1}>{WITHDRAW.reviewTitle}</h1>
            <div className="mt-6 border border-ink bg-paper-raised p-5 text-base leading-7" data-testid="withdraw-statement">
              <p className="font-medium">{WITHDRAW.statement}</p>
              <p className="mt-3 break-words">{name.trim()}</p>
              <p className="break-words">{email.trim()}</p>
            </div>
            <Button variant="cta" size="lg" className="mt-6 h-14 w-full rounded-[4px] text-base md:text-lg" onClick={confirm} disabled={sending}>
              {sending ? WITHDRAW.sending : WITHDRAW.confirm}
            </Button>
            {error === "failed" && (
              <p role="alert" className="mt-3 text-base leading-6 text-destructive">
                {WITHDRAW.failed} <Mail />.
              </p>
            )}
            <button type="button" onClick={() => setStep("form")} disabled={sending} className="mt-2 inline-flex min-h-11 items-center text-base underline underline-offset-4">
              {WITHDRAW.change}
            </button>
            <p className="mt-4 text-sm leading-5 text-ink-muted">
              {WITHDRAW.privacy}{" "}
              <Link to="/privacy" className="text-ink underline underline-offset-2">
                {WITHDRAW.privacyLink}
              </Link>
            </p>
          </>
        )}
        {step === "done" && result && (
          <div role="status">
            <h1 ref={heading} tabIndex={-1} className={h1}>{WITHDRAW.doneTitle}</h1>
            <div className="mt-6 space-y-3 text-[17px] leading-7">
              <p className="font-medium">{WITHDRAW.done(result.submitted)}</p>
              <p>{result.confirmationSent ? WITHDRAW.confirmed(email.trim()) : WITHDRAW.notConfirmed}</p>
              {!result.confirmationSent && (
                <Button variant="outline" className="h-12 rounded-[4px] border-ink bg-transparent px-6 text-ink hover:bg-ink hover:text-paper" onClick={confirm} disabled={sending}>
                  {sending ? WITHDRAW.sending : WITHDRAW.again}
                </Button>
              )}
              <p className="text-ink-muted">{WITHDRAW.refund}</p>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
