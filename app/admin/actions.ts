"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { supabaseAdmin } from "@/lib/supabase/admin";

const DAY = 86_400_000;

/** Add days to a shop's paid period (counting from today, or from the current end if still running). */
export async function extendPlan(form: FormData) {
  await requireAdmin();
  const shopId = String(form.get("shop_id") || "");
  const kind = String(form.get("kind") || "paid"); // paid | trial | free
  const days = Math.max(1, Math.min(3650, Number(form.get("days") || 30)));
  if (!shopId) return;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabaseAdmin() as any;
  const { data: row } = await db.from("shop_billing").select("*").eq("shop_id", shopId).maybeSingle();
  const now = Date.now();
  const trialEnd = row ? new Date(row.trial_ends_at).getTime() : now;
  const paidEnd = row?.paid_until ? new Date(row.paid_until).getTime() : 0;
  const stamp = new Date().toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" });
  let patch: Record<string, string>;
  if (kind === "trial") {
    patch = { trial_ends_at: new Date(Math.max(trialEnd, now) + days * DAY).toISOString() };
  } else {
    const from = Math.max(now, paidEnd, trialEnd);
    const add = kind === "free" ? 3650 : days;
    patch = { paid_until: new Date(from + add * DAY).toISOString() };
  }
  const note = `${stamp}: ${kind === "trial" ? `trial +${days}d` : kind === "free" ? "free (10 yrs)" : `paid +${days}d`}`;
  patch = { ...patch, note: [note, row?.note].filter(Boolean).join(" · ").slice(0, 500), updated_at: new Date().toISOString() };
  const { error } = row
    ? await db.from("shop_billing").update(patch).eq("shop_id", shopId)
    : await db.from("shop_billing").insert({ shop_id: shopId, ...patch });
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
}
