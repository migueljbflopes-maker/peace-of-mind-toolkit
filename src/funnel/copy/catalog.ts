/**
 * Copy of the document catalog in 05 Documents (owner decision of
 * 2026-12-17). Kept out of en.ts on purpose: en.ts is in the landing's
 * initial script, and this copy is only needed on /folder (and the backup
 * links), so the landing pages do not grow by a byte (e2e/preview-lazy.spec.ts).
 */
export const CATALOG = {
  title: "Document catalog & printable copies (optional)",
  onDevice: "100% on-device · Photos are resized in your browser and embedded directly into your PDF. Never uploaded.",
  later: "Don't have them nearby? Skip for now and add them later — you get 30 days of free edits.",
  add: "Add a document",
  item: (n: number) => `Document ${n}`,
  docTitle: "Document title",
  suggestions: ["Passport", "ID / Residence permit", "Health insurance", "Home insurance", "Pet passport", "Car papers"],
  kept: "Where the original is kept (optional)",
  keptPlaceholder: "e.g. grey box, bedroom wardrobe",
  expiry: "Expiry / renewal date (optional)",
  expiryHint: "Year and month, such as 2031-04.",
  attach: "Attach / take photo (optional)",
  replace: "Replace photo",
  resizing: "Resizing on this device…",
  rotate: "Rotate 90°",
  removePhoto: "Remove photo",
  removeItem: "Remove this document",
  thumbAlt: (title: string) => `Photo of ${title || "this document"}, kept on this device`,
  count: (n: number, max: number) => `${n} / ${max} photos attached`,
  full: (max: number) => `${max} / ${max} photos attached · remove one to add another`,
  removeAll: "Remove all photos from this device",
  removeAllConfirm: (n: number) => `Delete ${n === 1 ? "the photo" : `all ${n} photos`} from this browser? The list of documents stays.`,
  removeAllYes: "Yes, delete the photos",
  cancel: "Cancel",
  unsupported: "This browser can't read that file. Take a photo, or choose a JPG or PNG.",
  tooLarge: "That file is too large to read on this device. Take a new photo, or choose a smaller JPG or PNG.",
  failed: "The photo could not be resized on this device. Try again, or choose a JPG or PNG.",
  storageFull: "This browser would not keep the photo (storage full or turned off). The list of documents is still saved.",
  noPhotos: "This browser can't keep photos (private browsing or storage turned off). You can still list your documents.",
  /** The live panel on /folder: something the PDF prints (its appendix). */
  unlock: (copies: number, pages: number) =>
    `+ ${copies} printable document ${copies === 1 ? "copy" : "copies"} (${pages} appendix ${pages === 1 ? "page" : "pages"})`,
  unlockShort: (copies: number) => `+ ${copies} document ${copies === 1 ? "copy" : "copies"}`,
  /** Shown by the backup and restore links. */
  backupNote: "Attached photos stay in this browser on this device only. They are not in the backup file.",
};
