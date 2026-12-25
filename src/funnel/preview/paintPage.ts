import type { DrawOp, DrawState, Recording } from "../pdf/record";
import { PLEX_FACES } from "../pdf/fonts/plex";

/**
 * Paints one recorded Red Folder page on a canvas (/preview). The drawing
 * comes from src/funnel/pdf/record.ts: the same calls, in the same order and
 * at the same positions as in the PDF, with the same embedded fonts. Screen
 * resolution only; nothing here can produce a printable file.
 */

const PT_TO_MM = 25.4 / 72;
const WEIGHT: Record<string, number> = { normal: 400, semibold: 600, bold: 700 };

let fontsReady: Promise<void> | null = null;

/** Registers the PDF's own font files (already in this chunk) with the page, once. */
export function loadPdfFonts(): Promise<void> {
  if (fontsReady) return fontsReady;
  if (typeof FontFace === "undefined" || typeof document === "undefined" || !document.fonts) return (fontsReady = Promise.resolve());
  fontsReady = Promise.all(
    PLEX_FACES.map(async (face) => {
      const bytes = Uint8Array.from(atob(face.data), (ch) => ch.charCodeAt(0));
      const font = new FontFace(face.family, bytes.buffer, { weight: String(WEIGHT[face.style] ?? 400) });
      document.fonts.add(await font.load());
    }),
  ).then(
    () => undefined,
    () => undefined, // A system font stands in; the page still shows.
  );
  return fontsReady;
}

const css = ([r, g, b]: [number, number, number]) => `rgb(${r},${g},${b})`;

function applyStroke(ctx: CanvasRenderingContext2D, s: DrawState, scale: number) {
  ctx.strokeStyle = css(s.drawColor);
  ctx.lineWidth = Math.max(s.lineWidth * scale, 0.5);
  ctx.setLineDash(s.dash.map((d) => d * scale));
}

function drawText(ctx: CanvasRenderingContext2D, op: Extract<DrawOp, { kind: "text" }>, scale: number) {
  const { state } = op;
  const px = state.size * PT_TO_MM * scale;
  ctx.font = `${WEIGHT[state.style] ?? 400} ${px}px ${state.family}, ${state.family === "FolderMono" ? "monospace" : "sans-serif"}`;
  ctx.fillStyle = css(state.textColor);
  ctx.textBaseline = "alphabetic";
  const space = op.charSpace * scale;
  const step = state.size * PT_TO_MM * op.lineHeightFactor * scale;
  ctx.save();
  ctx.translate(op.x * scale, op.y * scale);
  if (op.angle) ctx.rotate((-op.angle * Math.PI) / 180);
  op.lines.forEach((line, i) => {
    const y = i * step;
    if (!space) {
      ctx.textAlign = op.align ?? "left";
      ctx.fillText(line, 0, y);
      return;
    }
    // Letter spacing, glyph by glyph (canvas letterSpacing is not in every browser yet).
    ctx.textAlign = "left";
    const chars = [...line];
    const width = chars.reduce((w, ch) => w + ctx.measureText(ch).width, 0) + space * (chars.length - 1);
    let x = op.align === "right" ? -width : op.align === "center" ? -width / 2 : 0;
    for (const ch of chars) {
      ctx.fillText(ch, x, y);
      x += ctx.measureText(ch).width + space;
    }
  });
  ctx.restore();
}

/** Width in pixels the preview keeps of a document photo: enough to see a photo is there, never to read it. */
export const BLUR_PX = 16;

/**
 * A document photo for /preview (appendix, 2026-12-17): the thumbnail shrunk
 * to BLUR_PX wide on a small canvas. Painted stretched to its box with
 * smoothing, it reads as a heavy blur in every browser (no `ctx.filter`,
 * which Safari lacks), and no more than BLUR_PX of detail exists to recover.
 */
export function blurredCopy(source: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const small = document.createElement("canvas");
  small.width = BLUR_PX;
  small.height = Math.max(1, Math.round((BLUR_PX * height) / Math.max(1, width)));
  const ctx = small.getContext("2d");
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, small.width, small.height);
  }
  return small;
}

function drawPhoto(ctx: CanvasRenderingContext2D, op: Extract<DrawOp, { kind: "image" }>, scale: number, source: CanvasImageSource | undefined) {
  if (!source) return; // The grey box drawn before it stays.
  const turned = op.rotation === 90 || op.rotation === 270;
  const w = op.w * scale;
  const h = op.h * scale;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.translate(op.x * scale + w / 2, op.y * scale + h / 2);
  ctx.rotate((op.rotation * Math.PI) / 180);
  ctx.drawImage(source, turned ? -h / 2 : -w / 2, turned ? -w / 2 : -h / 2, turned ? h : w, turned ? w : h);
  ctx.restore();
}

/** Share of every /preview page, from the top, that stays sharp (owner decision 2026-12-17). */
export const SHARP_TOP = 0.45;
/** Width in pixels the lower 55 % of a page keeps on /preview: the layout shows, no word can be read. */
export const BAND_PX = 28;
/** The fade into the blur, just above SHARP_TOP, as a share of the page height. */
const FADE = 0.015;
/**
 * Ink in the shrunk band is deepened this many times, so the blur reads as
 * blocks of content and not as blank paper. Shrinking took the detail; this
 * cannot bring it back.
 */
const INK_GAIN = 4;

