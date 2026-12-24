import { useEffect, useMemo, useState } from "react";
import { Download, ExternalLink, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Market } from "../markets";
import type { Folder } from "../folder";
import { loadFolder } from "../folderStorage";
import { loadCheck } from "../storage";
import { canBuildFolder, type HouseholdCheck } from "../householdCheck";
import { pdfFileName } from "./fileName";
import { buildRedFolderBlob } from "../pdf/lazy";
import { BlankPanel } from "./BlankPanel";
import { DOWNLOAD } from "../copy/en";

type State = { kind: "building" } | { kind: "ready"; url: string; file: File } | { kind: "failed" };

/** Whether this device holds enough answers for a filled-in PDF; otherwise the blank one is offered. */
export const hasAnswers = () => !!loadFolder() && canBuildFolder(loadCheck());

/** The download, once the server has said this purchase is real (C11): filled in, or blank when this device has no answers. */
export function DownloadPanel({ market, label = DOWNLOAD.download }: { market: Market; label?: string }) {
  const [folder] = useState(loadFolder);
  const [check] = useState(() => loadCheck(market.defaultCountry));
  const fileName = useMemo(() => pdfFileName(folder?.people[0]?.name ?? ""), [folder]);
  if (!folder || !canBuildFolder(check)) return <BlankPanel market={market} />;
  return <PdfDownload folder={folder} check={check} market={market} fileName={fileName} label={label} note={DOWNLOAD.onDevice} />;
}

interface PdfDownloadProps {
  folder: Folder;
  check: HouseholdCheck;
  market: Market;
  fileName: string;
  label: string;
  note: string;
}

/**
 * The PDF is built here, in this browser, before any button is pressed, so
 * the click itself does nothing but follow a link: that keeps the download
 * working in Safari, which drops a download started after an `await`.
 */
export function PdfDownload({ folder, check, market, fileName, label, note }: PdfDownloadProps) {
  const [state, setState] = useState<State>({ kind: "building" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let url = "";
    let cancelled = false;
    setState({ kind: "building" });
    buildRedFolderBlob({ folder, check, market, updatedAt: new Date() })
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setState({ kind: "ready", url, file: new File([blob], fileName, { type: "application/pdf" }) });
      })
      .catch(() => !cancelled && setState({ kind: "failed" }));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [folder, check, market, fileName, attempt]);

  if (state.kind === "failed") {
    return (
      <div className="rounded-[4px] border border-rule-strong bg-paper-raised p-5" role="alert">
        <p className="text-sm text-destructive">{DOWNLOAD.failed}</p>
        <Button variant="outline" className="mt-3" onClick={() => setAttempt((n) => n + 1)}>
          {DOWNLOAD.retry}
        </Button>
      </div>
    );
  }

  const ready = state.kind === "ready" ? state : null;
  const canShare =
    !!ready && typeof navigator !== "undefined" && typeof navigator.share === "function" && !!navigator.canShare?.({ files: [ready.file] });

  return (
    <div className="space-y-3">
      {ready ? (
        <a
          href={ready.url}
          download={fileName}
          className="flex w-full h-14 items-center justify-center gap-2 rounded-[4px] bg-dossier px-6 text-base font-semibold text-white transition-colors duration-150 hover:bg-dossier-ink"
        >
          <Download className="h-5 w-5" />
          {label}
        </a>
      ) : (
        <Button variant="cta" size="lg" className="w-full h-14 rounded-[4px]" disabled aria-busy="true">
          {DOWNLOAD.preparing}
        </Button>
      )}
      {ready && (
        <div className="flex flex-wrap gap-2">
          {canShare && (
            <Button variant="outline" className="h-11" onClick={() => navigator.share({ files: [ready.file], title: fileName }).catch(() => undefined)}>
              <Share2 className="mr-2 h-4 w-4" />
              {DOWNLOAD.share}
            </Button>
          )}
          <a href={ready.url} target="_blank" rel="noopener" className="inline-flex items-center gap-2 rounded-[4px] border border-ink px-4 h-11 text-sm text-ink">
            <ExternalLink className="h-4 w-4" />
            {DOWNLOAD.open}
          </a>
        </div>
      )}
      <p className="text-xs text-ink-muted">{DOWNLOAD.printTip}</p>
      <p className="text-xs text-ink-muted">{note}</p>
    </div>
  );
}
