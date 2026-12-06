// Colour maths for "Make colour photos" (runs in the browser).
// We keep the photo's light and shadow (folds, creases, texture) and swap only the colour.

export type Lab = [number, number, number];

const srgbToLin = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const linToSrgb = (c: number) => { const v = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; return Math.max(0, Math.min(255, Math.round(v * 255))); };
const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
const fi = (t: number) => (t ** 3 > 216 / 24389 ? t ** 3 : (116 * t - 16) / (24389 / 27));

export function rgbToLab(r: number, g: number, b: number): Lab {
  const R = srgbToLin(r), G = srgbToLin(g), B = srgbToLin(b);
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047;
  const Y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
  const Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const fx = f(X), fy = f(Y), fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function labToRgb(L: number, a: number, b: number): [number, number, number] {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const X = fi(fx) * 0.95047, Y = fi(fy), Z = fi(fz) * 1.08883;
  const R = 3.2406 * X - 1.5372 * Y - 0.4986 * Z;
  const G = -0.9689 * X + 1.8758 * Y + 0.0415 * Z;
  const B = 0.0557 * X - 0.204 * Y + 1.057 * Z;
  return [linToSrgb(R), linToSrgb(G), linToSrgb(B)];
}

/** Whether a Lab colour can be shown on a normal screen. */
function inGamut(L: number, a: number, b: number) {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const X = fi(fx) * 0.95047, Y = fi(fy), Z = fi(fz) * 1.08883;
  const R = 3.2406 * X - 1.5372 * Y - 0.4986 * Z;
  const G = -0.9689 * X + 1.8758 * Y + 0.0415 * Z;
  const B = 0.0557 * X - 0.204 * Y + 1.057 * Z;
  return R > -0.002 && G > -0.002 && B > -0.002 && R < 1.002 && G < 1.002 && B < 1.002;
}

export const hexToRgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const rgbToHex = (r: number, g: number, b: number) => "#" + [r, g, b].map((x) => x.toString(16).padStart(2, "0")).join("");

/** Load a File or URL into a canvas, at most `max` px on the long side. */
export async function toCanvas(src: File | string, max = 1024): Promise<HTMLCanvasElement> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  const url = typeof src === "string" ? src : URL.createObjectURL(src);
  await new Promise<void>((ok, bad) => { img.onload = () => ok(); img.onerror = () => bad(new Error("Could not load the photo.")); img.src = url; });
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  if (typeof src !== "string") URL.revokeObjectURL(url);
  return c;
}

/** Fabric colour and a quick look at the pattern, from the middle of a close-up photo. */
export function fabricStats(c: HTMLCanvasElement) {
  const ctx = c.getContext("2d")!;
  const x0 = Math.floor(c.width * 0.2), y0 = Math.floor(c.height * 0.2);
  const w = Math.max(1, Math.floor(c.width * 0.6)), h = Math.max(1, Math.floor(c.height * 0.6));
  const d = ctx.getImageData(x0, y0, w, h).data;
  const labs: Lab[] = [];
  const step = Math.max(1, Math.floor((w * h) / 6000));
  for (let i = 0; i < w * h; i += step) labs.push(rgbToLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]));
  const med = (k: 0 | 1 | 2) => labs.map((l) => l[k]).sort((p, q) => p - q)[Math.floor(labs.length / 2)];
  const lab: Lab = [med(0), med(1), med(2)];
  const sd = (k: 0 | 1 | 2) => Math.sqrt(labs.reduce((s, l) => s + (l[k] - lab[k]) ** 2, 0) / labs.length);
  const colourSpread = Math.hypot(sd(1), sd(2));
  const lightSpread = sd(0);
  // Rough guess, used when the AI can't answer.
  const kind: FabricKind = colourSpread > 14 ? "printed" : lightSpread > 12 ? "textured" : "plain";
  return { lab, hex: rgbToHex(...labToRgb(...lab)), kind };
}

/** Middle colour of the selected clothing. */
export function maskColour(c: HTMLCanvasElement, m: Float32Array): Lab {
  const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
  const labs: Lab[] = [];
  for (let i = 0; i < m.length; i += 7) if (m[i] > 0.5) labs.push(rgbToLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]));
  if (!labs.length) return [50, 0, 0];
  const med = (k: 0 | 1 | 2) => labs.map((l) => l[k]).sort((p, q) => p - q)[Math.floor(labs.length / 2)];
  return [med(0), med(1), med(2)];
}

export type FabricKind = "plain" | "textured" | "printed" | "embroidered";

/** Blur a 0..1 mask a little so the new colour blends at the edges. */
export function feather(mask: Float32Array, w: number, h: number, r = 2) {
  const tmp = new Float32Array(mask.length), out = new Float32Array(mask.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < w) { s += mask[y * w + xx]; n++; } }
    tmp[y * w + x] = s / n;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < h) { s += tmp[yy * w + x]; n++; } }
    out[y * w + x] = s / n;
  }
  return out;
}

/**
 * Keep only the garment's main colour inside a mask (drops a light shirt or a tie under a suit).
 * Uses the median colour of the masked area.
 */
