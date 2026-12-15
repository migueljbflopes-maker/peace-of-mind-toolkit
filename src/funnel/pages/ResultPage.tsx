import { useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { AlertCircle, ArrowRight, Check, Printer } from "lucide-react";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { COUNTRY_LIST } from "@/components/riskWizard/schema";
import { isCheckComplete } from "../householdCheck";
import { loadCheck } from "../storage";
import { SOURCES, gaps, householdSize, supplyList } from "../supplyList";
import { isValidEmail, saveLead } from "../leads";
import { FOLDER_PATH, START_PATH } from "../paths";

export const RESULT_CTA_LABEL = "Fill in your Red Folder (10 min)";

type EmailState = "idle" | "sending" | "sent" | "failed";

/** /result: the free supply list and three gaps (docs/BOARD_DECISIONS.md 3.2). */
export default function ResultPage() {
  const [check] = useState(loadCheck);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<EmailState>("idle");

  if (!isCheckComplete(check)) return <Navigate to={START_PATH} replace />;

  const people = householdSize(check);
  const country = COUNTRY_LIST.find((c) => c.value === check.country)?.label ?? check.country;
  const lines = supplyList(check);
  const sized = lines.filter((line) => line.amount || ["pets", "medication"].includes(line.id));
  const base = lines.filter((line) => !sized.includes(line));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!isValidEmail(email)) {
      setState("failed");
      return;
    }
    setState("sending");
    const result = await saveLead({ email, country: check.country, householdSize: people });
    setState(result.ok ? "sent" : "failed");
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="max-w-2xl mx-auto px-4 py-6 md:py-10 space-y-6">
        <header>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-2">Your result</p>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">Your 72-hour supply list</h1>
          <p className="text-muted-foreground mt-2">
            Sized for {people} {people === 1 ? "person" : "people"} in {country}.{" "}
            <Link to={START_PATH} className="underline underline-offset-2">
              Change answers
            </Link>
          </p>
        </header>

        <Card className="p-5 md:p-6" aria-labelledby="sized-heading">
          <h2 id="sized-heading" className="font-semibold mb-3">
            For your household
          </h2>
          <ul className="space-y-3" data-testid="sized-lines">
            {sized.map((line) => (
              <li key={line.id} className="flex gap-3">
                <Check className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" aria-hidden />
                <div>
                  <p className="font-medium text-foreground">{line.item}</p>
                  {line.amount && <p className="text-sm text-muted-foreground">{line.amount}</p>}
                </div>
              </li>
            ))}
          </ul>

          <h2 className="font-semibold mt-6 mb-3">Also in the kit</h2>
          <ul className="grid gap-2 text-sm text-muted-foreground" data-testid="base-lines">
            {base.map((line) => (
              <li key={line.id} className="flex gap-2">
                <span aria-hidden>•</span>
                {line.item}
              </li>
            ))}
          </ul>

          <p className="text-xs text-muted-foreground mt-6" data-testid="sources">
            From the official guidance (
            {SOURCES.map((source, i) => (
              <span key={source.href}>
                {i > 0 && ", "}
                <a href={source.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                  {source.label}
                </a>
              </span>
            ))}
            ): be ready for 72 hours, with 3 litres of water per person per day, and the kit items listed. The number of
            meals (3 a day per person) is our practical estimate, not an official figure.
          </p>
          <Button variant="outline" size="sm" className="mt-4 print:hidden" onClick={() => window.print()}>
            <Printer className="mr-2 h-4 w-4" />
            Print this list
          </Button>
        </Card>

        <Card className="p-5 md:p-6" aria-labelledby="gaps-heading">
          <h2 id="gaps-heading" className="font-semibold mb-3">
            3 gaps in your plan
          </h2>
          <ol className="space-y-3" data-testid="gaps">
            {gaps(check).map((gap) => (
              <li key={gap.id} className="flex gap-3">
                <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" aria-hidden />
                <div>
                  <p className="font-medium text-foreground">{gap.title}</p>
                  <p className="text-sm text-muted-foreground">{gap.detail}</p>
                </div>
              </li>
            ))}
          </ol>
          <Link to={FOLDER_PATH} className="block mt-6">
            <Button variant="cta" size="lg" className="w-full h-12">
              {RESULT_CTA_LABEL}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
          <p className="text-xs text-muted-foreground text-center mt-2">Free to fill in. Your answers stay on this device.</p>
        </Card>

        <Card className="p-5 md:p-6 print:hidden">
          {state === "sent" ? (
            <p role="status" className="text-sm text-foreground">
              Thanks, we've saved {email.trim()}. Email delivery is not switched on yet, so print the list above to keep
              it now.
            </p>
          ) : (
            <form onSubmit={submit} noValidate>
              <Label htmlFor="lead-email" className="font-semibold">
                Email me this supply list <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <p className="text-xs text-muted-foreground mt-1 mb-3">
                We keep only your email, country and household size. Nothing else you answered.
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  id="lead-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (state === "failed") setState("idle");
                  }}
                  className="h-11"
                />
                <Button type="submit" variant="outline" className="h-11" disabled={state === "sending"}>
                  {state === "sending" ? "Sending…" : "Email me this list"}
                </Button>
              </div>
              {state === "failed" && (
                <p role="alert" className="text-sm text-destructive mt-2">
                  {isValidEmail(email) ? "That didn't go through. Please try again." : "Please enter a valid email address."}
                </p>
              )}
            </form>
          )}
        </Card>
      </main>
    </div>
  );
}
