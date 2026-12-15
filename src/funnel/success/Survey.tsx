import { useState } from "react";
import { Button } from "@/components/ui/button";
import { track } from "@/analytics/track";
import { CONTINUITY_PRICE_LABEL } from "@/config/pricing";
import type { Market } from "../markets";
import { answerSurvey, type SurveyQuestion } from "../leads";
import { loadSurvey, saveSurvey } from "../unlockStorage";
import { SUCCESS, SURVEY_QUESTIONS } from "../copy/en";

/**
 * The two one-click questions under the download (BOARD_DECISIONS 3.5).
 * Stored as purchase id, question key and yes/no, nothing else.
 */
export function Survey({ purchaseId, market, onAnswer }: { purchaseId: string; market: Market; onAnswer?: (q: SurveyQuestion, a: "yes" | "no") => void }) {
  const [answers, setAnswers] = useState(loadSurvey);
  const [failed, setFailed] = useState<SurveyQuestion | null>(null);
  const questions: { key: SurveyQuestion; text: string; yes: string }[] = [
    { key: "compiler", text: SURVEY_QUESTIONS.compiler(), yes: SUCCESS.yes },
    { key: "continuity", text: SURVEY_QUESTIONS.continuity(CONTINUITY_PRICE_LABEL[market.id]), yes: SUCCESS.yesShort },
  ];

  const answer = async (key: SurveyQuestion, value: "yes" | "no") => {
    setFailed(null);
    // "Thanks" only once the answer is stored.
    if (!(await answerSurvey(purchaseId, key, value))) {
      setFailed(key);
      return;
    }
    const next = { ...loadSurvey(), [key]: value };
    setAnswers(next);
    saveSurvey(next);
    track("survey_answered", { q: key, a: value });
    onAnswer?.(key, value);
  };

  return (
    <section aria-labelledby="survey-title" className="mt-8 rounded-xl border border-border p-5">
      <h2 id="survey-title" className="font-semibold text-foreground mb-4">
        {SUCCESS.surveyTitle}
      </h2>
      <ol className="space-y-5">
        {questions.map((q) => (
          <li key={q.key}>
            <p className="text-sm text-foreground mb-2">{q.text}</p>
            {answers[q.key] ? (
              <p role="status" className="text-sm text-muted-foreground">
                {SUCCESS.thanks}
              </p>
            ) : (
              <div className="flex gap-2">
                <Button variant="outline" className="h-11" onClick={() => void answer(q.key, "yes")}>
                  {q.yes}
                </Button>
                <Button variant="outline" className="h-11" onClick={() => void answer(q.key, "no")}>
                  {SUCCESS.no}
                </Button>
              </div>
            )}
            {failed === q.key && (
              <p role="alert" className="text-sm text-destructive mt-2">
                {SUCCESS.surveyFailed}
              </p>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
