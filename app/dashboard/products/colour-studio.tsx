"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { feather, fabricStats, mainColourOnly, guessHex, hexToRgb, recolor, rgbToLab, toCanvas, type FabricKind } from "@/lib/client/recolor";
import { classifyFabric } from "./fabric-action";

// "Make colour photos": one full photo of the suit + a close-up (or a colour) for each other colour
// -> the same full photo in every colour. Runs in the owner's browser with a free on-device AI
// (MediaPipe) that finds the clothes. Nothing is uploaded until the owner presses "Save changes".

const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm";
const AUTO_MODEL = "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite";
const TAP_MODEL = "https://storage.googleapis.com/mediapipe-models/interactive_segmenter/magic_touch/float32/latest/magic_touch.tflite";
const CLOTHES = 4; // class index in the multiclass model: 0 bg, 1 hair, 2 body skin, 3 face skin, 4 clothes, 5 others

let fileset: Promise<any> | null = null;
let autoSeg: Promise<any> | null = null;
let tapSeg: Promise<any> | null = null;
async function vision() {
  const mp = await import("@mediapipe/tasks-vision");
  fileset ??= mp.FilesetResolver.forVisionTasks(WASM);
  return { mp, fs: await fileset };
}
async function getAuto() {
  const { mp, fs } = await vision();
  autoSeg ??= mp.ImageSegmenter.createFromOptions(fs, { baseOptions: { modelAssetPath: AUTO_MODEL }, runningMode: "IMAGE", outputConfidenceMasks: true, outputCategoryMask: false });
  return autoSeg;
}
async function getTap() {
  const { mp, fs } = await vision();
  tapSeg ??= mp.InteractiveSegmenterLegacy.createFromOptions(fs, { baseOptions: { modelAssetPath: TAP_MODEL }, outputConfidenceMasks: true, outputCategoryMask: false });
  return tapSeg;
}

/** Model output (any size) -> 0..1 mask at the photo's size, softened at the edges. */
function toMask(m: any, w: number, h: number) {
  const src: Float32Array = m.getAsFloat32Array();
  const mw: number = m.width, mh: number = m.height;
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = src[Math.min(mh - 1, Math.floor((y * mh) / h)) * mw + Math.min(mw - 1, Math.floor((x * mw) / w))];
      out[y * w + x] = Math.max(0, Math.min(1, (v - 0.35) / 0.3));
    }
  return feather(out, w, h, 2);
}

type Colour = {
  name: string;
  rows: number[];
  hex: string;
  swatch?: File;
  swatchPreview?: string;
  kind?: FabricKind;
  byAi?: boolean;
  checking?: boolean;
  force?: boolean;
  result?: string;
};

const KIND_TEXT: Record<FabricKind, string> = {
  plain: "Plain colour ✓",
  textured: "Textured, single colour ✓",
  printed: "Has a print or pattern",
  embroidered: "Has embroidery or work",
};

