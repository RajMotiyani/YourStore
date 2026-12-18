import "server-only";
import { supabaseAdmin } from "./supabase/admin";

export type Review = { id: string; order_id: string; rating: number; comment: string; name: string; hidden: boolean; created_at: string };

/** The WhatsApp list rows (titles come back as the customer's message). */
export const RATING_OPTIONS = ["⭐⭐⭐⭐⭐ Excellent", "⭐⭐⭐⭐ Good", "⭐⭐⭐ Okay", "⭐⭐ Not good", "⭐ Bad"];

/** "⭐⭐⭐⭐ Good" -> 4. Only the exact rows above, so a random ⭐ in chat isn't taken as a rating. */
export function ratingFrom(text: string): number | null {
  const i = RATING_OPTIONS.indexOf(text.trim());
  return i === -1 ? null : 5 - i;
}

export const stars = (n: number) => "★★★★★".slice(0, Math.round(n)) + "☆☆☆☆☆".slice(0, 5 - Math.round(n));

/** First name only on the public shop page ("Priya S." style), so full names aren't shown. */
export function publicName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Customer";
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0];
}

/** Save (or update) the review for one order. */
export async function saveReview(o: { id: string; shop_id: string; customer_id: string; name: string }, rating: number, comment?: string) {
  const db = supabaseAdmin() as any;
  const row: Record<string, unknown> = { shop_id: o.shop_id, order_id: o.id, customer_id: o.customer_id, rating: Math.max(1, Math.min(5, Math.round(rating))), name: o.name.slice(0, 60), updated_at: new Date().toISOString() };
  if (comment !== undefined) row.comment = comment.trim().slice(0, 600);
  const { error } = await db.from("reviews").upsert(row, { onConflict: "order_id" });
  if (error) throw new Error(error.message);
}

/** Average and the latest visible reviews for the shop page. */
export async function shopReviews(shopId: string) {
  const db = supabaseAdmin() as any;
  const { data, error } = await db.from("reviews").select("rating, comment, name, created_at").eq("shop_id", shopId).eq("hidden", false).order("created_at", { ascending: false }).limit(500);
  if (error || !data?.length) return null;
  const avg = data.reduce((s: number, r: Review) => s + r.rating, 0) / data.length;
  const latest = (data as Review[]).filter((r) => r.comment).slice(0, 8).map((r) => ({ rating: r.rating, comment: r.comment, name: publicName(r.name), date: r.created_at }));
  return { avg: Math.round(avg * 10) / 10, count: data.length, latest };
}
