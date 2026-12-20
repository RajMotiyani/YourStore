import type { SupabaseClient } from "@supabase/supabase-js";
import { rangeBounds } from "./reports";

/** Meta gives each business phone number this many free service messages per month (from 1 Oct 2026). */
export const FREE_REPLIES = 1000;
/** Meta's India rate per delivered service or utility message, in rupees (rate card effective 1 Oct 2026, before tax). */
export const RATE_INR = 0.115;

export type Usage = { sent: number; free: number; extra: number; cost: number; pct: number };

/**
 * WhatsApp messages the shop sent to real customers this month (India time):
 * bot replies, photos and owner replies. Test-bot chats are left out.
 * This is our own count from saved chats, so it's close to Meta's but not exact.
 */
export async function monthUsage(supabase: SupabaseClient, shopId: string, now = new Date()): Promise<Usage> {
  const { from } = rangeBounds("month", now);
  const since = from.toISOString();
  const [{ count: all }, { data: tests }] = await Promise.all([
    supabase.from("messages").select("id", { count: "exact", head: true }).eq("shop_id", shopId).in("role", ["bot", "owner"]).gte("created_at", since),
    supabase.from("customers").select("id").eq("shop_id", shopId).eq("is_test", true).limit(500),
  ]);
  let test = 0;
  const ids = (tests ?? []).map((c: { id: string }) => c.id);
  if (ids.length) {
    const { count } = await supabase.from("messages").select("id", { count: "exact", head: true }).eq("shop_id", shopId).in("role", ["bot", "owner"]).in("customer_id", ids).gte("created_at", since);
    test = count ?? 0;
  }
  const sent = Math.max(0, (all ?? 0) - test);
  const extra = Math.max(0, sent - FREE_REPLIES);
  return { sent, free: FREE_REPLIES, extra, cost: Math.round(extra * RATE_INR), pct: Math.min(100, Math.round((sent / FREE_REPLIES) * 100)) };
}
