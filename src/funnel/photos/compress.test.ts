import { describe, expect, it } from "vitest";
import { MAX_EDGE, MAX_FILE_BYTES, QUALITY, THUMB_EDGE, compressPhoto, fitWithin, photoQueue, type Codec, type CompressResult } from "./compress";

/** A codec that records what it is asked, in place of the browser's canvas. */
function fakeCodec(width: number, height: number, opts: { decodeFails?: boolean; encodeFails?: boolean } = {}) {
  const log: string[] = [];
  const codec: Codec = {
    async decode() {
      if (opts.decodeFails) throw new Error("cannot decode");
      log.push(`decode ${width}x${height}`);
      return { source: {} as CanvasImageSource, width, height, release: () => log.push("release") };
    },
    async encode(_s, w, h, q) {
      if (opts.encodeFails) throw new Error("no jpeg");
      log.push(`encode ${w}x${h} q${q}`);
      return new Blob([new Uint8Array(w)], { type: "image/jpeg" });
    },
  };
  return { codec, log };
}

const jpeg = (size = 10) => new Blob([new Uint8Array(size)], { type: "image/jpeg" });

describe("photo compression: resized on the device, one photo at a time", () => {
  it("fits the longer side, never enlarges", () => {
    expect(fitWithin(4032, 3024, 1200)).toEqual({ w: 1200, h: 900 });
    expect(fitWithin(3024, 4032, 1200)).toEqual({ w: 900, h: 1200 });
    expect(fitWithin(5712, 4284, 320)).toEqual({ w: 320, h: 240 });
    expect(fitWithin(800, 600, 1200)).toEqual({ w: 800, h: 600 });
  });

  it("makes a 1200 px JPEG and a 320 px thumbnail at quality 0.75, then frees the decoded image", async () => {
    const { codec, log } = fakeCodec(4032, 3024);
    const result = await compressPhoto(jpeg(), codec);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect([result.photo.w, result.photo.h]).toEqual([MAX_EDGE, 900]);
    expect([result.thumb.w, result.thumb.h]).toEqual([THUMB_EDGE, 240]);
    expect(result.photo.type).toBe("image/jpeg");
    expect(result.photo.bytes.byteLength).toBe(MAX_EDGE);
    expect(log).toEqual(["decode 4032x3024", `encode 1200x900 q${QUALITY}`, `encode 320x240 q${QUALITY}`, "release"]);
  });

  it("says 'unsupported' for files the browser cannot read, and for non-images", async () => {
    expect(await compressPhoto(jpeg(), fakeCodec(1, 1, { decodeFails: true }).codec)).toEqual({ ok: false, reason: "unsupported" });
    expect(await compressPhoto(new Blob(["%PDF"], { type: "application/pdf" }), fakeCodec(10, 10).codec)).toEqual({ ok: false, reason: "unsupported" });
    expect(await compressPhoto(jpeg(), fakeCodec(0, 0).codec)).toEqual({ ok: false, reason: "unsupported" });
  });

  it("refuses very large files before decoding them", async () => {
    const { codec, log } = fakeCodec(10, 10);
    const big = { type: "image/jpeg", size: MAX_FILE_BYTES + 1 } as Blob;
    expect(await compressPhoto(big, codec)).toEqual({ ok: false, reason: "too-large" });
    expect(log).toEqual([]);
  });

  it("frees the decoded image when encoding fails", async () => {
    const { codec, log } = fakeCodec(100, 100, { encodeFails: true });
    expect(await compressPhoto(jpeg(), codec)).toEqual({ ok: false, reason: "failed" });
    expect(log).toEqual(["decode 100x100", "release"]);
  });

  it("the queue never runs two photos at once, and keeps their order", async () => {
    let running = 0;
    let most = 0;
    const order: number[] = [];
    const queue = photoQueue(async (file) => {
      running++;
      most = Math.max(most, running);
      await new Promise((r) => setTimeout(r, 5));
      order.push(file.size);
      running--;
      return { ok: false, reason: "failed" } as CompressResult;
    });
    const all = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => queue.add(jpeg(n)));
    expect(queue.busy).toBe(true);
    await Promise.all(all);
    expect(most).toBe(1);
    expect(order).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(queue.busy).toBe(false);
  });

  it("one failing photo does not stop the ones after it", async () => {
    const queue = photoQueue(async (file) => {
      if (file.size === 1) throw new Error("boom");
      return { ok: false, reason: "unsupported" };
    });
    expect(await queue.add(jpeg(1))).toEqual({ ok: false, reason: "failed" });
    expect(await queue.add(jpeg(2))).toEqual({ ok: false, reason: "unsupported" });
  });
});