export function ColourStudio({ mainImage, options }: { mainImage: string; options: { n: number; name: string; hasPhoto: boolean }[] }) {
  // "Pink / M", "Pink / L" -> one colour "Pink" for both rows.
  const initial = useMemo(() => {
    const map = new Map<string, number[]>();
    for (const o of options) {
      const c = o.name.split("/")[0].trim();
      map.set(c, [...(map.get(c) ?? []), o.n]);
    }
    return [...map.entries()].map(([name, rows]) => ({ name, rows, hex: guessHex(name) }) as Colour);
  }, [options]);
  const [colours, setColours] = useState<Colour[]>(initial);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [mask, setMask] = useState<Float32Array | null>(null);
  const base = useRef<HTMLCanvasElement | null>(null);
  const view = useRef<HTMLCanvasElement>(null);

  // Show the photo as soon as the tool opens.
  useEffect(() => {
    photo().then((c) => draw(c, null)).catch(() => setStatus("Couldn't load your photo. Save the product once, then try again."));
  }, []);

  const patch = (i: number, p: Partial<Colour>) => setColours((cs) => cs.map((c, k) => (k === i ? { ...c, ...p } : c)));

  async function photo() {
    base.current ??= await toCanvas(mainImage, 1024);
    return base.current;
  }

  /** Show the photo with the selected clothing tinted, so the owner can check it. */
  function draw(c: HTMLCanvasElement, m: Float32Array | null) {
    const v = view.current;
    if (!v) return;
    v.width = c.width; v.height = c.height;
    const ctx = v.getContext("2d")!;
    ctx.drawImage(c, 0, 0);
    if (!m) return;
    const img = ctx.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < m.length; i++) {
      const a = m[i] * 0.45;
      img.data[i * 4] = img.data[i * 4] * (1 - a) + 30 * a;
      img.data[i * 4 + 1] = img.data[i * 4 + 1] * (1 - a) + 200 * a;
      img.data[i * 4 + 2] = img.data[i * 4 + 2] * (1 - a) + 255 * a;
    }
    ctx.putImageData(img, 0, 0);
  }

  async function findAuto() {
    setBusy(true);
    setStatus("Finding the clothes in your photo… (first time takes a few seconds)");
    try {
      const c = await photo();
      const seg = await getAuto();
      const r = seg.segment(c);
      // All clothes on the person, then only the main garment colour (not the shirt or tie).
      const m = mainColourOnly(c, toMask(r.confidenceMasks[CLOTHES], c.width, c.height));
      r.close?.();
      const cover = m.reduce((s, v) => s + (v > 0.5 ? 1 : 0), 0) / m.length;
      if (cover < 0.03) {
        setMask(null);
        draw(c, null);
        setStatus("Couldn't find clothes on a person here. Tap on the garment in the photo to select it.");
      } else {
        setMask(m);
        draw(c, m);
        setStatus("The blue area will get the new colours. Not right? Tap on the garment to select it instead.");
      }
    } catch (e) {
      setStatus(`Couldn't load the photo tool: ${(e as Error).message}. Check your internet and try again.`);
    } finally {
      setBusy(false);
    }
  }

  async function tapAt(e: React.MouseEvent<HTMLCanvasElement>) {
    if (busy) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    setBusy(true);
    setStatus("Selecting the garment…");
    try {
      const c = await photo();
      const seg = await getTap();
      const res = seg.segment(c, { keypoint: { x, y } });
      let m: Float32Array = toMask(res.confidenceMasks[0], c.width, c.height);
      res.close?.();
      // Leave out hair and skin (a brown suit and brown hair look alike). On a flat photo with no person this changes nothing.
      const body = (await getAuto()).segment(c);
      const skin = [1, 2, 3].map((k) => toMask(body.confidenceMasks[k], c.width, c.height));
      body.close?.();
      m = m.map((v, i) => v * (1 - Math.max(skin[0][i], skin[1][i], skin[2][i])));
      m = mainColourOnly(c, m, { x, y });
      setMask(m);
      draw(c, m);
      setStatus("The blue area will get the new colours. Tap again somewhere else if it's not right.");
    } catch (err) {
      setStatus(`Couldn't select it: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  async function onSwatch(i: number, file: File | undefined) {
    if (!file) return;
    const c = await toCanvas(file, 512);
    const s = fabricStats(c);
    patch(i, { swatch: file, swatchPreview: URL.createObjectURL(file), hex: s.hex, kind: s.kind, byAi: false, checking: true, result: undefined });
    // Free AI check (Gemini). The browser's own guess stays if the AI is busy.
    try {
      const small = await toCanvas(file, 384);
      const verdict = await classifyFabric(small.toDataURL("image/jpeg", 0.8));
      if (verdict) patch(i, { kind: verdict.kind, byAi: true });
    } finally {
      patch(i, { checking: false });
    }
  }

  async function make() {
    if (!mask) return setStatus("First find or tap the clothes in the photo.");
    setBusy(true);
    setStatus("Making colour photos…");
    const c = await photo();
    for (let i = 0; i < colours.length; i++) {
      const col = colours[i];
      const tricky = col.kind === "printed" || col.kind === "embroidered";
      if (tricky && !col.force) continue;
      const out = recolor(c, mask, rgbToLab(...hexToRgb(col.hex)));
      const blob: Blob = await new Promise((ok) => out.toBlob((b) => ok(b!), "image/jpeg", 0.88));
      const file = new File([blob], `${col.name.replace(/\W+/g, "-")}-preview.jpg`, { type: "image/jpeg" });
      // Put the new photo (and the fabric close-up) into this colour's rows of the form.
      for (const n of col.rows) {
        setFile(`opt_photo_${n}`, file);
        const flag = document.querySelector<HTMLInputElement>(`input[name="opt_preview_${n}"]`);
        if (flag) flag.value = "1";
        if (col.swatch) setFile(`opt_swatch_${n}`, col.swatch);
      }
      patch(i, { result: URL.createObjectURL(blob) });
    }
    setBusy(false);
    setStatus("Done! Check the photos below, then press \"Save changes\" at the bottom to keep them.");
  }

  return (
    <details className="card cs">
      <summary>🎨 Make colour photos from this photo</summary>
      <p className="muted">
        One full photo is enough. For each other colour, take a close-up of the fabric (folded is fine) or pick the colour. We make the same photo in every colour.
        Shown to customers as a <b>colour preview</b> next to your fabric photo.
      </p>

      <div className="cs-step"><b>1.</b> Show where the clothing is</div>
      <div className="row" style={{ gap: 8, marginBottom: 8 }}>
        <button type="button" onClick={findAuto} disabled={busy}>✨ Find the clothes</button>
        <span className="muted">or tap on the garment in the photo</span>
      </div>
      <canvas ref={view} className="cs-view" onClick={tapAt} />

      <div className="cs-step"><b>2.</b> Your colours</div>
      <div className="cs-list">
        {colours.map((c, i) => {
          const tricky = c.kind === "printed" || c.kind === "embroidered";
          return (
            <div key={c.name} className="cs-row">
              <div className="cs-sw" style={{ background: c.swatchPreview ? `center/cover url(${c.swatchPreview})` : c.hex }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <b>{c.name}</b>
                <div className="row" style={{ gap: 6, marginTop: 4 }}>
                  <label className="btn secondary cs-small">
                    📷 Fabric photo
                    <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => onSwatch(i, e.target.files?.[0])} />
                  </label>
                  <input type="color" value={c.hex} onChange={(e) => patch(i, { hex: e.target.value, result: undefined })} className="cs-pick" aria-label={`${c.name} colour`} />
                </div>
                {c.checking && <div className="muted cs-note">Checking the fabric…</div>}
                {c.kind && !c.checking && (
                  <div className={`cs-note ${tricky ? "warn" : "ok"}`}>
                    {KIND_TEXT[c.kind]}{c.byAi ? " (AI checked)" : ""}
                    {tricky && (
                      <>
                        {" "}A real photo will look better.{" "}
                        <label><input type="checkbox" checked={!!c.force} onChange={(e) => patch(i, { force: e.target.checked })} style={{ width: "auto" }} /> make it anyway</label>
                      </>
                    )}
                  </div>
                )}
              </div>
              {c.result && <img src={c.result} alt={`${c.name} preview`} className="cs-out" />}
            </div>
          );
        })}
      </div>

      <button type="button" onClick={make} disabled={busy || !mask} style={{ marginTop: 10 }}>🪄 Make colour photos</button>
      {status && <p className="muted" style={{ marginBottom: 0 }}>{status}</p>}
    </details>
  );
}

function setFile(name: string, file: File) {
  const input = document.querySelector<HTMLInputElement>(`input[name="${name}"]`);
  if (!input) return;
  const dt = new DataTransfer();
  dt.items.add(file);
  input.files = dt.files;
}
