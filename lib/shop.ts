import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";
import type { Shop } from "./types";

/** The logged-in owner's shop (created on first visit). Redirects to /login if signed out. */
export async function getOwnerShop() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  let { data: shop } = await supabase.from("shops").select("*").eq("owner_id", user.id).maybeSingle();
  if (!shop) {
    const { data, error } = await supabase.from("shops").insert({ owner_id: user.id }).select("*").single();
    if (error) throw error;
    shop = data;
  }
  return { supabase, user, shop: shop as Shop };
}
