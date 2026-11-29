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

  const find = () => supabase.from("shops").select("*").eq("owner_id", user.id).maybeSingle();
  let { data: shop } = await find();
  if (!shop) {
    // The layout and the page both run this at the same time on first login,
    // so ignore "already exists" and read the row again.
    const { error } = await supabase.from("shops").insert({ owner_id: user.id });
    if (error && error.code !== "23505") throw error;
    ({ data: shop } = await find());
    if (!shop) throw new Error("Could not create your shop. Check the Supabase setup steps.");
  }
  return { supabase, user, shop: shop as Shop };
}
