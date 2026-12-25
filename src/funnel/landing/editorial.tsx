import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The landing's editorial grammar (C15f, "civic utility"): a mono section
 * index on a 1px rule, a 12-column grid, and one scale of headings. Plain
 * Tailwind; no library.
 */
export const wrap = "mx-auto w-full max-w-[1200px] px-4 md:px-8";
export const mono = "font-mono text-[11px] uppercase leading-4 tracking-[0.12em] text-ink-muted md:text-xs";
/** The page's buy buttons away from the hero: ink, so red stays for the hero, the price bar and the payment itself. */
export const ink =
  "inline-flex items-center justify-center rounded-[4px] bg-ink px-6 text-center text-base font-semibold text-paper transition-colors duration-150 hover:bg-[color-mix(in_oklab,var(--ink)_85%,var(--paper))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
export const h2 = "text-[28px] font-semibold leading-[1.1] tracking-[-0.02em] text-ink md:text-[40px]";

/** "01 / The problem": the index line that opens each section. */
export function SectionIndex({ n, label, tone = "paper" }: { n: number; label: string; tone?: "paper" | "ink" }) {
  return (
    <p className={cn(mono, "flex items-center gap-3 border-t pt-3", tone === "ink" ? "border-paper/25 text-paper/70" : "border-rule-strong")}>
      <span className="tabular-nums">{String(n).padStart(2, "0")}</span>
      <span aria-hidden>/</span>
      <span>{label}</span>
    </p>
  );
}

/** A section with its index on the left (4 of 12 columns) and content on the right. */
export function Section({
  n,
  label,
  title,
  id,
  tone = "paper",
  children,
  className,
}: {
  n: number;
  label: string;
  title: ReactNode;
  id?: string;
  tone?: "paper" | "ink";
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={cn("scroll-mt-16 py-14 md:py-24", tone === "ink" && "bg-ink text-paper", className)}>
      <div className={cn(wrap, "grid gap-y-8 md:grid-cols-12 md:gap-x-8")}>
        <div className="md:col-span-4">
          <SectionIndex n={n} label={label} tone={tone} />
          <h2 className={cn(h2, "mt-6", tone === "ink" && "text-paper")}>{title}</h2>
        </div>
        <div className="md:col-span-8 md:pt-[52px]">{children}</div>
      </div>
    </section>
  );
}
