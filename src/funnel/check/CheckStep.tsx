import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { COUNTRY_LIST } from "@/components/riskWizard/schema";
import { MAX_COUNT, type HouseholdCheck, type Pet } from "../householdCheck";
import { CHECK_CONTROLS } from "../copy/en";
import { ChoiceGroup, Stepper } from "./controls";
import type { WizardStep } from "@/components/riskWizard/schema";

/** Where a stepper starts when the question has no answer yet (Default effect). */
export const STEPPER_DEFAULTS = { adults: 2, children: 0 } as const;

export function isCounted(id: string): id is "adults" | "children" {
  return id === "adults" || id === "children";
}

/**
 * The check as the screen shows it: an unanswered stepper counts as its
 * default. The default is stored only when the visitor continues, so a
 * reload still resumes at that question.
 */
export function withShownDefault(check: HouseholdCheck, id: string): HouseholdCheck {
  return isCounted(id) && check[id] === null ? { ...check, [id]: STEPPER_DEFAULTS[id] } : check;
}

interface CheckStepProps {
  step: WizardStep;
  check: HouseholdCheck;
  onAnswer: (key: string, value: string | string[]) => void;
}

/**
 * One question of the household check (C15e): a country list, a − / +
 * stepper for counts, or large selectable cards.
 */
export function CheckStep({ step, check, onAnswer }: CheckStepProps) {
  const counted = isCounted(step.id);
  const current = counted ? check[step.id as "adults" | "children"] : null;

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <h2 className="text-[22px] font-semibold leading-7 tracking-[-0.01em] text-ink md:text-[26px] md:leading-8">{step.title}</h2>
        {step.helper && <p className="max-w-[60ch] text-base leading-6 text-ink-muted">{step.helper}</p>}
      </div>

      {step.id === "country" && (
        <Select value={check.country} onValueChange={(v) => onAnswer("country", v)}>
          <SelectTrigger aria-label={CHECK_CONTROLS.country} className="h-14 w-full rounded-[4px] border-rule-strong bg-paper-raised text-base">
            <SelectValue placeholder={CHECK_CONTROLS.countryPlaceholder} />
          </SelectTrigger>
          <SelectContent className="max-h-64">
            {COUNTRY_LIST.map((c) => (
              <SelectItem key={c.value} value={c.value}>
                {c.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {counted && (
        <Stepper
          what={step.id}
          value={current ?? STEPPER_DEFAULTS[step.id as "adults" | "children"]}
          min={step.id === "adults" ? 1 : 0}
          max={MAX_COUNT}
          onChange={(n) => onAnswer(step.id, String(n))}
        />
      )}

      {step.id === "pets" && step.options && (
        <ChoiceGroup
          label={step.title}
          multi
          columns={2}
          options={step.options.map((o) => ({ value: String(o.value), label: o.label }))}
          selected={check.pets}
          onToggle={(value) => {
            const pet = value as Pet;
            const has = check.pets.includes(pet);
            let next: Pet[];
            if (pet === "none") next = has ? [] : ["none"];
            else next = has ? check.pets.filter((p) => p !== pet) : [...check.pets.filter((p) => p !== "none"), pet];
            onAnswer("pets", next);
          }}
        />
      )}

      {(step.id === "hasGas" || step.id === "hasCar") && step.options && (
        <ChoiceGroup
          label={step.title}
          columns={2}
          options={step.options.map((o) => ({ value: String(o.value), label: o.label }))}
          selected={check[step.id] === null ? [] : [check[step.id] ? "yes" : "no"]}
          onToggle={(value) => onAnswer(step.id, value)}
        />
      )}

      {(step.id === "medication" || step.id === "home") && step.options && (
        <ChoiceGroup
          label={step.title}
          columns={2}
          options={step.options.map((o) => ({ value: String(o.value), label: o.label }))}
          selected={
            step.id === "medication"
              ? check.medication === null
                ? []
                : [check.medication ? "yes" : "no"]
              : check.home
                ? [check.home]
                : []
          }
          onToggle={(value) => onAnswer(step.id, value)}
        />
      )}
    </div>
  );
}
