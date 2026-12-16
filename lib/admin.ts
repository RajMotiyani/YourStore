import "server-only";
import { notFound } from "next/navigation";
import { supabaseServer } from "./supabase/server";

/** Emails allowed into /admin. Set ADMIN_EMAILS in Vercel (comma-separated) to the email you log in with. */
function adminEmails() {
  return (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
}

/** The logged-in DukaanBot owner, or a 404 for everyone else (so the page doesn't reveal it exists). */
export async function requireAdmin() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const email = user?.email?.toLowerCase();
  if (!user || !email || !adminEmails().includes(email)) notFound();
  return user;
}
