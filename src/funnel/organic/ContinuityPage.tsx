import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { track } from "@/analytics/track";
import { CONTINUITY_PRICE_LABEL } from "@/config/pricing";
import { useMarket } from "../markets";
import { isValidEmail, joinWaitlist } from "../leads";
import { CONTINUITY_PATH, WAITLIST_PATH } from "../paths";
import { CONTINUITY } from "../copy/continuity";

const h1 = "text-[30px] font-semibold leading-[1.15] tracking-[-0.015em] text-ink md:text-[44px]";

function Disclaimer() {
  return <p className="mt-8 border-t border-rule pt-4 text-sm text-ink-muted">{CONTINUITY.disclaimer}</p>;
}

/**
 * /continuity: the Offer B fake door (BOARD_DECISIONS 3.6). Not in the nav;
 * linked from the footer and organic posts. No payment, no scheduler, no
 * notification code: the button only leads to the waitlist.
 */
export default function ContinuityPage() {
  const market = useMarket();
  useEffect(() => track("continuity_view"), []);
  return (
    <div className="flex min-h-[100dvh] flex-col bg-paper text-ink">
      <Navbar />
      <main className="mx-auto w-full max-w-[760px] flex-1 px-4 py-10 md:py-16">
        <h1 className={h1}>{CONTINUITY.h1}</h1>
        <p className="mt-4 max-w-[60ch] text-[17px] leading-7 text-ink-muted">{CONTINUITY.sub}</p>
        <ul className="mt-8 border-t border-rule-strong">
          {CONTINUITY.bullets.map((b, i) => (
            <li key={b} className="flex gap-4 border-b border-rule py-4 text-base leading-7">
              <span className="font-mono text-ink-muted">{String(i + 1).padStart(2, "0")}</span>
              <span>{b}</span>
            </li>
          ))}
        </ul>
        <Link
          to={WAITLIST_PATH}
          onClick={() => track("continuity_reserve_click")}
          className="mt-8 inline-flex min-h-[52px] w-full items-center justify-center rounded-[10px] bg-dossier px-7 text-base font-semibold tabular-nums text-white transition-colors duration-150 hover:bg-dossier-ink sm:w-auto"
        >
          {CONTINUITY.cta(CONTINUITY_PRICE_LABEL[market.id])}
        </Link>
        <p className="mt-3 text-sm text-ink-muted">{CONTINUITY.notLive}</p>
        <Disclaimer />
      </main>
      <Footer />
    </div>
  );
}

type State = "idle" | "saving" | "joined" | "failed" | "invalid";

/** /continuity/waitlist: one email field into the `waitlist` table. */
export function WaitlistPage() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<State>("idle");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(email)) return setState("invalid");
    setState("saving");
    if (await joinWaitlist(email)) {
      track("waitlist_join");
      setState("joined");
    } else setState("failed");
  };
  return (
    <div className="flex min-h-[100dvh] flex-col bg-paper text-ink">
      <Navbar />
      <main className="mx-auto w-full max-w-[560px] flex-1 px-4 py-10 md:py-16">
        <h1 className={h1}>{CONTINUITY.waitlistTitle}</h1>
        <p className="mt-4 text-[17px] leading-7 text-ink-muted">{CONTINUITY.waitlistText}</p>
        {state === "joined" ? (
          <p role="status" className="mt-8 rounded-xl border border-rule bg-paper-raised p-5 text-base">
            {CONTINUITY.joined(email.trim())}
          </p>
        ) : (
          <form onSubmit={submit} className="mt-8 space-y-3" noValidate>
            <label htmlFor="waitlist-email" className="block text-sm font-medium">
              {CONTINUITY.emailLabel}
            </label>
            <input
              id="waitlist-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={CONTINUITY.emailPlaceholder}
              className="h-12 w-full rounded-[10px] border border-rule-strong bg-paper-raised px-4 text-base outline-none focus-visible:border-ink"
            />
            <button
              type="submit"
              disabled={state === "saving"}
              className="inline-flex min-h-[52px] w-full items-center justify-center rounded-[10px] bg-dossier px-7 text-base font-semibold text-white transition-colors duration-150 hover:bg-dossier-ink disabled:opacity-60"
            >
              {state === "saving" ? CONTINUITY.joining : CONTINUITY.join}
            </button>
            {state === "invalid" && <p role="alert" className="text-sm text-dossier-ink">{CONTINUITY.invalid}</p>}
            {state === "failed" && <p role="alert" className="text-sm text-dossier-ink">{CONTINUITY.failed}</p>}
            <p className="text-xs text-ink-muted">{CONTINUITY.waitlistNote}</p>
          </form>
        )}
        <Link to={CONTINUITY_PATH} className="mt-8 inline-flex min-h-[44px] items-center text-sm text-ink-muted underline underline-offset-4">
          {CONTINUITY.back}
        </Link>
        <Disclaimer />
      </main>
      <Footer />
    </div>
  );
}
