import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getOwnerShop } from "@/lib/shop";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { finishSignup, isMetaError } from "@/lib/connect";

export const runtime = "nodejs";
export const maxDuration = 60;

// Called by the "Connect WhatsApp" button once the owner finishes the Facebook popup.
export async function POST(req: Request) {
  const { shop } = await getOwnerShop();
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const code = typeof body.code === "string" ? body.code : "";
  const wabaId = typeof body.waba_id === "string" ? body.waba_id : "";
  const phoneNumberId = typeof body.phone_number_id === "string" ? body.phone_number_id : "";
  if (!code || !wabaId) return NextResponse.json({ error: "The Facebook window closed before setup finished. Please try again." }, { status: 400 });

  try {
    const r = await finishSignup({ code, wabaId, phoneNumberId, businessApp: body.business_app === true });
    const db = supabaseAdmin() as any;
    const { data: other } = await db.from("shops").select("id").eq("wa_phone_number_id", r.phoneNumberId).neq("id", shop.id).maybeSingle();
    if (other) return NextResponse.json({ error: "This WhatsApp number is already connected to another shop." }, { status: 409 });
    const { error } = await db
      .from("shops")
      .update({ wa_phone_number_id: r.phoneNumberId, wa_access_token: r.token, wa_display_number: r.displayNumber || shop.wa_display_number, bot_enabled: true })
      .eq("id", shop.id);
    if (error) throw error;
    revalidatePath("/", "layout");
    return NextResponse.json({ ok: true, number: r.displayNumber });
  } catch (e) {
    console.error("[connect] failed", e);
    const msg = isMetaError(e) ? e.message : "Something went wrong while connecting. Please try again.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
