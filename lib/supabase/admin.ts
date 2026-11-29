import "server-only";
import { createClient } from "@supabase/supabase-js";

// Service-role client: bypasses Row Level Security. Only use in server code
// (webhooks, cron, the AI agent). Never import this into a client component.
let client: ReturnType<typeof createClient> | null = null;

export function supabaseAdmin() {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("Supabase env vars are missing. See .env.example.");
    client = createClient(url, key, {
      auth: { persistSession: false },
      global: {
        // New-style secret keys (sb_secret_...) are not JWTs. Send them only in the
        // apikey header; some Supabase services reject them as a Bearer token.
        fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          if (headers.get("Authorization") === `Bearer ${key}` && key.startsWith("sb_")) headers.delete("Authorization");
          return fetch(input, { ...init, headers });
        },
      },
    });
  }
  return client;
}
