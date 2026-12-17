import "server-only";
import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";

/** Emails allowed into /admin. Set ADMIN_EMAILS in Vercel (comma-separated) to the email you log in with. */
function adminEmails() {
  return (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
}

/** Who is looking at /admin: sends logged-out visitors to /login; says why a logged-in user isn't let in. */
export async function adminCheck() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const email = (user.email ?? "").toLowerCase();
  const list = adminEmails();
  return { user, email, ok: !!email && list.includes(email), configured: list.length > 0 };
}

/** True when the logged-in user is a DukaanBot admin (no redirect). */
export async function isAdmin() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const email = (user?.email ?? "").toLowerCase();
  return !!email && adminEmails().includes(email);
}

/** For server actions: throws unless the caller is an admin. */
export async function requireAdmin() {
  const c = await adminCheck();
  if (!c.ok) throw new Error("Not allowed");
  return c.user;
}
