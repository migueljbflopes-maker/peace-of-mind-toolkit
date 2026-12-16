import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { SECTIONS } from "../folder";
import { loadFolder, loadSection } from "../folderStorage";
import { FOLDER_PATH, START_PATH } from "../paths";
import { LANDING } from "../copy/en";

/**
 * Where "Start my Red Folder" leads. A visitor who already has a folder on
 * this device continues it at the section they were on (C13, CRO 1); it
 * reads local storage only.
 */
export function useStartTarget(): { href: string; resumeLabel: string | null } {
  if (!loadFolder()) return { href: START_PATH, resumeLabel: null };
  const section = loadSection(SECTIONS.length) + 1;
  return { href: FOLDER_PATH, resumeLabel: LANDING.resume(section, SECTIONS.length) };
}

/** The red call to action. One per viewport (DESIGN_SYSTEM.md section 7). */
export function StartCta({ label = LANDING.cta, className, tone = "paper" }: { label?: string; className?: string; tone?: "paper" | "ink" }) {
  const target = useStartTarget();
  return (
    <Link
      to={target.href}
      className={cn(
        "inline-flex min-h-[52px] items-center justify-center rounded-[4px] bg-dossier px-7 text-center text-base font-semibold text-white",
        "transition-colors duration-150 hover:bg-dossier-ink active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",
        tone === "ink" ? "focus-visible:outline-paper" : "focus-visible:outline-ink",
        "md:min-h-[56px] md:text-[17px]",
        className,
      )}
    >
      {target.resumeLabel ?? label}
    </Link>
  );
}
