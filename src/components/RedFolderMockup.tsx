import { cn } from "@/lib/utils";

/**
 * The Jansen family's Red Folder (fictional data), rendered from the real
 * PDF generator by `npm run mockup` into public/mockup/. Three pages,
 * fanned: People in front, the supply list and the house page behind.
 */
export const MOCKUP_PAGES = [1, 2, 3, 4, 5, 6].map((n) => `/mockup/page-${n}.webp`);
const RATIO = "900 / 1273";

export function RedFolderMockup({ className }: { className?: string }) {
  const sheet = "absolute inset-0 rounded-[3px] bg-white shadow-xl ring-1 ring-black/5 overflow-hidden";
  return (
    <figure className={cn("relative mx-auto", className)} style={{ aspectRatio: RATIO }} aria-label="Example Red Folder for the fictional Jansen family">
      <div className={cn(sheet, "translate-x-[14%] translate-y-[3%] rotate-[7deg]")} aria-hidden>
        <img src={MOCKUP_PAGES[5]} alt="" width={900} height={1273} loading="lazy" decoding="async" className="h-full w-full" />
      </div>
      <div className={cn(sheet, "translate-x-[7%] rotate-[3deg]")} aria-hidden>
        <img src={MOCKUP_PAGES[3]} alt="" width={900} height={1273} loading="lazy" decoding="async" className="h-full w-full" />
      </div>
      <div className={sheet}>
        <img
          src={MOCKUP_PAGES[0]}
          alt="Page 1 of the Red Folder: emergency number, out-of-area contact, meeting point, and a card for each person"
          width={900}
          height={1273}
          fetchPriority="high"
          decoding="async"
          className="h-full w-full"
        />
      </div>
      <figcaption className="sr-only">Example with fictional data. Your folder holds your own answers.</figcaption>
    </figure>
  );
}
