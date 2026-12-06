import type { CSSProperties } from "react";
import type { Shop } from "./types";

export const THEME_COLORS = [
  { name: "WhatsApp green", color: "#128c7e" },
  { name: "Maroon", color: "#8b1e3f" },
  { name: "Royal blue", color: "#1d4ed8" },
  { name: "Purple", color: "#6d28d9" },
  { name: "Pink", color: "#db2777" },
  { name: "Saffron", color: "#d97706" },
  { name: "Emerald", color: "#047857" },
  { name: "Charcoal", color: "#1f2937" },
];

export const THEME_MODES = [
  { id: "light", label: "☀️ Light" },
  { id: "dark", label: "🌙 Dark" },
  { id: "auto", label: "📱 Same as my phone" },
] as const;

const DEFAULT = "#128c7e";

export function brandColor(shop: Pick<Shop, "theme_color"> | null | undefined) {
  const c = shop?.theme_color ?? "";
  return /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : DEFAULT;
}

export function themeMode(shop: Pick<Shop, "theme_mode"> | null | undefined) {
  const m = shop?.theme_mode;
  return m === "dark" || m === "auto" ? m : "light";
}

/** Mix the colour with white (amount 0..1), for soft backgrounds. */
function tint(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * amount));
  return `#${ch.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** CSS variables for the shop's brand colour. Put on the outermost element. */
export function brandStyle(shop: Pick<Shop, "theme_color"> | null | undefined): CSSProperties {
  const c = brandColor(shop);
  return { ["--brand" as string]: c, ["--brand-tint" as string]: tint(c, 0.88) };
}
