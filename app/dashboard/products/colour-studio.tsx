"use client";

import { useEffect, useRef, useState } from "react";
import { feather, fabricStats, maskColour, mainColourOnly, guessHex, hexToRgb, recolor, rgbToLab, toCanvas, type FabricKind } from "@/lib/client/recolor";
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
  /** This is the colour already in the main photo: it keeps the real photo, nothing is made. */
  same?: boolean;
  result?: string;
};

const KIND_TEXT: Record<FabricKind, string> = {
  plain: "Plain colour ✓",
  textured: "Textured, single colour ✓",
  printed: "Has a print or pattern",
  embroidered: "Has embroidery or work",
};

/** The colours typed in the options table right now. "Pink / M" and "Pink / L" are one colour "Pink". */
function readColours(form: HTMLFormElement): { name: string; rows: number[] }[] {
  const map = new Map<string, { name: string; rows: number[] }>();
  form.querySelectorAll<HTMLInputElement>('input[name^="opt_name_"]').forEach((input) => {
    const n = Number(input.name.slice("opt_name_".length));
    const name = input.value.split(/\s*\/\s*|\s+[-–]\s+/)[0].trim();
    if (!name) return;
    const key = name.toLowerCase();
    const cur = map.get(key) ?? { name, rows: [] };
    cur.rows.push(n);
    map.set(key, cur);
  });
  return [...map.values()];
}

/** Shrink a phone photo so the whole form stays well under the upload limit. */
async function small(file: File, max: number, name: string) {
  const c = await toCanvas(file, max);
  const blob: Blob = await new Promise((ok) => c.toBlob((b) => ok(b!), "image/jpeg", 0.85));
  return new File([blob], name, { type: "image/jpeg" });
}

