import { useEffect, useState } from "react";
import { track } from "@/analytics/track";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { SECTIONS, emptyFolder, type Folder } from "../folder";
import { loadFolder, loadSection, saveFolder, saveSection } from "../folderStorage";
import { loadCheck } from "../storage";
import { isCheckComplete } from "../householdCheck";
import { householdSize } from "../supplyList";
import { PREVIEW_PATH, RESULT_PATH } from "../paths";
import { FOLDER } from "../copy/en";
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
  const [folder, setFolder] = useState<Folder>(initialFolder);
  const [index, setIndex] = useState(initialSection);
  const [saved, setSaved] = useState<boolean | null>(null);

  useEffect(() => setSaved(saveFolder(folder)), [folder]);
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
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <Navbar />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-5 md:pt-8">
        <div className="mb-5 space-y-3">
          <div className="flex items-center justify-between">
            <h1 className="text-lg font-semibold text-foreground">{FOLDER.title}</h1>
            <span className="text-sm font-medium tabular-nums text-muted-foreground">{FOLDER.section(index + 1, TOTAL)}</span>
          </div>
          {/* CRO 4, endowed progress: the household check counts as the first of six steps. */}
          <Progress value={((index + 2) / (TOTAL + 1)) * 100} className="h-1.5" aria-label={FOLDER.section(index + 1, TOTAL)} />
          <h2 className="text-xl font-bold text-foreground">{section.title}</h2>
        </div>

        <Card className="p-5 md:p-6 mb-3">
          <View folder={folder} onChange={setFolder} />
        </Card>

        <button
          type="button"
          onClick={() => advance(true)}
          className="mb-4 min-h-[44px] self-start text-left text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          {FOLDER.skip}
        </button>

        <p role="status" className="text-xs text-center mb-4 text-muted-foreground">
          {saved === false ? FOLDER.notSaved : FOLDER.saved}
        </p>

        {/* Sticky so the phone keyboard never hides "Next" (DESIGN_SYSTEM.md section 6). */}
        <div className="sticky bottom-0 -mx-4 mt-auto flex gap-3 border-t border-border bg-background px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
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
    </div>
  );
}
