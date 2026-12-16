import { Check, Lock, Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { CHECK_CONTROLS, LIVE } from "../copy/en";

/**
 * The funnel's tap controls (C15e, DESIGN_SYSTEM.md section 7, "Default
 * effect"): large selectable cards and a − / + stepper. Plain buttons, no UI
 * library. Active state: a 1.5px charcoal border and a small check.
 */

interface ChoiceCardProps {
  label: string;
  selected: boolean;
  onSelect: () => void;
  /** "radio" for one answer, "checkbox" for several. */
  kind?: "radio" | "checkbox";
  /** Tighter padding for a grid of short labels (blood types). */
  compact?: boolean;
}

export function ChoiceCard({ label, selected, onSelect, kind = "radio", compact }: ChoiceCardProps) {
  return (
    <button
      type="button"
      role={kind}
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "flex w-full min-w-0 items-center justify-between rounded-[8px] border bg-paper-raised text-left text-ink transition-colors duration-150",
        compact ? "min-h-12 gap-1.5 px-2.5 py-2 text-sm" : "min-h-14 gap-3 px-4 py-3 text-base",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
        selected ? "border-ink shadow-[inset_0_0_0_0.5px_var(--ink)]" : "border-rule-strong hover:border-ink/40",
      )}
    >
      <span className={cn("min-w-0 break-words", selected && "font-medium")}>{label}</span>
      <span
        aria-hidden
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full border",
          compact ? "h-4 w-4" : "h-5 w-5",
          selected ? "border-ink bg-ink text-paper" : "border-rule-strong",
        )}
      >
        {selected && <Check className="h-3 w-3" strokeWidth={2.5} />}
      </span>
    </button>
  );
}

interface ChoiceGroupProps {
  label: string;
  options: { value: string; label: string }[];
  selected: string[];
  onToggle: (value: string) => void;
  multi?: boolean;
  columns?: 1 | 2 | 3;
}

export function ChoiceGroup({ label, options, selected, onToggle, multi, columns = 1 }: ChoiceGroupProps) {
  return (
    <div
      role={multi ? "group" : "radiogroup"}
      aria-label={label}
      className={cn("grid gap-3", columns === 2 && "sm:grid-cols-2", columns === 3 && "grid-cols-3")}
    >
      {options.map((o) => (
        <ChoiceCard
          key={o.value}
          label={o.label}
          kind={multi ? "checkbox" : "radio"}
          selected={selected.includes(o.value)}
          onSelect={() => onToggle(o.value)}
        />
      ))}
    </div>
  );
}

interface StepperProps {
  /** Plural noun for the accessible names: "adults", "children". */
  what: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}

export function Stepper({ what, value, min, max, onChange }: StepperProps) {
  const button =
    "flex h-14 w-14 items-center justify-center rounded-[8px] border border-rule-strong bg-paper-raised text-ink transition-colors duration-150 hover:border-ink/40 disabled:opacity-35 disabled:hover:border-rule-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
  return (
    <div className="flex items-center gap-4">
      <button type="button" className={button} aria-label={CHECK_CONTROLS.fewer(what)} disabled={value <= min} onClick={() => onChange(value - 1)}>
        <Minus className="h-5 w-5" strokeWidth={1.75} />
      </button>
      <output aria-live="polite" aria-label={what} className="min-w-[5ch] text-center font-mono text-[40px] font-medium leading-none tabular-nums text-ink">
        {value}
        {value >= max && <span className="sr-only"> {CHECK_CONTROLS.max}</span>}
        {value >= max && <span aria-hidden>+</span>}
      </output>
      <button type="button" className={button} aria-label={CHECK_CONTROLS.more(what)} disabled={value >= max} onClick={() => onChange(value + 1)}>
        <Plus className="h-5 w-5" strokeWidth={1.75} />
      </button>
    </div>
  );
}

/** The quiet "stays here" badge in the People and Contacts sections. */
export function LocalOnlyBadge() {
  return (
    <p className="inline-flex items-center gap-1.5 rounded-full border border-rule-strong px-3 py-1 font-mono text-[11px] uppercase tracking-[0.06em] text-ink-muted">
      <Lock className="h-3 w-3" strokeWidth={1.75} aria-hidden />
      {LIVE.localOnly}
    </p>
  );
}
