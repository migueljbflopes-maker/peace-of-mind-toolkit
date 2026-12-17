import type { StoredImage } from "../photoStore";

/**
 * Resizes a document photo in this browser before it is kept (05 Documents,
 * 2026-12-17). Nothing here uses the network.
 *
 * iOS Safari is the constraint: a 24 MP photo decodes to about 98 MB, so
 * photos are handled strictly one at a time (`photoQueue`), on one small
 * canvas, and every decoded image, object URL and canvas buffer is released
 * before the next one starts. The JPEG comes out of the canvas, so it holds
 * no EXIF: no location, no camera, no date.
 */
export const MAX_EDGE = 1200;
export const THUMB_EDGE = 320;
export const QUALITY = 0.75;
/** Larger files are refused before decoding: no phone photo of a document comes close. */
export const MAX_FILE_BYTES = 30 * 1024 * 1024;

export type CompressFailure = "unsupported" | "too-large" | "failed";
export type CompressResult = { ok: true; photo: StoredImage; thumb: StoredImage } | { ok: false; reason: CompressFailure };

/** The size that fits `w × h` inside `max` on its longer side, never enlarged. */
export function fitWithin(w: number, h: number, max: number): { w: number; h: number } {
  const scale = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}

export interface Decoded {
  source: CanvasImageSource;
  width: number;
  height: number;
  /** Frees the decoded image and its object URL. */
  release(): void;
}

/** What the browser does; tests replace it. */
export interface Codec {
  decode(file: Blob): Promise<Decoded>;
  /** Draws `source` at `w × h` and returns a JPEG; frees its canvas before returning. */
  encode(source: CanvasImageSource, w: number, h: number, quality: number): Promise<Blob>;
}

let canvas: HTMLCanvasElement | null = null;

export const browserCodec: Codec = {
  async decode(file) {
    const url = URL.createObjectURL(file);
    const img = new Image();
    const release = () => {
      img.removeAttribute("src");
      URL.revokeObjectURL(url);
    };
    try {
      img.decoding = "async";
      img.src = url;
      await img.decode();
    } catch (e) {
      release();
      throw e;
    }
    // Current browsers draw a photo upright from its EXIF orientation; naturalWidth/Height are the upright size.
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, release };
  },
  async encode(source, w, h, quality) {
    canvas ??= document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    try {
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no 2d context");
      ctx.fillStyle = "#fff"; // A transparent PNG prints on white, not black.
      ctx.fillRect(0, 0, w, h);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(source, 0, 0, w, h);
      const blob = await new Promise<Blob | null>((resolve) => canvas!.toBlob(resolve, "image/jpeg", quality));
      if (!blob) throw new Error("no jpeg");
      return blob;
    } finally {
      // iOS keeps canvas memory until the size is zero.
      canvas.width = 0;
      canvas.height = 0;
    }
  },
};

const looksLikeImage = (file: Blob) => file.type === "" || file.type.startsWith("image/");

/** Blob.arrayBuffer is missing before Safari 14; FileReader is everywhere. */
function bytesOf(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === "function") return blob.arrayBuffer();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

async function stored(blob: Blob, w: number, h: number): Promise<StoredImage> {
  return { bytes: await bytesOf(blob), type: "image/jpeg", w, h };
}

/** One photo: decoded, resized to MAX_EDGE and THUMB_EDGE, re-encoded as JPEG. */
export async function compressPhoto(file: Blob, codec: Codec = browserCodec): Promise<CompressResult> {
  if (!looksLikeImage(file)) return { ok: false, reason: "unsupported" };
  if (file.size > MAX_FILE_BYTES) return { ok: false, reason: "too-large" };
  let decoded: Decoded;
  try {
    decoded = await codec.decode(file);
  } catch {
    // HEIC on a desktop browser, a PDF renamed .jpg, a broken file.
    return { ok: false, reason: "unsupported" };
  }
  try {
    if (!decoded.width || !decoded.height) return { ok: false, reason: "unsupported" };
    const big = fitWithin(decoded.width, decoded.height, MAX_EDGE);
    const photo = await codec.encode(decoded.source, big.w, big.h, QUALITY);
    const small = fitWithin(decoded.width, decoded.height, THUMB_EDGE);
    const thumb = await codec.encode(decoded.source, small.w, small.h, QUALITY);
    return { ok: true, photo: await stored(photo, big.w, big.h), thumb: await stored(thumb, small.w, small.h) };
  } catch {
    return { ok: false, reason: "failed" };
  } finally {
    decoded.release();
  }
}

/**
 * Runs photos strictly one after another, never two at once, whatever the
 * caller does: each `add` waits for every earlier one to finish.
 */
export function photoQueue(run: (file: Blob) => Promise<CompressResult> = (f) => compressPhoto(f)) {
  let tail: Promise<unknown> = Promise.resolve();
  let pending = 0;
  return {
    add(file: Blob): Promise<CompressResult> {
      pending++;
      const next = tail
        .then(() => run(file))
        .catch((): CompressResult => ({ ok: false, reason: "failed" }))
        .finally(() => pending--);
      tail = next;
      return next;
    },
    get busy() {
      return pending > 0;
    },
  };
}
