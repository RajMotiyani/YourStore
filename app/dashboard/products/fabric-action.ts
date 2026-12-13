"use server";

import { getOwnerShop } from "@/lib/shop";

export type FabricVerdict = { kind: "plain" | "textured" | "printed" | "embroidered"; colour: string } | null;

const MODELS = ["gemini-3.5-flash-lite", "gemini-3.8-flash-lite", "gemini-2.5-flash-lite", "gemini-3.8-flash"];

/**
 * Free AI look at a fabric close-up: is it plain, textured, printed or embroidered, and what colour?
 * Returns null if the AI is busy (the browser then uses its own rough guess).
 */
export async function classifyFabric(dataUrl: string): Promise<FabricVerdict> {
  await getOwnerShop(); // owners only
  const key = process.env.GEMINI_API_KEY;
  if (!key || !/^data:image\/(jpeg|png|webp);base64,/.test(dataUrl) || dataUrl.length > 400_000) return null;
  const prompt =
    'This is a close-up photo of a fabric. Reply with JSON only: {"kind": "plain" | "textured" | "printed" | "embroidered", "colour": "<simple colour name>"}. ' +
    "plain = one solid colour; textured = one colour with weave, sheen or slight texture; printed = a pattern or several colours (prints, checks, stripes, florals); embroidered = thread work, zari, sequins or mirror work.";
  for (const model of MODELS) {
    try {
      const res = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          temperature: 0,
          messages: [{ role: "user", content: [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: dataUrl } }] }],
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) continue;
      const j = await res.json();
      const text = String(j?.choices?.[0]?.message?.content ?? "");
      const m = text.match(/\{[\s\S]*\}/);
      if (!m) continue;
      const v = JSON.parse(m[0]);
      if (["plain", "textured", "printed", "embroidered"].includes(v.kind)) return { kind: v.kind, colour: String(v.colour ?? "").slice(0, 30) };
    } catch {
      // try the next model
    }
  }
  return null;
}

export type ProductGuess = { name: string; category: string; colour: string; price: number | null } | null;

/**
 * Free AI look at a product photo: a short shop-style name, a category, the main colour,
 * and the price if a price tag or sticker is readable in the photo.
 * Returns null if the AI is busy, so the browser can try again a little later.
 */
export async function suggestProduct(dataUrl: string, shopKind: string, categories: string[]): Promise<ProductGuess> {
  await getOwnerShop(); // owners only
  const key = process.env.GEMINI_API_KEY;
  if (!key || !/^data:image\/(jpeg|png|webp);base64,/.test(dataUrl) || dataUrl.length > 700_000) return null;
  const cats = categories.slice(0, 30).map((c) => c.slice(0, 40)).join(", ");
  const prompt =
    `This is a product photo from a small Indian ${shopKind.slice(0, 40)} shop. ` +
    'Reply with JSON only: {"name": "<short product name a shop would use, 2-5 words, with colour and material if visible, e.g. Maroon silk saree>", "category": "<one word or two>", "colour": "<main colour, one or two words>", "price": <number or null>}. ' +
    "price: only if a price tag, sticker or handwritten price is clearly readable in the photo, the selling price in rupees as a plain number (if both MRP and an offer price are shown, use the offer price). Otherwise null. Never guess a price. " +
    (cats ? `Prefer one of these categories if it fits: ${cats}.` : "");
  for (const model of MODELS) {
    try {
      const res = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          messages: [{ role: "user", content: [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: dataUrl } }] }],
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) continue;
      const j = await res.json();
      const m = String(j?.choices?.[0]?.message?.content ?? "").match(/\{[\s\S]*\}/);
      if (!m) continue;
      const v = JSON.parse(m[0]);
      const name = String(v.name ?? "").trim().slice(0, 60);
      const p = Number(String(v.price ?? "").replace(/[^\d.]/g, ""));
      const price = v.price === null || v.price === undefined || !(p > 0) || p > 10_000_000 ? null : Math.round(p * 100) / 100;
      if (name) return { name, category: String(v.category ?? "").trim().slice(0, 40), colour: String(v.colour ?? "").trim().slice(0, 30), price };
    } catch {
      // try the next model
    }
  }
  return null;
}
