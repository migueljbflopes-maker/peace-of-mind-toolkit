import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Navbar from "@/components/Navbar";
import { track } from "@/analytics/track";
import { InAppNotice } from "../success/InAppNotice";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import WizardStep from "@/components/riskWizard/WizardStep";
import WizardProgress from "@/components/riskWizard/WizardProgress";
import {
  HOUSEHOLD_STEPS,
  applyAnswer,
  isStepAnswered,
  toStepAnswers,
  type HouseholdCheck,
} from "../householdCheck";
import { hasStoredCheck, loadCheck, saveCheck } from "../storage";
import { RESULT_PATH } from "../paths";
import { useMarket } from "../markets";
import { START } from "../copy/en";

const TOTAL = HOUSEHOLD_STEPS.length;

/**
 * A first visit starts at question 1. Back on /start with stored answers
 * (a reload, or the Back link from /result), continue at the first
 * unanswered question.
 */
function resumeAt(check: HouseholdCheck): number {
  if (!hasStoredCheck()) return 0;
  const index = HOUSEHOLD_STEPS.findIndex((_, i) => !isStepAnswered(check, i));
  return index === -1 ? TOTAL - 1 : index;
}

/** /start: the six-question household check (docs/BOARD_DECISIONS.md 3.1). */
export default function StartPage() {
  const navigate = useNavigate();
  const market = useMarket();
  const [check, setCheck] = useState<HouseholdCheck>(() => loadCheck(market.defaultCountry));
  const [index, setIndex] = useState(() => resumeAt(check));

  useEffect(() => saveCheck(check), [check]);
  useEffect(() => {
    if (index === 0) track("check_started");
  }, [index]);

  const update = useCallback((key: string, value: string | string[]) => {
    setCheck((current) => applyAnswer(current, key, value));
  }, []);

  const step = HOUSEHOLD_STEPS[index];
  const last = index === TOTAL - 1;

  const next = () => {
    if (!isStepAnswered(check, index)) return;
    if (last) navigate(RESULT_PATH);
    else setIndex(index + 1);
  };
  const back = () => (index > 0 ? setIndex(index - 1) : navigate(market.landingPath));

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <Navbar />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-5 md:pt-8">
        <InAppNotice />
        <div className="mb-5">
          <h1 className="text-lg font-semibold text-foreground">{START.title}</h1>
          <p className="text-xs text-muted-foreground mb-4">
            {START.intro}
          </p>
          <WizardProgress currentStep={index} totalSteps={TOTAL} readinessPreview={null} />
        </div>

        <Card className="p-5 md:p-6 mb-5 bg-card border-border/50 shadow-sm">
          <WizardStep
            key={step.id}
            step={step}
            answers={toStepAnswers(check) as never}
            onUpdateAnswer={update}
            sectionId="household"
          />
        </Card>

        {/* Sticky so the phone keyboard never hides "Continue" (DESIGN_SYSTEM.md section 6). */}
        <div className="sticky bottom-0 -mx-4 mt-auto flex gap-3 border-t border-border bg-background px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <Button variant="outline" onClick={back} className="flex-1 h-12">
            <ArrowLeft className="mr-2 h-4 w-4" />
            {START.back}
          </Button>
          <Button onClick={next} disabled={!isStepAnswered(check, index)} className="flex-1 h-12">
            {last ? START.finish : START.next}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </main>
    </div>
  );
}