export function mainColourOnly(src: HTMLCanvasElement, mask: Float32Array, at?: { x: number; y: number }): Float32Array {
  const d = src.getContext("2d")!.getImageData(0, 0, src.width, src.height).data;
  const w = src.width, h = src.height;
  const Ls: number[] = [], As: number[] = [], Bs: number[] = [];
  const labs = new Float32Array(mask.length * 3);
  for (let i = 0; i < mask.length; i++) {
    const [L, a, b] = rgbToLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
    labs[i * 3] = L; labs[i * 3 + 1] = a; labs[i * 3 + 2] = b;
    if (at) continue;
    if (mask[i] > 0.5 && i % 3 === 0) { Ls.push(L); As.push(a); Bs.push(b); }
  }
  if (at) {
    // Tapped: the cloth's colour is what is under the finger, not the middle of a selection that may include skin.
    const cx = Math.round(at.x * (w - 1)), cy = Math.round(at.y * (h - 1)), r = Math.max(3, Math.round(w / 60));
    for (let y = Math.max(0, cy - r); y <= Math.min(h - 1, cy + r); y++)
      for (let x = Math.max(0, cx - r); x <= Math.min(w - 1, cx + r); x++) {
        const i = y * w + x;
        Ls.push(labs[i * 3]); As.push(labs[i * 3 + 1]); Bs.push(labs[i * 3 + 2]);
      }
    if (!Ls.length) return mask;
  } else
  if (Ls.length < 50) return mask;
  const med = (v: number[]) => v.sort((p, q) => p - q)[Math.floor(v.length / 2)];
  const mL = med(Ls), mA = med(As), mB = med(Bs);
  const out = new Float32Array(mask.length);
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] <= 0.01) continue;
    // Light and shadow on the same cloth change lightness a lot but colour little; a shirt is much lighter.
    const lighter = labs[i * 3] - mL;
    const dist = Math.hypot(lighter / 3, labs[i * 3 + 1] - mA, labs[i * 3 + 2] - mB);
    const keep = Math.min((26 - dist) / 6, (34 - lighter) / 6);
    out[i] = mask[i] * Math.max(0, Math.min(1, keep));
  }
  return feather(out, src.width, src.height, 1);
}

/** Repaint the masked area in the target colour, keeping its light and shadow. */
export function recolor(src: HTMLCanvasElement, mask: Float32Array, target: Lab): HTMLCanvasElement {
  const w = src.width, h = src.height;
  const out = document.createElement("canvas");
  out.width = w; out.height = h;
  const sctx = src.getContext("2d")!;
  const data = sctx.getImageData(0, 0, w, h);
  const d = data.data;
  // Average lightness and colour of the garment now.
  let sumL = 0, sumA = 0, sumB = 0, n = 0;
  const labs = new Float32Array(w * h * 3);
  for (let i = 0; i < w * h; i++) {
    const [L, a, b] = rgbToLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
    labs[i * 3] = L; labs[i * 3 + 1] = a; labs[i * 3 + 2] = b;
    if (mask[i] > 0.5) { sumL += L; sumA += a; sumB += b; n++; }
  }
  const mL = n ? sumL / n : 50, mA = n ? sumA / n : 0, mB = n ? sumB / n : 0;
  // Dark fabrics have squashed shadows; stretch them a bit when going lighter, and the other way round.
  // Keep the folds and shadows at the same strength; only move the colour to the fabric's.
  const gain = Math.max(0.7, Math.min(1.1, (target[0] + 10) / (mL + 10)));
  const tL = target[0];
  for (let i = 0; i < w * h; i++) {
    const m = mask[i];
    if (m <= 0.01) continue;
    const L = labs[i * 3], a = labs[i * 3 + 1], b = labs[i * 3 + 2];
    const nL = Math.max(0, Math.min(100, tL + (L - mL) * gain));
    // Deep shadows carry a little less colour; everywhere else the fabric's own colour, at full strength.
    const sat = nL < tL ? Math.max(0.8, (nL + 15) / (tL + 15)) : 1;
    let na = target[1] * sat + (a - mA) * 0.15;
    let nb = target[2] * sat + (b - mB) * 0.15;
    // Only where a screen can't show the colour, pull it back a little at a time.
    for (let k = 0; k < 12 && !inGamut(nL, na, nb); k++) { na *= 0.95; nb *= 0.95; }
    const [r, g, bb] = labToRgb(nL, na, nb);
    d[i * 4] = Math.round(d[i * 4] * (1 - m) + r * m);
    d[i * 4 + 1] = Math.round(d[i * 4 + 1] * (1 - m) + g * m);
    d[i * 4 + 2] = Math.round(d[i * 4 + 2] * (1 - m) + bb * m);
  }
  out.getContext("2d")!.putImageData(data, 0, 0);
  return out;
}

/** Common colour names to a starting colour for the picker. */
const NAMED: Record<string, string> = {
  red: "#b3202a", maroon: "#6b1a2a", wine: "#5c1a2b", pink: "#e27aa0", rani: "#d0207a", peach: "#f2a98a", orange: "#e06a1f",
  yellow: "#e8c12a", mustard: "#c9a227", gold: "#c8a04a", cream: "#efe3c8", beige: "#d9c4a0", white: "#f4f4f2", offwhite: "#ece7dc",
  green: "#2e7d32", bottle: "#0f4d2e", mint: "#9ed9b8", olive: "#6b6b2a", teal: "#127c78", blue: "#1f4fa3", navy: "#1b2a4a",
  sky: "#7fb6e6", purple: "#5b2a86", lavender: "#b6a2d8", brown: "#6b3e26", coffee: "#4a2f22", grey: "#7d7d7d", gray: "#7d7d7d",
  black: "#1b1b1b", silver: "#bfc3c7", magenta: "#b01e78", rust: "#a4442a", coral: "#f07f6a",
};
export function guessHex(name: string) {
  const t = name.toLowerCase().replace(/[^a-z ]/g, " ");
  for (const w of t.split(/\s+/)) if (NAMED[w]) return NAMED[w];
  for (const k of Object.keys(NAMED)) if (t.includes(k)) return NAMED[k];
  return "#888888";
}
