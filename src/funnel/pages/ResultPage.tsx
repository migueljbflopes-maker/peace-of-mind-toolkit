import { useEffect, useState, type FormEvent } from "react";
import { track } from "@/analytics/track";
import { Link, Navigate } from "react-router-dom";
import { ArrowRight, Printer } from "lucide-react";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { COUNTRY_LIST } from "@/components/riskWizard/schema";
import { isCheckComplete } from "../householdCheck";
import { loadCheck } from "../storage";
import { DAYS, MEALS_PER_PERSON_PER_DAY, gaps, householdSize, supplyList, waterTotal } from "../supplyList";
import { isValidEmail, sendSupplyList, type SupplyListResult } from "../leads";
import { FOLDER_PATH, START_PATH } from "../paths";
import { useMarket } from "../markets";
import { RESULT } from "../copy/en";
import { useStartTarget } from "../landing/StartCta";

export const RESULT_CTA_LABEL = RESULT.cta;

type EmailState = "idle" | "sending" | "sent" | "failed";

/** /result: the free supply list and three gaps (docs/BOARD_DECISIONS.md 3.2). */
export default function ResultPage() {
  const market = useMarket();
  const [check] = useState(() => loadCheck(market.defaultCountry));
  const [email, setEmail] = useState("");
  const [state, setState] = useState<EmailState>("idle");
  const [outcome, setOutcome] = useState<SupplyListResult | null>(null);
  const complete = isCheckComplete(check);
  // CRO 1: a folder already on this device is continued, not restarted.
  const { resumeLabel } = useStartTarget();
  useEffect(() => {
    if (complete) track("check_completed");
  }, [complete]);

  if (!complete) return <Navigate to={START_PATH} replace />;

  const people = householdSize(check);
  const country = COUNTRY_LIST.find((c) => c.value === check.country)?.label ?? check.country;
  const lines = supplyList(check, market);
  const sized = lines.filter((line) => line.amount || ["pets", "medication"].includes(line.id));
  const base = lines.filter((line) => !sized.includes(line));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!isValidEmail(email)) {
      setState("failed");
      return;
    }
    setState("sending");
    const result = await sendSupplyList({ email, country: check.country, householdSize: people }, market.id);
    setOutcome(result);
    setState(result.ok ? "sent" : "failed");
  };

  const fiche = [
    [RESULT.fiche.household, `${people} ${people === 1 ? "person" : "people"}`],
    [RESULT.fiche.country, country],
    [RESULT.fiche.water, `${waterTotal(people, market)} ${market.water.unit}`],
    [RESULT.fiche.meals, String(people * MEALS_PER_PERSON_PER_DAY * DAYS)],
    [RESULT.fiche.duration, RESULT.fiche.hours],
  ];
  const label = "font-mono text-[11px] uppercase leading-4 tracking-[0.12em] text-ink-muted";

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Navbar />
      <main className="mx-auto w-full max-w-[1200px] px-4 py-8 md:px-8 md:py-14">
        <header className="border-b border-ink pb-6">
          <p className={label}>{RESULT.eyebrow}</p>
          <h1 className="mt-3 text-[34px] font-semibold leading-[1.05] tracking-[-0.03em] text-ink md:text-[56px]">{RESULT.title}</h1>
          <p className="mt-3 text-base text-ink-muted">
            {RESULT.sizedFor(people, country)}{" "}
            <Link to={START_PATH} className="text-ink underline underline-offset-4">
              {RESULT.changeAnswers}
            </Link>
          </p>
        </header>

        {/* The spec line of the report: household, country and the two quantities. */}
        <dl className="grid grid-cols-2 border-b border-rule-strong sm:grid-cols-5">
          {fiche.map(([k, v], i) => (
            <div key={k} className={`border-rule py-4 pr-3 ${i > 0 ? "sm:border-l sm:pl-4" : ""} ${i % 2 === 1 ? "border-l pl-4 sm:pl-4" : ""} ${i >= 2 ? "border-t sm:border-t-0" : ""}`}>
              <dt className={label}>{k}</dt>
              <dd className="mt-1 font-mono text-[22px] font-medium leading-7 tabular-nums text-ink md:text-[28px] md:leading-9">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:gap-10">
          <section aria-labelledby="sized-heading" className="lg:col-span-7">
            <h2 id="sized-heading" className={label}>
              {RESULT.forHousehold}
            </h2>
            <ul className="mt-3 border-t border-rule-strong" data-testid="sized-lines">
              {sized.map((line, i) => (
                <li key={line.id} className="grid grid-cols-[2.5rem_1fr] gap-2 border-b border-rule py-4">
                  <span className="pt-0.5 font-mono text-sm tabular-nums text-ink-muted">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <p className="text-[17px] font-medium leading-6 text-ink">{line.item}</p>
                    {line.amount && <p className="mt-1 font-mono text-[13px] tabular-nums text-ink-muted">{line.amount}</p>}
                  </div>
                </li>
              ))}
            </ul>

            <h2 className={`${label} mt-10`}>{RESULT.alsoInKit}</h2>
            <ul className="mt-3 grid border-t border-rule-strong text-[15px] text-ink sm:grid-cols-2 sm:gap-x-8" data-testid="base-lines">
              {base.map((line) => (
                <li key={line.id} className="flex gap-3 border-b border-rule py-2.5">
                  <span aria-hidden className="mt-[7px] h-2.5 w-2.5 shrink-0 border border-ink" />
                  {line.item}
                </li>
              ))}
            </ul>

            <p className="mt-6 max-w-[72ch] text-xs leading-5 text-ink-muted" data-testid="sources">
              {RESULT.sourceIntro}
              {market.sources.map((source, i) => (
                <span key={source.href}>
                  {i > 0 && ", "}
                  <a href={source.href} target="_blank" rel="noopener noreferrer" className="text-ink underline underline-offset-2">
                    {source.label}
                  </a>
                </span>
              ))}
              {RESULT.sourceRule(market)}
            </p>
            <Button variant="outline" className="mt-5 h-11 rounded-[4px] border-ink bg-transparent text-ink hover:bg-ink hover:text-paper print:hidden" onClick={() => window.print()}>
              <Printer className="mr-2 h-4 w-4" strokeWidth={1.75} />
              {RESULT.print}
            </Button>
          </section>

          <div className="space-y-8 lg:col-span-5">
            <section aria-labelledby="gaps-heading" className="border border-ink bg-paper-raised p-5 md:p-6 print:hidden">
              <h2 id="gaps-heading" className="text-[22px] font-semibold leading-7 tracking-[-0.01em] text-ink">
                {RESULT.gapsTitle}
              </h2>
              <ol className="mt-4" data-testid="gaps">
                {gaps(check, market).map((gap, i) => (
                  <li key={gap.id} className="border-t border-rule py-4">
                    <p className={label}>{RESULT.gapLabel(i + 1)}</p>
                    <p className="mt-1 text-[17px] font-semibold leading-6 text-ink">{gap.title}</p>
                    <p className="mt-1 text-[15px] leading-6 text-ink-muted">{gap.detail}</p>
                  </li>
                ))}
              </ol>
              <Link
                to={FOLDER_PATH}
                className="mt-2 flex min-h-[56px] w-full items-center justify-center rounded-[4px] bg-dossier px-5 text-center text-base font-semibold text-white transition-colors duration-150 hover:bg-dossier-ink active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                {resumeLabel ?? RESULT_CTA_LABEL}
                <ArrowRight className="ml-2 h-4 w-4" strokeWidth={1.75} aria-hidden />
              </Link>
              <p className="mt-3 text-sm text-ink">{RESULT.endowed}</p>
              <p className="mt-1 text-xs text-ink-muted">{RESULT.ctaNote}</p>
            </section>

        <section className="border-t border-rule-strong pt-5 print:hidden">
          {state === "sent" ? (
            <p role="status" className="text-sm text-ink">
              {outcome?.ok && outcome.sent
                ? RESULT.emailSent(email.trim())
                : outcome?.ok && "reason" in outcome && outcome.reason === "recent"
                  ? RESULT.emailRecent(email.trim())
                  : RESULT.emailNotSent(email.trim())}
            </p>
          ) : (
            <form onSubmit={submit} noValidate>
              <Label htmlFor="lead-email" className="font-semibold text-ink">
                {RESULT.emailLabel} <span className="font-normal text-ink-muted">{RESULT.optional}</span>
              </Label>
              <p className="mb-3 mt-1 text-xs text-ink-muted">
                {RESULT.emailNote}
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  id="lead-email"
                  type="email"
                  autoComplete="email"
                  placeholder={RESULT.emailPlaceholder}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (state === "failed") setState("idle");
                  }}
                  className="h-12 rounded-[4px] border-rule-strong bg-paper-raised text-base"
                />
                <Button type="submit" variant="outline" className="h-12 rounded-[4px] border-ink bg-transparent text-ink hover:bg-ink hover:text-paper" disabled={state === "sending"}>
                  {state === "sending" ? RESULT.emailSending : RESULT.emailButton}
                </Button>
              </div>
              {state === "failed" && (
                <p role="alert" className="text-sm text-destructive mt-2">
                  {isValidEmail(email) ? RESULT.emailRetry : RESULT.emailInvalid}
                </p>
              )}
            </form>
          )}
        </section>
          </div>
        </div>
      </main>
    </div>
  );
}
