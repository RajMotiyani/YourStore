"use client";

// TEST ONLY (branch test/white-background). Turns a product photo's
// background white inside the shopkeeper's own browser, so no server time
// is used. Model: IS-Net (DIS) general-use, Apache-2.0, from the rembg
// project (MIT). Runtime: onnxruntime-web 1.31.1 (MIT), copied to /public/ort.

const MODEL_PARTS = [0, 1, 2, 3, 4].map((n) => `/models/isnet/part-${n}`);
const MODEL_BYTES = 178648008;
const CACHE = "dukaanbot-white-bg-v1";
const SIZE = 1024; // the model's fixed input size
const OUT = 1500; // finished photo: square, 1500 x 1500
const FILL = 0.85; // product fills about 85% of the square

// Minimal types for the parts of onnxruntime-web we use (loaded at runtime from /public/ort).
type Tensor = { data: unknown };
type Session = { inputNames: string[]; outputNames: string[]; run(feeds: Record<string, Tensor>): Promise<Record<string, Tensor>> };
type Ort = {
  env: { wasm: { wasmPaths: string; numThreads: number } };
  Tensor: new (type: "float32", data: Float32Array, dims: number[]) => Tensor;
  InferenceSession: { create(model: Uint8Array, opts: object): Promise<Session> };
};

let ortPromise: Promise<Ort> | null = null;
let sessionPromise: Promise<Session> | null = null;

function loadOrt(): Promise<Ort> {
  if (!ortPromise) {
    const url = "/ort/ort.wasm.bundle.min.mjs";
    ortPromise = import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url).then((ort: Ort) => {
      ort.env.wasm.wasmPaths = "/ort/";
      ort.env.wasm.numThreads = 1;
      return ort;
    });
  }
  return ortPromise;
}

/** True once the model is saved on this device, so no download is needed. */
export async function modelSaved(): Promise<boolean> {
  try {
    const c = await caches.open(CACHE);
    for (const p of MODEL_PARTS) if (!(await c.match(p))) return false;
    return true;
  } catch {
    return false;
  }
}

async function fetchModel(onProgress: (done: number, total: number) => void): Promise<Uint8Array> {
  const out = new Uint8Array(MODEL_BYTES);
  let offset = 0;
  let cache: Cache | null = null;
  try { cache = await caches.open(CACHE); } catch { cache = null; }
  for (const p of MODEL_PARTS) {
    let res = cache ? await cache.match(p) : undefined;
    if (!res) {
      const net = await fetch(p);
      if (!net.ok) throw new Error("download failed");
      if (cache) {
        try { await cache.put(p, net.clone()); } catch { /* storage full: still works, just downloads again next time */ }
      }
      res = net;
    }
    const buf = new Uint8Array(await res.arrayBuffer());
    out.set(buf, offset);
    offset += buf.length;
    onProgress(offset, MODEL_BYTES);
  }
  if (offset !== MODEL_BYTES) throw new Error("download incomplete");
  return out;
}

function getSession(onProgress: (done: number, total: number) => void): Promise<Session> {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const [ort, bytes] = await Promise.all([loadOrt(), fetchModel(onProgress)]);
      return ort.InferenceSession.create(bytes, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
    })();
    sessionPromise.catch(() => { sessionPromise = null; });
  } else {
    onProgress(MODEL_BYTES, MODEL_BYTES);
  }
  return sessionPromise;
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("no canvas");
  return { c, ctx };
}

export type Stage = "download" | "working";

/** Returns a 1500 x 1500 JPEG of the product on pure white. */
export async function whiteBackground(
  file: File,
  onStage: (stage: Stage, pct: number) => void,
): Promise<{ blob: Blob; ms: number }> {
  const t0 = performance.now();
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  // Work at most 2000px on the long side to save phone memory.
  const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
  const W = Math.round(bmp.width * k);
  const H = Math.round(bmp.height * k);
  const src = canvas(W, H);
  src.ctx.drawImage(bmp, 0, 0, W, H);
  bmp.close?.();

  const session = await getSession((d, t) => onStage("download", Math.round((d / t) * 100)));
  onStage("working", 0);
  const ort = await loadOrt();

  // Input: 1024 x 1024, pixel / brightest pixel - 0.5 (same as rembg).
  const small = canvas(SIZE, SIZE);
  small.ctx.imageSmoothingQuality = "high";
  small.ctx.drawImage(src.c, 0, 0, SIZE, SIZE);
  const px = small.ctx.getImageData(0, 0, SIZE, SIZE).data;
  let max = 1;
  for (let i = 0; i < px.length; i += 4) max = Math.max(max, px[i], px[i + 1], px[i + 2]);
  const n = SIZE * SIZE;
  const input = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    input[i] = px[i * 4] / max - 0.5;
    input[n + i] = px[i * 4 + 1] / max - 0.5;
    input[2 * n + i] = px[i * 4 + 2] / max - 0.5;
  }
  const feeds: Record<string, Tensor> = {};
  feeds[session.inputNames[0]] = new ort.Tensor("float32", input, [1, 3, SIZE, SIZE]);
  const result = await session.run(feeds);
  const pred = result[session.outputNames[0]].data as Float32Array;
  onStage("working", 60);

  // Mask: stretch to 0..255 like rembg, then scale to the photo size.
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < n; i++) { const v = pred[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
  const span = hi - lo || 1;
  const m = canvas(SIZE, SIZE);
  const mImg = m.ctx.createImageData(SIZE, SIZE);
  for (let i = 0; i < n; i++) {
    const a = Math.round(((pred[i] - lo) / span) * 255);
    mImg.data[i * 4 + 3] = a;
  }
  m.ctx.putImageData(mImg, 0, 0);
  const mask = canvas(W, H);
  mask.ctx.imageSmoothingQuality = "high";
  mask.ctx.drawImage(m.c, 0, 0, W, H);
  const alpha = mask.ctx.getImageData(0, 0, W, H).data;

  // Cut out the product and find its edges (ignore faint specks).
  const photo = src.ctx.getImageData(0, 0, W, H);
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const a = alpha[i + 3];
      photo.data[i + 3] = a;
      if (a > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  if (x1 < 0) throw new Error("no product found");
  src.ctx.putImageData(photo, 0, 0);
  onStage("working", 85);

  // Place it in the middle of a white square.
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const s = Math.min((OUT * FILL) / bw, (OUT * FILL) / bh);
  const dw = Math.round(bw * s), dh = Math.round(bh * s);
  const out = canvas(OUT, OUT);
  out.ctx.fillStyle = "#ffffff";
  out.ctx.fillRect(0, 0, OUT, OUT);
  out.ctx.imageSmoothingQuality = "high";
  out.ctx.drawImage(src.c, x0, y0, bw, bh, Math.round((OUT - dw) / 2), Math.round((OUT - dh) / 2), dw, dh);
  const blob: Blob = await new Promise((res, rej) => out.c.toBlob((b) => (b ? res(b) : rej(new Error("save failed"))), "image/jpeg", 0.9));
  onStage("working", 100);
  return { blob, ms: Math.round(performance.now() - t0) };
}

export const MODEL_MB = Math.round(MODEL_BYTES / 1024 / 1024);
