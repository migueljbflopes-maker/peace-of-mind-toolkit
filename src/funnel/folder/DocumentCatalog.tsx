import { useEffect, useId, useRef, useState } from "react";
import { Camera, Plus, RotateCw, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_CATALOG, MAX_PHOTOS, catalogOf, emptyCatalogEntry, withPhoto, type CatalogEntry, type Folder, type Rotation } from "../folder";
import type { HouseholdCheck } from "../householdCheck";
import { CATALOG } from "../copy/catalog";
import { clearPhotos, deletePhoto, getThumb, photosAvailable, putPhoto } from "../photoStore";
import { photoQueue, type CompressFailure } from "../photos/compress";
import { Field } from "./Field";

/**
 * 05 Documents, optional (owner decision of 2026-12-17): a catalog of the
 * household's documents and, for up to MAX_PHOTOS of them, a photo that the
 * PDF prints in its appendix. The text is part of the folder; the photo is
 * resized here (photos/compress.ts) and kept in IndexedDB (photoStore.ts).
 * Nothing on this screen uses the network.
 */

/** One queue for the whole page, so two photos are never resized at once. */
const queue = photoQueue();

const newId = () =>
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `doc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const FAILURE: Record<CompressFailure | "storage", string> = {
  unsupported: CATALOG.unsupported,
  "too-large": CATALOG.tooLarge,
  failed: CATALOG.failed,
  storage: CATALOG.storageFull,
};

/**
 * Object URLs of the stored thumbnails, by entry id, read one at a time.
 * `version` changes whenever a photo is stored, so a replaced photo shows.
 * Every URL is revoked when its photo goes or the screen closes.
 */
function useThumbs(entries: CatalogEntry[], version: number): Record<string, string> {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const live = useRef<{ version: number; urls: Record<string, string> }>({ version, urls: {} });
  const ids = entries.filter((e) => e.photo).map((e) => e.id);
  const key = `${version}|${ids.join(",")}`;
  useEffect(() => {
    let cancelled = false;
    const wanted = new Set(ids);
    const kept: Record<string, string> = {};
    const fresh = live.current.version === version;
    for (const [id, url] of Object.entries(live.current.urls)) {
      if (fresh && wanted.has(id)) kept[id] = url;
      else URL.revokeObjectURL(url);
    }
    live.current = { version, urls: kept };
    setUrls(kept);
    void (async () => {
      for (const id of wanted) {
        if (cancelled || live.current.urls[id]) continue;
        const thumb = await getThumb(id);
        if (cancelled || !thumb) continue;
        const url = URL.createObjectURL(new Blob([thumb.bytes], { type: thumb.type }));
        live.current = { version, urls: { ...live.current.urls, [id]: url } };
        setUrls(live.current.urls);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(
    () => () => {
      Object.values(live.current.urls).forEach((url) => URL.revokeObjectURL(url));
      live.current = { version: -1, urls: {} };
    },
    [],
  );
  return urls;
}

interface Props {
  folder: Folder;
  onChange: (folder: Folder) => void;
  check: HouseholdCheck;
}

export function DocumentCatalog({ folder, onChange, check }: Props) {
  // Photos finish after the folder may have changed: always write to the latest one.
  const latest = useRef({ folder, onChange });
  latest.current = { folder, onChange };
  const entries = catalogOf(folder);
  const photos = withPhoto(folder).length;
  const [canKeepPhotos, setCanKeepPhotos] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmAll, setConfirmAll] = useState(false);
  const [stored, setStored] = useState(0);
  const thumbs = useThumbs(entries, stored);
  const titleId = useId();

  useEffect(() => {
    let live = true;
    void photosAvailable().then((ok) => live && setCanKeepPhotos(ok));
    return () => {
      live = false;
    };
  }, []);

  const setCatalog = (update: (catalog: CatalogEntry[]) => CatalogEntry[]) => {
    const { folder: f, onChange: change } = latest.current;
    change({ ...f, documents: { ...f.documents, catalog: update(catalogOf(f)) } });
  };
  const patch = (id: string, p: Partial<CatalogEntry>) => setCatalog((c) => c.map((e) => (e.id === id ? { ...e, ...p } : e)));
  const setError = (id: string, message: string | null) =>
    setErrors((all) => {
      const next = { ...all };
      if (message) next[id] = message;
      else delete next[id];
      return next;
    });

  const attach = async (id: string, file: File | undefined) => {
    if (!file) return;
    setError(id, null);
    setBusy(id);
    try {
      const result = await queue.add(file);
      if ("reason" in result) return setError(id, FAILURE[result.reason]);
      // The entry may have been removed, or the limit reached, while the photo was resized.
      const now = catalogOf(latest.current.folder);
      const entry = now.find((e) => e.id === id);
      if (!entry || (!entry.photo && now.filter((e) => e.photo).length >= MAX_PHOTOS)) return;
      if (!(await putPhoto(id, result.photo, result.thumb))) return setError(id, FAILURE.storage);
      patch(id, { photo: { w: result.photo.w, h: result.photo.h, rotation: 0 } });
      setStored((v) => v + 1);
    } finally {
      setBusy(null);
    }
  };

  const removePhoto = (id: string) => {
    void deletePhoto(id).catch(() => undefined);
    patch(id, { photo: null });
  };

  const removeEntry = (entry: CatalogEntry) => {
    if (entry.photo) void deletePhoto(entry.id).catch(() => undefined);
    setError(entry.id, null);
    setCatalog((c) => c.filter((e) => e.id !== entry.id));
  };

  const removeAll = () => {
    void clearPhotos().catch(() => undefined);
    setCatalog((c) => c.map((e) => (e.photo ? { ...e, photo: null } : e)));
    setConfirmAll(false);
  };

  const hasPets = check.pets.some((p) => p !== "none");
  const suggestions = CATALOG.suggestions.filter((s) => (s === "Pet passport" ? hasPets : s === "Car papers" ? check.hasCar !== false : true));

  return (
    <section className="space-y-4 rounded-[4px] border border-rule bg-paper-raised p-4 md:p-5" aria-labelledby={titleId} data-testid="document-catalog">
      <h3 id={titleId} className="font-semibold leading-6 text-ink">
        {CATALOG.title}
      </h3>
      <div className="space-y-1">
        <p className="text-sm text-ink">{CATALOG.onDevice}</p>
        <p className="text-sm text-ink-muted">{CATALOG.later}</p>
      </div>

      {canKeepPhotos === false && <p className="text-sm text-ink-muted">{CATALOG.noPhotos}</p>}

      {entries.map((entry, i) => (
        <CatalogItem
          key={entry.id}
          n={i + 1}
          entry={entry}
          suggestions={suggestions}
          thumb={thumbs[entry.id]}
          photosOn={canKeepPhotos === true}
          canAttach={!busy && (!!entry.photo || photos < MAX_PHOTOS)}
          resizing={busy === entry.id}
          error={errors[entry.id]}
          onPatch={(p) => patch(entry.id, p)}
          onAttach={(file) => void attach(entry.id, file)}
          onRotate={() => patch(entry.id, { photo: entry.photo && { ...entry.photo, rotation: (((entry.photo.rotation + 90) % 360) as Rotation) } })}
          onRemovePhoto={() => removePhoto(entry.id)}
          onRemove={() => removeEntry(entry)}
        />
      ))}

      {entries.length < MAX_CATALOG && (
        <Button type="button" variant="outline" className="h-11" onClick={() => setCatalog((c) => [...c, emptyCatalogEntry(newId())])}>
          <Plus className="mr-1 h-4 w-4" />
          {CATALOG.add}
        </Button>
      )}

      {canKeepPhotos && entries.length > 0 && (
        <div className="space-y-2 border-t border-rule pt-3">
          <p className="font-mono text-[12px] font-medium tabular-nums text-ink-muted" data-testid="photo-count" aria-live="polite">
            {photos >= MAX_PHOTOS ? CATALOG.full(MAX_PHOTOS) : CATALOG.count(photos, MAX_PHOTOS)}
          </p>
          {photos > 0 &&
            (confirmAll ? (
              <div className="space-y-2" role="group" aria-label={CATALOG.removeAll}>
                <p className="text-sm text-ink">{CATALOG.removeAllConfirm(photos)}</p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" className="h-11" onClick={removeAll}>
                    {CATALOG.removeAllYes}
                  </Button>
                  <Button type="button" variant="ghost" className="h-11" onClick={() => setConfirmAll(false)}>
                    {CATALOG.cancel}
                  </Button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmAll(true)}
                className="min-h-11 text-left text-sm text-ink-muted underline underline-offset-4 hover:text-ink"
              >
                {CATALOG.removeAll}
              </button>
            ))}
        </div>
      )}
    </section>
  );
}

interface ItemProps {
  n: number;
  entry: CatalogEntry;
  suggestions: string[];
  thumb?: string;
  photosOn: boolean;
  canAttach: boolean;
  resizing: boolean;
  error?: string;
  onPatch: (p: Partial<CatalogEntry>) => void;
  onAttach: (file: File | undefined) => void;
  onRotate: () => void;
  onRemovePhoto: () => void;
  onRemove: () => void;
}

function CatalogItem({ n, entry, suggestions, thumb, photosOn, canAttach, resizing, error, onPatch, onAttach, onRotate, onRemovePhoto, onRemove }: ItemProps) {
  const fileId = useId();
  const expiryId = useId();
  const input = useRef<HTMLInputElement>(null);
  const rotation = entry.photo?.rotation ?? 0;
  const badMonth = entry.expiry !== "" && !/^\d{4}-(0[1-9]|1[0-2])$/.test(entry.expiry);
  return (
    <div className="space-y-3 rounded-[2px] border border-rule p-3" data-testid="catalog-item">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-ink-muted">{CATALOG.item(n)}</span>
        <button
          type="button"
          onClick={onRemove}
          className="inline-flex min-h-11 items-center gap-1 text-sm text-ink-muted hover:text-ink"
          aria-label={`${CATALOG.removeItem} ${n}`}
        >
          <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden />
        </button>
      </div>

      <Field label={CATALOG.docTitle} value={entry.title} onChange={(title) => onPatch({ title })} />
      {!entry.title && (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onPatch({ title: s })}
              className="min-h-11 rounded-[4px] border border-rule-strong bg-paper px-3 text-sm text-ink hover:border-ink"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <Field label={CATALOG.kept} value={entry.kept} onChange={(kept) => onPatch({ kept })} placeholder={CATALOG.keptPlaceholder} />

      <div className="space-y-1.5">
        <label htmlFor={expiryId} className="text-sm font-medium text-ink">
          {CATALOG.expiry}
        </label>
        <input
          id={expiryId}
          type="month"
          value={entry.expiry}
          placeholder="YYYY-MM"
          maxLength={7}
          onChange={(e) => onPatch({ expiry: e.target.value.slice(0, 7) })}
          className="flex h-12 w-full max-w-[14rem] rounded-[4px] border border-rule-strong bg-paper-raised px-3 text-base tabular-nums text-ink focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink"
        />
        <p className={badMonth ? "text-xs text-destructive" : "text-xs text-ink-muted"}>{CATALOG.expiryHint}</p>
      </div>

      {photosOn && (
        <div className="space-y-2">
          {entry.photo && (
            <div className="flex items-center gap-3">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-[2px] border border-rule bg-paper">
                {thumb && (
                  <img
                    src={thumb}
                    alt={CATALOG.thumbAlt(entry.title)}
                    className="max-h-full max-w-full object-contain"
                    style={{ transform: `rotate(${rotation}deg)` }}
                    data-testid="catalog-thumb"
                    data-rotation={rotation}
                  />
                )}
              </div>
              <div className="flex flex-col items-start">
                <button type="button" onClick={onRotate} className="inline-flex min-h-11 items-center gap-2 text-sm text-ink hover:underline">
                  <RotateCw className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                  {CATALOG.rotate}
                </button>
                <button type="button" onClick={onRemovePhoto} className="inline-flex min-h-11 items-center gap-2 text-sm text-ink-muted hover:text-ink">
                  <X className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                  {CATALOG.removePhoto}
                </button>
              </div>
            </div>
          )}
          {resizing ? (
            <p role="status" className="text-sm text-ink-muted">
              {CATALOG.resizing}
            </p>
          ) : (
            <>
              {/* No `capture`: the phone then offers the camera, the photo library and files. */}
              <input
                ref={input}
                id={fileId}
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={!canAttach}
                onChange={(e) => {
                  onAttach(e.target.files?.[0]);
                  e.target.value = "";
                }}
                data-testid="catalog-photo-input"
              />
              <label
                htmlFor={fileId}
                tabIndex={canAttach ? 0 : -1}
                aria-disabled={!canAttach}
                onKeyDown={(e) => {
                  if (canAttach && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    input.current?.click();
                  }
                }}
                className={`inline-flex min-h-11 items-center gap-2 rounded-[4px] border border-rule-strong px-3 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink ${
                  canAttach ? "cursor-pointer hover:border-ink" : "cursor-not-allowed opacity-50"
                }`}
              >
                <Camera className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                {entry.photo ? CATALOG.replace : CATALOG.attach}
              </label>
            </>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
