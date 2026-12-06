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
