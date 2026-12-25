import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { PenLine } from "lucide-react";
import type { Market } from "../markets";
import { emptyFolder } from "../folder";
import { EMPTY_CHECK, isCheckComplete, type HouseholdCheck } from "../householdCheck";
import { loadCheck } from "../storage";
import { Stepper } from "../check/controls";
import { MAX_COUNT } from "../householdCheck";
import { FOLDER_PATH, START_PATH } from "../paths";
import { DOWNLOAD } from "../copy/en";
import { BLANK, OFFER } from "../copy/offer";
import { PdfDownload } from "./DownloadPanel";

/**
 * A purchase opened on a device with no answers: the buyer paid first, or
 * uses the link on a second home's phone. They can print the pages blank
 * now, sized for their household, or fill them in on screen. The two counts
 * only size this PDF: nothing here is stored or sent.
 */
export function BlankPanel({ market }: { market: Market }) {
  const [stored] = useState(() => loadCheck(market.defaultCountry));
  const [adults, setAdults] = useState(stored.adults ?? 2);
  const [children, setChildren] = useState(stored.children ?? 0);
  // What /build asked is kept, so these are the pages it showed. Unanswered
  // questions print their lines; medication too, so a blank page can take it.
  const check = useMemo<HouseholdCheck>(
    () => ({ ...EMPTY_CHECK, country: stored.country, adults, children, pets: stored.pets, medication: stored.medication ?? true }),
    [stored, adults, children],
  );
  const folder = useMemo(() => emptyFolder(adults + children), [adults, children]);

  return (
    <div className="space-y-5 rounded-[4px] border border-rule-strong bg-paper-raised p-5" data-testid="blank-panel">
      <div>
        <h2 className="text-lg font-semibold leading-6 text-ink">{BLANK.title}</h2>
        <p className="mt-1 text-[15px] leading-6 text-ink-muted">{BLANK.text}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-2 text-sm font-medium text-ink">{OFFER.adults}</p>
          <Stepper what="adults" value={adults} min={1} max={MAX_COUNT} onChange={setAdults} />
        </div>
        <div>
          <p className="mb-2 text-sm font-medium text-ink">{OFFER.children}</p>
          <Stepper what="children" value={children} min={0} max={MAX_COUNT} onChange={setChildren} />
        </div>
      </div>
      <PdfDownload folder={folder} check={check} market={market} fileName="Red-Folder-blank.pdf" label={BLANK.download} note={BLANK.onDevice} />
      <div className="border-t border-rule pt-4">
        <Link to={isCheckComplete(stored) ? FOLDER_PATH : START_PATH} className="inline-flex min-h-11 items-center gap-2 text-base font-semibold text-ink underline underline-offset-4">
          <PenLine className="h-4 w-4" strokeWidth={1.75} aria-hidden />
          {DOWNLOAD.noFolderCta}
        </Link>
        <p className="mt-1 text-sm leading-5 text-ink-muted">{BLANK.elsewhere}</p>
      </div>
    </div>
  );
}
