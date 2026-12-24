import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Navbar from "@/components/Navbar";
import { track } from "@/analytics/track";
import { InAppNotice } from "../success/InAppNotice";
import { Button } from "@/components/ui/button";
import WizardProgress from "@/components/riskWizard/WizardProgress";
import { HOUSEHOLD_STEPS, applyAnswer, isCheckComplete, isStepAnswered, type HouseholdCheck } from "../householdCheck";
import { CheckStep, withShownDefault } from "../check/CheckStep";
import { CheckLivePanel, LiveBar } from "../live/LivePanel";
import { unlocks } from "../live/unlocks";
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

/** /start: the eight-question household check (docs/BOARD_DECISIONS.md 3.1). */
export default function StartPage() {
  const navigate = useNavigate();
  const market = useMarket();
  const [check, setCheck] = useState<HouseholdCheck>(() => loadCheck(market.defaultCountry));
  const [index, setIndex] = useState(() => resumeAt(check));

  const [saved, setSaved] = useState(true);
  useEffect(() => setSaved(saveCheck(check)), [check]);
  // The landing's hero may already have answered the first questions, so a
  // check can start at a later one; a finished check reopened is not a start.
  const [unfinished] = useState(() => !isCheckComplete(check));
  useEffect(() => {
    if (unfinished) track("check_started");
  }, [unfinished]);

  const update = useCallback((key: string, value: string | string[]) => {
    setCheck((current) => applyAnswer(current, key, value));
  }, []);

  const step = HOUSEHOLD_STEPS[index];
  const last = index === TOTAL - 1;
  const shown = withShownDefault(check, step.id);
  const answered = isStepAnswered(shown, index);

  const next = () => {
    if (!answered) return;
    if (shown !== check) setCheck(shown);
    if (last) navigate(RESULT_PATH);
    else setIndex(index + 1);
  };
  const back = () => (index > 0 ? setIndex(index - 1) : navigate(market.landingPath));

  return (
    <div className="flex min-h-[100dvh] flex-col bg-paper text-ink">
      <Navbar />
      <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 px-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
      <main className="flex w-full max-w-2xl flex-1 flex-col pt-5 md:pt-8 lg:max-w-none">
        <InAppNotice />
        <LiveBar parts={[]} saved={saved} items={unlocks(shown, market)} latestFirst />
        <div className="mb-6">
          <h1 className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-ink-muted">{START.title}</h1>
          <p className="mb-4 mt-1 text-sm text-ink-muted">{START.intro}</p>
          <WizardProgress currentStep={index} totalSteps={TOTAL} readinessPreview={null} />
        </div>

        <section className="mb-6">
          <CheckStep key={step.id} step={step} check={check} onAnswer={update} />
        </section>

        {/* Sticky so the phone keyboard never hides "Continue" (DESIGN_SYSTEM.md section 6). */}
        <div className="sticky bottom-0 -mx-4 mt-auto flex gap-3 border-t border-rule bg-paper px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] lg:mx-0 lg:px-0">
          <Button variant="outline" onClick={back} className="flex-1 h-12">
            <ArrowLeft className="mr-2 h-4 w-4" />
            {START.back}
          </Button>
          <Button onClick={next} disabled={!answered} className="flex-1 h-12">
            {last ? START.finish : START.next}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </main>
      <div className="hidden pt-5 md:pt-8 lg:block">
        <CheckLivePanel check={shown} market={market} />
      </div>
      </div>
    </div>
  );
}
