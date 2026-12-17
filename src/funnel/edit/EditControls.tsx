import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FileDown, FileUp, PenLine } from "lucide-react";
import { loadFolder, saveFolder } from "../folderStorage";
import { loadCheck, saveCheck } from "../storage";
import type { Folder } from "../folder";
import type { HouseholdCheck } from "../householdCheck";
import { backupFileName, makeBackup, parseBackup } from "./backup";
import { formatEditDate } from "./editAccess";
import { FOLDER_PATH, PREVIEW_PATH } from "../paths";
import { EDIT } from "../copy/en";
import { CATALOG } from "../copy/catalog";

/** /success: the way back into the builder, while the 30 days last. */
export function EditDetailsLink({ editableUntil }: { editableUntil: string }) {
  return (
    <Link
      to={`${FOLDER_PATH}?edit=1`}
      className="flex w-full items-center gap-3 rounded-[4px] border border-ink bg-paper-raised px-5 py-3 text-ink hover:bg-paper-sunk"
    >
      <PenLine className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden />
      <span className="flex flex-col">
        <span className="font-semibold">{EDIT.editCta}</span>
        <span className="text-sm text-ink-muted">{EDIT.editNote(formatEditDate(editableUntil))}</span>
      </span>
    </Link>
  );
}

/** /folder and /preview: the paid folder is active; edits download free. */
export function PaidBanner({ editableUntil, withButton = false }: { editableUntil: string; withButton?: boolean }) {
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-ink bg-paper-sunk p-3 text-sm text-ink">
      <p>{EDIT.banner(formatEditDate(editableUntil))}</p>
      {withButton && (
        <Link to={PREVIEW_PATH} className="inline-flex h-11 items-center rounded-[4px] bg-dossier px-4 text-sm font-semibold text-white hover:bg-dossier-ink">
          {EDIT.regenerate}
        </Link>
      )}
    </div>
  );
}

/** A .json file of the answers, made here and saved by the visitor. No network. */
export function BackupLink() {
  const [url, setUrl] = useState("");
  const [now] = useState(() => new Date());
  useEffect(() => {
    const folder = loadFolder();
    if (!folder) return;
    const href = URL.createObjectURL(new Blob([makeBackup(folder, loadCheck(), now)], { type: "application/json" }));
    setUrl(href);
    return () => URL.revokeObjectURL(href);
  }, [now]);
  if (!url) return null;
  return (
    <div>
      <a href={url} download={backupFileName(now)} className="inline-flex min-h-11 items-center gap-2 text-sm text-ink underline underline-offset-4">
        <FileDown className="h-4 w-4" strokeWidth={1.75} aria-hidden />
        {EDIT.backup}
      </a>
      <p className="text-xs text-ink-muted">{EDIT.backupNote}</p>
      <p className="text-xs text-ink-muted">{CATALOG.backupNote}</p>
    </div>
  );
}

/** A file's text, read on this device. */
function readText(file: Blob): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => resolve("");
    reader.readAsText(file);
  });
}

/** /folder: opens a backup file on this device and puts it in place of the stored answers. */
export function RestoreBackup({ onRestore }: { onRestore: (folder: Folder, check: HouseholdCheck) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<"ok" | "bad" | null>(null);
  const read = async (file: File | undefined) => {
    if (!file) return;
    const backup = parseBackup(await readText(file));
    if (!backup) return setResult("bad");
    saveCheck(backup.check);
    saveFolder(backup.folder);
    onRestore(backup.folder, backup.check);
    setResult("ok");
    if (input.current) input.current.value = "";
  };
  return (
    <div className="mb-4">
      {/* A label, not a button: the file input stays out of the way of the builder's own buttons and fields. */}
      <label
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            input.current?.click();
          }
        }}
        className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm text-ink-muted underline underline-offset-4 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink"
      >
        <FileUp className="h-4 w-4" strokeWidth={1.75} aria-hidden />
        {EDIT.restore}
        <input ref={input} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void read(e.target.files?.[0])} />
      </label>
      <p className="text-xs text-ink-muted">{CATALOG.backupNote}</p>
      {result && (
        <p role={result === "bad" ? "alert" : "status"} className={result === "bad" ? "text-sm text-destructive" : "text-sm text-ink"}>
          {result === "ok" ? EDIT.restored : EDIT.restoreFailed}
        </p>
      )}
    </div>
  );
}