export function ColourStudio({ mainImage }: { mainImage?: string }) {
  const root = useRef<HTMLDetailsElement>(null);
  const [colours, setColours] = useState<Colour[]>([]);
  const [hasPhoto, setHasPhoto] = useState(!!mainImage);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [mask, setMask] = useState<Float32Array | null>(null);
  const base = useRef<HTMLCanvasElement | null>(null);
  const view = useRef<HTMLCanvasElement>(null);

  // Keep the colour list in step with the table, and start again when a new main photo is chosen.
  useEffect(() => {
    const form = root.current?.closest("form");
    if (!form) return;
    const sync = () =>
      setColours((old) =>
        readColours(form).map((c) => {
          const prev = old.find((o) => o.name.toLowerCase() === c.name.toLowerCase());
          return prev ? { ...prev, name: c.name, rows: c.rows } : { ...c, hex: guessHex(c.name) };
        }),
      );
    const onChange = (e: Event) => {
      const t = e.target as HTMLInputElement;
      if (t.name?.startsWith("opt_name_")) sync();
      if (t.name === "photo" && t.files?.length) {
        base.current = null;
        setMask(null);
        setHasPhoto(true);
        if (root.current?.open) show();
      }
    };
    sync();
    form.addEventListener("input", onChange);
    form.addEventListener("change", onChange);
    return () => {
      form.removeEventListener("input", onChange);
      form.removeEventListener("change", onChange);
    };
  }, []);

  function show() {
    photo()
      .then((c) => draw(c, null))
      .catch(() => setStatus("Choose the product's main photo above first."));
  }

  const patch = (i: number, p: Partial<Colour>) => setColours((cs) => cs.map((c, k) => (k === i ? { ...c, ...p } : c)));

  /** The main photo: a newly chosen file, or the saved one. */
  function source(): File | string | null {
    const input = root.current?.closest("form")?.querySelector<HTMLInputElement>('input[name="photo"]');
    return input?.files?.[0] ?? mainImage ?? null;
  }

  async function photo() {
    const src = source();
    if (!src) throw new Error("no photo");
    base.current ??= await toCanvas(src, 1024);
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

  async function findAuto(): Promise<Float32Array | null> {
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
        return null;
      } else {
        setMask(m);
        draw(c, m);
        markSame(c, m);
        setStatus("The blue area will get the new colours. Not right? Tap on the garment to select it instead.");
        return m;
      }
    } catch (e) {
      setStatus(`Couldn't load the photo tool: ${(e as Error).message}. Check your internet and try again.`);
      return null;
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
      const cover = m.reduce((t, v) => t + (v > 0.5 ? 1 : 0), 0) / m.length;
      if (cover < 0.03) {
        // A tap on a small badge, button or logo: keep what was selected before.
        setStatus("That tap picked only a small spot, not the clothes. Tap in the middle of the suit, or use ✨ Find the clothes.");
        return;
      }
      setMask(m);
      draw(c, m);
      markSame(c, m);
      setStatus("The blue area will get the new colours. Tap again somewhere else if it's not right.");
    } catch (err) {
      setStatus(`Couldn't select it: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  /** Tick the colour that is closest to the clothes in the photo, so it keeps the real photo. */
  function markSame(c: HTMLCanvasElement, m: Float32Array) {
    const got = maskColour(c, m);
    setColours((cs) => {
      // Clothes in a photo are often in shade, so compare the hue more than how light it is.
      const gC = Math.hypot(got[1], got[2]), gH = Math.atan2(got[2], got[1]);
      const d = cs.map((x) => {
        const [L, a, b] = rgbToLab(...hexToRgb(x.hex));
        const C = Math.hypot(a, b);
        let score = Math.abs(L - got[0]) / 4;
        if ((gC > 3) !== (C > 8)) score += 20; // one is a real colour, the other black/grey/white
        else if (gC > 3) {
          const dh = Math.abs(Math.atan2(b, a) - gH);
          const deg = (Math.min(dh, 2 * Math.PI - dh) * 180) / Math.PI;
          score += deg > 15 ? 30 : deg / 3; // red and brown are close in hue: be strict
        }
        return score;
      });
      const best = d.indexOf(Math.min(...d));
      return cs.map((x, k) => ({ ...x, same: k === best && d[best] < 12, result: undefined }));
    });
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
    if (!colours.length) return setStatus("Type your colours in the table above first.");
    if (!source()) return setStatus("Choose the product's main photo above first.");
    // No selection yet (or the page was reloaded): find the clothes first, automatically.
    const sel = mask ?? (await findAuto());
    if (!sel) return;
    setBusy(true);
    setStatus("Making colour photos…");
    try {
      const c = await photo();
      // A big new main photo plus all the colour photos can be too much to upload at once: send a smaller copy.
      const mainInput = root.current?.closest("form")?.querySelector<HTMLInputElement>('input[name="photo"]');
      const chosen = mainInput?.files?.[0];
      if (chosen && chosen.size > 600_000) setFile("photo", await small(chosen, 1600, "photo.jpg"));
      for (let i = 0; i < colours.length; i++) {
        const col = colours[i];
        const tricky = col.kind === "printed" || col.kind === "embroidered";
        if (col.same || (tricky && !col.force)) continue;
        const out = recolor(c, sel, rgbToLab(...hexToRgb(col.hex)));
        const blob: Blob = await new Promise((ok) => out.toBlob((b) => ok(b!), "image/jpeg", 0.88));
        const file = new File([blob], `${col.name.replace(/\W+/g, "-")}-preview.jpg`, { type: "image/jpeg" });
        // Put the new photo (and the fabric close-up) into this colour's rows of the form.
        for (const n of col.rows) {
          setFile(`opt_photo_${n}`, file);
          const flag = document.querySelector<HTMLInputElement>(`input[name="opt_preview_${n}"]`);
          if (flag) flag.value = "1";
        }
        if (col.swatch) {
          const sw = await small(col.swatch, 640, `${col.name.replace(/\W+/g, "-")}-fabric.jpg`);
          for (const n of col.rows) setFile(`opt_swatch_${n}`, sw);
        }
        patch(i, { result: URL.createObjectURL(blob) });
      }
    } catch (e) {
      setStatus(`Couldn't make the photos: ${(e as Error).message}`);
      return;
    } finally {
      setBusy(false);
    }
    const saveWord = mainImage ? "Save changes" : "Add";  // the form's own button
    setStatus(`Done! Check the photos below, then press "${saveWord}" at the bottom to keep them.`);
  }

  return (
    <details className="card cs" ref={root} onToggle={(e) => (e.currentTarget as HTMLDetailsElement).open && show()}>
      <summary>🎨 Make colour photos from this photo</summary>
      <p className="muted">
        One full photo is enough. For each other colour, take a close-up of the fabric (folded is fine) or pick the colour. We make the same photo in every colour.
        Shown to customers as a <b>colour preview</b> next to your fabric photo.
      </p>

      {!hasPhoto && <p className="cs-note warn">First choose the product&apos;s main photo above (the full suit).</p>}
      <div className="cs-step"><b>1.</b> Show where the clothing is</div>
      <div className="row" style={{ gap: 8, marginBottom: 8 }}>
        <button type="button" onClick={() => findAuto()} disabled={busy}>✨ Find the clothes</button>
        <span className="muted">or tap on the garment in the photo</span>
      </div>
      <canvas ref={view} className="cs-view" onClick={tapAt} />
      {mask && <p className="muted cs-note">The blue tint only shows which part will change. Your main photo stays as it is.</p>}

      <div className="cs-step"><b>2.</b> Your colours</div>
      {!colours.length && <p className="muted">Type your colours in the table above (for example Blue, Green, Red) and they appear here.</p>}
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
                <label className="muted cs-note" style={{ display: "block" }}>
                  <input type="checkbox" checked={!!c.same} onChange={(e) => setColours((cs) => cs.map((x, k) => ({ ...x, same: k === i ? e.target.checked : e.target.checked ? false : x.same })))} style={{ width: "auto" }} />{" "}
                  Already in the main photo
                </label>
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

      <button type="button" onClick={make} disabled={busy} style={{ marginTop: 10 }}>🪄 Make colour photos</button>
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
