import { useEffect, useState } from "react";
import { track } from "@/analytics/track";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { SECTIONS, catalogOf, emptyFolder, type Folder } from "../folder";
import { reconcile } from "../photoStore";
import { loadFolder, loadSection, saveFolder, saveSection } from "../folderStorage";
import { loadCheck } from "../storage";
import { isCheckComplete } from "../householdCheck";
import { householdSize } from "../supplyList";
import { PREVIEW_PATH, RESULT_PATH } from "../paths";
import { FOLDER } from "../copy/en";
import { activeEditAccess } from "../edit/editAccess";
import { PaidBanner, RestoreBackup } from "../edit/EditControls";
import { FolderLivePanel, LiveBar, folderBarParts } from "../live/LivePanel";
import { copiesUnlock, unlocks } from "../live/unlocks";
import { usePageCount } from "../live/usePageCount";
import { useMarket } from "../markets";
import {
  ContactsSection,
  DocumentsSection,
  HouseSection,
  PeopleSection,
  PlansSection,
  type SectionProps,
} from "../folder/sections";

/** The five sections, in Board order (docs/BOARD_DECISIONS.md 3.3). */
const SECTION_VIEWS: ((props: SectionProps) => JSX.Element)[] = [
  PeopleSection,
  ContactsSection,
  PlansSection,
  DocumentsSection,
  HouseSection,
];

export const FINISH_LABEL = FOLDER.finish;

const TOTAL = SECTIONS.length;
function initialFolder(): Folder {
  const stored = loadFolder();
  if (stored) return stored;
  const check = loadCheck();
  return emptyFolder(isCheckComplete(check) ? householdSize(check) : 1);
}

function initialSection(): number {
  return loadSection(SECTION_VIEWS.length);
}

/** /folder: the Red Folder builder. Saved in this browser only. */
export default function FolderPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [folder, setFolder] = useState<Folder>(initialFolder);
  // ?edit=1 (from /success): back to the first section to correct anything.
  const [index, setIndex] = useState(() => (params.get("edit") === "1" ? 0 : initialSection()));
  const [check, setCheck] = useState(() => loadCheck());
  const market = useMarket();
  // The real page total, counted on this device once the first screen is up (value showcase).
  const pages = usePageCount(folder, isCheckComplete(check) ? check : null, market);
  // Feedback 2026-12-16: inside the 30 days after payment, edits download free.
  const [paid] = useState(() => activeEditAccess());
  const [saved, setSaved] = useState<boolean | null>(null);

  useEffect(() => setSaved(saveFolder(folder)), [folder]);

  // Document photos (05 Documents): drop photos no entry names, and entries' photos this browser does not hold.
  const syncPhotos = (f: Folder) => {
    const catalog = catalogOf(f);
    void reconcile(catalog).then((kept) => {
      if (kept === catalog) return;
      // Only clear the photos this browser lacks, on the folder as it is now (it may have changed meanwhile).
      const lost = new Set(kept.filter((e, i) => !e.photo && catalog[i].photo).map((e) => e.id));
      setFolder((now) => ({
        ...now,
        documents: { ...now.documents, catalog: catalogOf(now).map((e) => (lost.has(e.id) ? { ...e, photo: null } : e)) },
      }));
    });
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => syncPhotos(folder), []);
  useEffect(() => {
    saveSection(index);
    window.scrollTo(0, 0);
  }, [index]);

  const section = SECTIONS[index];
  const View = SECTION_VIEWS[index];
  const hasNext = index < SECTION_VIEWS.length - 1;

  const advance = (skipped: boolean) => {
    const n = (index + 1) as 1 | 2 | 3 | 4 | 5;
    track("builder_section_completed", skipped ? { n, skipped: "true" } : { n });
    if (hasNext) setIndex(index + 1);
    else navigate(PREVIEW_PATH);
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-paper text-ink">
      <Navbar />
      <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 px-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
      <main className="flex w-full max-w-2xl flex-1 flex-col pt-5 md:pt-8 lg:max-w-none">
        <LiveBar parts={folderBarParts(folder, pages)} saved={saved !== false} items={[...unlocks(check, market), ...copiesUnlock(folder)]} pages={pages} />
        {paid && (
          <div className="mb-4">
            <PaidBanner editableUntil={paid.editableUntil} withButton />
          </div>
        )}
        <div className="mb-6 space-y-3">
          <div className="flex items-center justify-between">
            <h1 className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-ink-muted">{FOLDER.title}</h1>
            <span className="font-mono text-[12px] font-medium tabular-nums text-ink-muted">{FOLDER.section(index + 1, TOTAL)}</span>
          </div>
          {/* CRO 4, endowed progress: the household check counts as the first of six steps. */}
          <Progress value={((index + 2) / (TOTAL + 1)) * 100} className="h-1.5" aria-label={FOLDER.section(index + 1, TOTAL)} />
          <h2 className="pt-2 text-[26px] font-semibold leading-8 tracking-[-0.01em] text-ink">{section.title}</h2>
        </div>

        <section className="mb-3">
          <View folder={folder} onChange={setFolder} check={check} />
        </section>

        <button
          type="button"
          onClick={() => advance(true)}
          className="mb-4 min-h-[44px] scroll-mb-28 self-start text-left text-sm text-ink-muted underline underline-offset-4 hover:text-ink"
        >
          {FOLDER.skip}
        </button>

        <RestoreBackup
          onRestore={(restored, restoredCheck) => {
            setFolder(restored);
            setCheck(restoredCheck);
            syncPhotos(restored);
          }}
        />

        <p role="status" className="mb-4 text-center text-xs text-ink-muted">
          {saved === false ? FOLDER.notSaved : FOLDER.saved}
        </p>

        {/* Sticky so the phone keyboard never hides "Next" (DESIGN_SYSTEM.md section 6). */}
        <div className="sticky bottom-0 -mx-4 mt-auto flex gap-3 border-t border-rule bg-paper px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] lg:mx-0 lg:px-0">
          <Button variant="outline" className="flex-1 h-12" onClick={() => (index > 0 ? setIndex(index - 1) : navigate(RESULT_PATH))}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            {FOLDER.back}
          </Button>
          <Button className="flex-1 h-12" onClick={() => advance(false)}>
            {hasNext ? FOLDER.next : FINISH_LABEL}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </main>
      <div className="hidden pt-5 md:pt-8 lg:block">
        <FolderLivePanel folder={folder} check={check} market={market} pages={pages} />
      </div>
      </div>
    </div>
  );
}