/** Deepens the ink of a small canvas in place: each channel's distance from white × INK_GAIN. */
function deepen(small: HTMLCanvasElement) {
  const ctx = small.getContext("2d");
  if (!ctx) return;
  const img = ctx.getImageData(0, 0, small.width, small.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    for (let k = 0; k < 3; k++) d[i + k] = Math.max(0, 255 - (255 - d[i + k]) * INK_GAIN);
  }
  ctx.putImageData(img, 0, 0);
}

/** Rows (device pixels) of a `height`-pixel canvas: the fade starts at `fadeTop`; from `top` down all is blurred. */
export function blurRows(height: number): { fadeTop: number; top: number } {
  const top = Math.round(height * SHARP_TOP);
  return { fadeTop: Math.max(0, top - Math.round(height * FADE)), top };
}

function resized(source: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, w: number, h: number): HTMLCanvasElement {
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(w));
  out.height = Math.max(1, Math.round(h));
  const ctx = out.getContext("2d");
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, out.width, out.height);
  }
  return out;
}

/**
 * Burns the blur into the canvas's own pixels, from SHARP_TOP to the bottom:
 * the band is shrunk to BAND_PX wide (in halves, so every browser averages
 * the same way) and painted back stretched with smoothing. No CSS and no
 * `ctx.filter` (Safari lacks it): saving the canvas as a PNG gives the same
 * unreadable band, since no more than BAND_PX of detail is left in it.
 */
function blurLowerPart(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) {
  const W = canvas.width;
  const H = canvas.height;
  const { fadeTop, top } = blurRows(H);
  const bandH = H - fadeTop;
  if (W < 2 || bandH < 2) return;
  const targetW = Math.min(BAND_PX, W);
  const targetH = Math.max(1, Math.round((targetW * bandH) / W));
  let small = resized(canvas, 0, fadeTop, W, bandH, W, bandH);
  while (small.width / 2 >= targetW * 2) small = resized(small, 0, 0, small.width, small.height, small.width / 2, small.height / 2);
  small = resized(small, 0, 0, small.width, small.height, targetW, targetH);
  deepen(small);
  // Back up in two steps: smoother than one stretch, with no more detail.
  const mid = resized(small, 0, 0, targetW, targetH, Math.min(W, targetW * 4), Math.min(bandH, targetH * 4));
  const blurred = resized(mid, 0, 0, mid.width, mid.height, W, bandH);
  const bctx = blurred.getContext("2d");
  if (!bctx) return;
  // A short fade above the line; from `top` down, only blurred pixels remain.
  // One fill for the whole band: destination-in clears whatever lies outside what it draws.
  const fade = bctx.createLinearGradient(0, 0, 0, bandH);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop((top - fadeTop) / bandH, "rgba(0,0,0,1)");
  fade.addColorStop(1, "rgba(0,0,0,1)");
  bctx.globalCompositeOperation = "destination-in";
  bctx.fillStyle = fade;
  bctx.fillRect(0, 0, W, bandH);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, top, W, H - top);
  ctx.drawImage(blurred, 0, fadeTop);
  ctx.restore();
}

function paintOp(ctx: CanvasRenderingContext2D, op: DrawOp, scale: number, photos?: ReadonlyMap<string, CanvasImageSource>) {
  if (op.kind === "text") drawText(ctx, op, scale);
  else if (op.kind === "image") drawPhoto(ctx, op, scale, photos?.get(op.photoId));
  else if (op.kind === "rect") {
    if (op.fill) {
      ctx.fillStyle = css(op.state.fillColor);
      ctx.fillRect(op.x * scale, op.y * scale, op.w * scale, op.h * scale);
    }
    if (op.stroke) {
      applyStroke(ctx, op.state, scale);
      ctx.strokeRect(op.x * scale, op.y * scale, op.w * scale, op.h * scale);
    }
  } else {
    applyStroke(ctx, op.state, scale);
    ctx.beginPath();
    ctx.moveTo(op.x1 * scale, op.y1 * scale);
    ctx.lineTo(op.x2 * scale, op.y2 * scale);
    ctx.stroke();
  }
}

/**
 * Paints page `index` (0-based) of `recording` at `widthPx` CSS pixels wide:
 * the page itself, then its lower 55 % blurred into the pixels
 * (blurLowerPart), then the preview marks on top, sharp. Every page, no
 * exceptions but one: `sharp` is only for /build's supply list, whose content
 * is free on / anyway. `photos`: the blurred copies (blurredCopy) by catalog
 * entry id.
 */
export function paintPage(
  canvas: HTMLCanvasElement,
  recording: Recording,
  index: number,
  widthPx: number,
  pixelRatio = 1,
  photos?: ReadonlyMap<string, CanvasImageSource>,
  sharp = false,
) {
  const scale = (widthPx * pixelRatio) / recording.width;
  canvas.width = Math.round(recording.width * scale);
  canvas.height = Math.round(recording.height * scale);
  canvas.style.width = `${widthPx}px`;
  canvas.style.height = `${Math.round((widthPx * recording.height) / recording.width)}px`;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.lineCap = "butt";
  const ops = recording.pages[index] ?? [];
  const marksFrom = recording.overlayFrom[index] ?? ops.length;
  ops.slice(0, marksFrom).forEach((op) => paintOp(ctx, op, scale, photos));
  ctx.setLineDash([]);
  if (!sharp) blurLowerPart(ctx, canvas);
  ops.slice(marksFrom).forEach((op) => paintOp(ctx, op, scale, photos));
  ctx.setLineDash([]);
}
