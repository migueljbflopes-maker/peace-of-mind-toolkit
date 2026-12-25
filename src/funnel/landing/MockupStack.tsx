import { cn } from "@/lib/utils";
import type { Angle } from "@/analytics/angle";
import { useMarket } from "../markets";
import { mockupFor, type MockupSet } from "@/components/RedFolderMockup";
import { LANDING } from "../copy/en";

const PAGE_ONE_ALT =
  "Page 1 of the Red Folder: emergency number, home address, out-of-area contact, meeting point, and each person's allergies and medication";
const FRIDGE_ALT =
  "The fridge sheet of the Red Folder: home address, emergency number, each person's allergies and medication, and who to call first";

const DUTCH_ALT = "The alerts sheet of the Red Folder: common NL-Alert phrases in Dutch with their English, and what to say when calling 112";

/** What the hero puts in front, and what peeks out behind (C15e message match). */
function heroPages(set: MockupSet, angle: Angle | null) {
  if (angle === "fridge") return { front: set.fridgeHero, alt: FRIDGE_ALT, behind: [set.pages[0], set.pages[7]] };
  if (angle === "alert" && set.dutch) return { front: set.dutch.hero, alt: DUTCH_ALT, behind: [set.pages[0], set.pages[6]] };
  if (angle === "blackout") return { front: set.pages[0], alt: PAGE_ONE_ALT, behind: [set.pages[1], set.pages[1]] };
  return { front: set.pages[0], alt: PAGE_ONE_ALT, behind: [set.pages[6], set.pages[1]] };
}

/** ?angle=kit: the sections as a numbered contact sheet. */
function KitSheet({ set, className }: { set: MockupSet; className?: string }) {
  return (
    <figure className={cn("mx-auto", className)} aria-label={`The printable sections, example for the fictional ${set.family} family`}>
      <ol className="grid grid-cols-4 gap-2 md:gap-3">
        {set.pages.map((src, i) => (
          <li key={src} className="relative">
            <img
              src={src}
              alt={i === 0 ? PAGE_ONE_ALT : `${LANDING.pageCaptions[i]}, example page`}
              width={set.width}
              height={set.height}
              fetchPriority={i === 0 ? "high" : undefined}
              loading={i === 0 ? undefined : "lazy"}
              decoding="async"
              className="w-full rounded-[2px] border border-rule bg-white"
            />
            <span className="absolute bottom-1 left-1 bg-paper/90 px-1 font-mono text-[10px] tabular-nums text-ink">{String(i + 1).padStart(2, "0")}</span>
          </li>
        ))}
      </ol>
      <figcaption className="sr-only">Example with fictional data. Your folder holds your own answers.</figcaption>
    </figure>
  );
}

/**
 * The hero's printed pages (launch spec, C13): one page in front at −2°,
 * two behind it. No red cover here: in the hero the call to action is the
 * only red fill. ?angle= changes which pages lead (C15e).
 */
/**
 * The red folder itself, in CSS (no image): a card cover with a darker
 * spine, a tab, and the paper label the PDF prints for its spine.
 */
export function RedCover({ family, className }: { family: string; className?: string }) {
  return (
    <div aria-hidden className={cn("absolute inset-0 rounded-[3px] bg-dossier", className)} style={{ boxShadow: PAPER_SHADOW }}>
      <div className="absolute inset-y-0 left-0 w-[7%] rounded-l-[3px] bg-black/15" />
      <div className="absolute -top-[3.5%] right-[12%] h-[4%] w-[26%] rounded-t-[3px] bg-dossier" />
      <div className="absolute left-[18%] right-[12%] top-[10%] border border-black/10 bg-paper-raised px-[7%] py-[6%] text-ink">
        <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-dossier-ink md:text-[10px]">Emergency</p>
        <p className="mt-1 text-[15px] font-semibold leading-tight md:text-lg">The Red Folder</p>
        <p className="mt-1 text-[10px] text-ink-muted md:text-xs">The {family} household</p>
      </div>
    </div>
  );
}

/** Paper on a desk: a contact shadow and a soft lift, one object only (DESIGN_SYSTEM 2). */
export const PAPER_SHADOW =
  "0 0.5px 0 rgba(35,30,27,0.08), 0 1px 2px rgba(35,30,27,0.10), 0 12px 24px -12px rgba(35,30,27,0.30), 0 30px 50px -30px rgba(35,30,27,0.28)";

export function MockupStack({ className, angle = null }: { className?: string; angle?: Angle | null }) {
  const set = mockupFor(useMarket());
  if (angle === "kit") return <KitSheet set={set} className={cn(className, "w-full max-w-[520px]")} />;
  const { front, alt, behind } = heroPages(set, angle);
  const ratio = `${set.width} / ${set.height}`;
  const sheet = "absolute inset-0 overflow-hidden rounded-[1px] bg-white";
  return (
    <figure
      className={cn("relative mx-auto", className)}
      style={{ aspectRatio: ratio }}
      aria-label={`Example Red Folder for the fictional ${set.family} family`}
    >
      <RedCover family={set.family} className="translate-x-[18%] translate-y-[5%] rotate-[5deg]" />
      <div className={cn(sheet, angle === "blackout" ? "translate-x-[56px] -translate-y-[8px] rotate-[4deg]" : "translate-x-[40px] -translate-y-[40px] rotate-[3deg]")} style={{ boxShadow: PAPER_SHADOW }} aria-hidden>
        <img src={behind[0]} alt="" width={set.width} height={set.height} loading="lazy" decoding="async" className="h-full w-full" />
      </div>
      {angle !== "blackout" && (
        <div className={cn(sheet, "translate-x-[24px] translate-y-[12px] rotate-[1deg]")} style={{ boxShadow: PAPER_SHADOW }} aria-hidden>
          <img src={behind[1]} alt="" width={set.width} height={set.height} loading="lazy" decoding="async" className="h-full w-full" />
        </div>
      )}
      <div className={cn(sheet, "-rotate-2")} style={{ boxShadow: PAPER_SHADOW }}>
        <img src={front} alt={alt} width={set.width} height={set.height} fetchPriority="high" decoding="async" className="h-full w-full" />
      </div>
      <figcaption className="sr-only">Example with fictional data. Your folder holds your own answers.</figcaption>
    </figure>
  );
}

/** Phones: the top of the lead page and the red cover in a 236 px strip, fading into the paper. */
export function MockupStrip({ className, angle = null }: { className?: string; angle?: Angle | null }) {
  const set = mockupFor(useMarket());
  if (angle === "kit") return <KitSheet set={set} className={className} />;
  const { front, alt } = heroPages(set, angle);
  return (
    <figure
      className={cn("relative h-[236px] overflow-hidden px-2 pt-1", className)}
      style={{ maskImage: "linear-gradient(to bottom, #000 72%, transparent)" }}
      aria-label={`Example Red Folder for the fictional ${set.family} family`}
    >
      <div className="relative mx-auto mt-4 w-[82%]" style={{ aspectRatio: `${set.width} / ${set.height}` }}>
        <RedCover family={set.family} className="translate-x-[9%] translate-y-[2%] rotate-[4deg]" />
        <img
          src={front}
          alt={alt}
          width={set.width}
          height={set.height}
          fetchPriority="high"
          decoding="async"
          className="relative w-full -rotate-2 rounded-[1px] bg-white"
          style={{ boxShadow: PAPER_SHADOW }}
        />
      </div>
    </figure>
  );
}
