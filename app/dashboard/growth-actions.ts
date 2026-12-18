"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getOwnerShop } from "@/lib/shop";
import { normCode } from "@/lib/discounts";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const MISSING = "Run supabase/015_growth.sql in Supabase (SQL Editor) first.";
const back = (path: string, msg: string, kind: "warn" | "ok" = "warn"): never => redirect(`${path}?${kind}=${encodeURIComponent(msg)}`);

// ---------- discount codes ----------

export async function saveDiscount(form: FormData) {
  const { supabase, shop } = await getOwnerShop();
  const P = "/dashboard/discounts";
  const code = normCode(str(form, "code"));
  if (code.length < 3) back(P, "The code needs at least 3 letters or numbers, like DIWALI10.");
  const kind = str(form, "kind") === "flat" ? "flat" : "percent";
  const value = Number(str(form, "value"));
  if (!(value > 0)) back(P, "Enter how much off: a percentage or a rupee amount.");
  if (kind === "percent" && value > 90) back(P, "A percentage discount can be at most 90%.");
  const min = Math.max(0, Number(str(form, "min_order")) || 0);
  const maxUses = str(form, "max_uses") ? Math.max(1, Math.floor(Number(str(form, "max_uses")))) : null;
  const until = str(form, "expires_on");
  // The code works until the end of that day in India.
  const expires = /^\d{4}-\d{2}-\d{2}$/.test(until) ? new Date(`${until}T23:59:59+05:30`).toISOString() : null;
  const { error } = await supabase.from("discount_codes").insert({
    shop_id: shop.id, code, kind, value, min_order: min, max_uses: maxUses, expires_at: expires,
  });
  if (error) back(P, error.code === "23505" ? `You already have a code called ${code}.` : /discount_codes/.test(error.message) ? MISSING : error.message);
  revalidatePath(P);
  back(P, `Code ${code} is ready. Customers can type it in WhatsApp or on your shop page.`, "ok");
}

export async function toggleDiscount(form: FormData) {
  const { supabase, shop } = await getOwnerShop();
  await supabase.from("discount_codes").update({ active: str(form, "active") === "1" }).eq("id", str(form, "id")).eq("shop_id", shop.id);
  revalidatePath("/dashboard/discounts");
}

export async function deleteDiscount(form: FormData) {
  const { supabase, shop } = await getOwnerShop();
  await supabase.from("discount_codes").delete().eq("id", str(form, "id")).eq("shop_id", shop.id);
  revalidatePath("/dashboard/discounts");
}

// ---------- reviews ----------

export async function setReviewHidden(form: FormData) {
  const { supabase, shop } = await getOwnerShop();
  await supabase.from("reviews").update({ hidden: str(form, "hidden") === "1" }).eq("id", str(form, "id")).eq("shop_id", shop.id);
  revalidatePath("/dashboard/reviews");
  revalidatePath(`/shop/${shop.id}`);
}
