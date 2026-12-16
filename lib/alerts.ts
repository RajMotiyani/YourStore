import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import { esc, sendEmail } from "./email";

/**
 * Records a problem for the /admin page and, at most once an hour per kind, emails ALERT_EMAIL.
 * Never throws: alerting must not break the bot.
 */
export async function reportError(kind: string, err: unknown, shopId?: string | null) {
  const message = (err instanceof Error ? err.message : String(err)).slice(0, 1000);
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = supabaseAdmin() as any;
    const hourAgo = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await db.from("app_errors").select("id", { count: "exact", head: true }).eq("kind", kind).gt("created_at", hourAgo);
    await db.from("app_errors").insert({ kind, message, shop_id: shopId ?? null });
    const to = process.env.ALERT_EMAIL;
    if (to && !count) {
      const app = (process.env.NEXT_PUBLIC_APP_URL || "https://www.dukaanbot.co.in").replace(/\/+$/, "");
      await sendEmail(
        to,
        `⚠️ DukaanBot problem: ${kind}`,
        `<p>The bot ran into a problem (<b>${esc(kind)}</b>):</p><pre style="white-space:pre-wrap">${esc(message)}</pre>` +
          `<p>See all problems on <a href="${app}/admin">the admin page</a>. You won't get another email for this kind of problem for an hour.</p>`
      );
    }
  } catch (e) {
    console.error("[alerts] could not record error", e);
  }
}
