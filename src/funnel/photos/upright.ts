import type { CatalogEntry } from "../folder";
import { getPhoto, type StoredImage } from "../photoStore";
import { browserCodec, type Codec } from "./compress";

/**
 * The document photos for the paid PDF (appendix, 2026-12-17): read from this
 * browser's IndexedDB one at a time and turned upright when the visitor
 * rotated them. Rotation is applied here, once, so a photo is never
 * re-encoded more than once however often it was rotated. No network.
 */

/** JPEG bytes of `image` turned by `rotation` degrees clockwise. */
export async function uprightBytes(image: StoredImage, rotation: 0 | 90 | 180 | 270, codec: Pick<Codec, "decode"> = browserCodec): Promise<Uint8Array> {
  if (rotation === 0) return new Uint8Array(image.bytes);
  const decoded = await codec.decode(new Blob([image.bytes], { type: image.type }));
  const canvas = document.createElement("canvas");
  try {
    const turned = rotation === 90 || rotation === 270;
    canvas.width = turned ? decoded.height : decoded.width;
    canvas.height = turned ? decoded.width : decoded.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no 2d context");
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(decoded.source, -decoded.width / 2, -decoded.height / 2, decoded.width, decoded.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) throw new Error("no jpeg");
    return new Uint8Array(await new Response(blob).arrayBuffer());
  } finally {
    decoded.release();
    canvas.width = 0;
    canvas.height = 0;
  }
}

/** Every attached photo of `entries`, upright, by entry id. A photo that cannot be read is left out. */
export async function loadCopies(entries: CatalogEntry[]): Promise<Map<string, Uint8Array>> {
  const out = new Map<string, Uint8Array>();
  for (const entry of entries) {
    if (!entry.photo) continue;
    const stored = await getPhoto(entry.id);
    if (!stored) continue;
    try {
      out.set(entry.id, await uprightBytes(stored, entry.photo.rotation));
    } catch {
      // Left out: the appendix keeps its frame, empty, rather than failing the whole PDF.
    }
  }
  return out;
}
