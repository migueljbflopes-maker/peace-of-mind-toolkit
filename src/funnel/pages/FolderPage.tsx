import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { SECTIONS, emptyFolder, type Folder } from "../folder";
import { loadFolder, saveFolder } from "../folderStorage";
import { loadCheck } from "../storage";
import { isCheckComplete } from "../householdCheck";
import { householdSize } from "../supplyList";
import { PREVIEW_PATH, RESULT_PATH } from "../paths";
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

export const FINISH_LABEL = "Preview my Red Folder";

const TOTAL = SECTIONS.length;
const SECTION_KEY = "amiready.funnel.folder.section.v1";

function initialFolder(): Folder {
  const stored = loadFolder();
  if (stored) return stored;
  const check = loadCheck();
  return emptyFolder(isCheckComplete(check) ? householdSize(check) : 1);
}

function initialSection(): number {
  try {
    const n = Number(localStorage.getItem(SECTION_KEY));
    return Number.isInteger(n) && n >= 0 && n < SECTION_VIEWS.length ? n : 0;
  } catch {
    return 0;
  }
}

/** /folder: the Red Folder builder. Saved in this browser only. */
export default function FolderPage() {
  const navigate = useNavigate();
  const [folder, setFolder] = useState<Folder>(initialFolder);
  const [index, setIndex] = useState(initialSection);
  const [saved, setSaved] = useState<boolean | null>(null);

  useEffect(() => setSaved(saveFolder(folder)), [folder]);
  useEffect(() => {
    try {
      localStorage.setItem(SECTION_KEY, String(index));
    } catch {
      // not essential
    }
    window.scrollTo(0, 0);
  }, [index]);

  const section = SECTIONS[index];
  const View = SECTION_VIEWS[index];
  const hasNext = index < SECTION_VIEWS.length - 1;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="max-w-2xl mx-auto px-4 py-5 md:py-8">
        <div className="mb-5 space-y-3">
          <div className="flex items-center justify-between">
            <h1 className="text-lg font-semibold text-foreground">Your Red Folder</h1>
            <span className="text-sm font-medium text-muted-foreground">
              Section {index + 1}/{TOTAL}
            </span>
          </div>
          <Progress value={((index + 1) / TOTAL) * 100} className="h-1.5" />
          <h2 className="text-xl font-bold text-foreground">{section.title}</h2>
        </div>

        <Card className="p-5 md:p-6 mb-5">
          <View folder={folder} onChange={setFolder} />
        </Card>

        <div className="flex gap-3">
          <Button variant="outline" className="flex-1 h-12" onClick={() => (index > 0 ? setIndex(index - 1) : navigate(RESULT_PATH))}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          <Button className="flex-1 h-12" onClick={() => (hasNext ? setIndex(index + 1) : navigate(PREVIEW_PATH))}>
            {hasNext ? "Next section" : FINISH_LABEL}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>

        <p role="status" className="text-xs text-center mt-4 text-muted-foreground">
          {saved === false
            ? "This browser would not save your answers. Keep this page open until you download the PDF."
            : "Saved on this device only. Nothing you type here is sent to us."}
        </p>
      </main>
    </div>
  );
}
