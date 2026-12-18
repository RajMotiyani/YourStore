"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { saveReview } from "@/lib/reviews";

const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

/** Review from the tracking page. Only for delivered orders; the order link is the customer's key. */
export async function submitReview(form: FormData) {
  const id = String(form.get("id") ?? "");
  const rating = Number(form.get("rating"));
  if (!isUuid(id) || !(rating >= 1 && rating <= 5)) redirect(`/track/${id}?review=missing#review`);
  const db = supabaseAdmin() as any;
  const { data: o } = await db.from("orders").select("id, shop_id, customer_id, status, delivery, customers(name)").eq("id", id).maybeSingle();
  if (!o || o.status !== "delivered") redirect(`/track/${id}`);
  try {
    await saveReview({ id: o.id, shop_id: o.shop_id, customer_id: o.customer_id, name: o.delivery?.name || o.customers?.name || "" }, rating, String(form.get("comment") ?? ""));
  } catch (e) {
    console.error("[review] not saved (run 015_growth.sql?)", (e as Error).message);
    redirect(`/track/${id}?review=error#review`);
  }
  revalidatePath(`/shop/${o.shop_id}`);
  redirect(`/track/${id}?review=thanks#review`);
}
