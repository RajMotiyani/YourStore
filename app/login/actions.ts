"use server";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";

export async function login(_: string | null, form: FormData): Promise<string | null> {
  const supabase = await supabaseServer();
  const email = String(form.get("email") || "");
  const password = String(form.get("password") || "");
  const mode = String(form.get("mode") || "login");

  if (mode === "signup") {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) return error.message;
    if (!data.session) return "Check your email to confirm your account, then log in.";
  } else {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return error.message;
  }
  redirect("/dashboard");
}

export async function logout() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/login");
}
