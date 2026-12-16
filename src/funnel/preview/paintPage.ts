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

/** Paints page `index` (0-based) of `recording` at `widthPx` CSS pixels wide. */
export function paintPage(canvas: HTMLCanvasElement, recording: Recording, index: number, widthPx: number, pixelRatio = 1) {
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
  for (const op of recording.pages[index] ?? []) {
    if (op.kind === "text") drawText(ctx, op, scale);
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
  ctx.setLineDash([]);
}
