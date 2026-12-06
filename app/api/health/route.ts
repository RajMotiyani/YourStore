import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AI_KEYS = ["GEMINI_API_KEY", "GROQ_API_KEY", "CEREBRAS_API_KEY", "MISTRAL_API_KEY", "OPENROUTER_API_KEY"];
const GRAPH = `https://graph.facebook.com/${process.env.GRAPH_API_VERSION || "v23.0"}`;

// Health check for testing weeks. A daily GitHub Action calls it, which also
// keeps the free Supabase project from pausing. Returns only yes/no answers,
// never keys or shop data.
export async function GET() {
  const problems: string[] = [];

  // 1. Database answers (this query is also the "activity" that stops Supabase pausing).
  let database = false;
  let token: string | null = process.env.WHATSAPP_ACCESS_TOKEN || null;
  try {
    const db = supabaseAdmin() as any;
    const { data, error } = await db.from("shops").select("wa_access_token").not("wa_access_token", "is", null).limit(1);
    if (error) throw error;
    database = true;
    token = data?.[0]?.wa_access_token || token;
  } catch {
    problems.push("Database is not answering. Open Supabase and click Restore if the project is paused.");
  }

  // 2. At least one AI key is set.
  const aiKeys = AI_KEYS.filter((k) => process.env[k]).length;
  if (aiKeys === 0) problems.push("No AI key is set in Vercel.");

  // 3. The WhatsApp token still works (temporary tokens expire after 24 hours).
  let whatsapp: boolean | null = null;
  if (token) {
    try {
      const r = await fetch(`${GRAPH}/me?fields=id`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      whatsapp = r.ok;
    } catch {
      whatsapp = false;
    }
    if (!whatsapp) problems.push("The WhatsApp access token has expired or is wrong. Make a permanent one (README step 7).");
  } else {
    problems.push("No WhatsApp access token is saved yet.");
  }

  const ok = problems.length === 0;
  return NextResponse.json(
    { ok, database, ai_keys: aiKeys, whatsapp_token: whatsapp, problems, checked_at: new Date().toISOString() },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
}
