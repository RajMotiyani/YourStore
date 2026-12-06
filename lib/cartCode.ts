import "server-only";
import crypto from "node:crypto";
import { supabaseAdmin } from "./supabase/admin";
import { findVariant, priceFor, rupees, type Product } from "./types";

export type CartLine = { product_id: string; variant: string | null; qty: number };

/** "Jai Vaishnow Suits" -> "JVS". */
const prefix = (name: string) =>
  (name.match(/\p{L}+/gu) ?? []).map((w) => w[0]).join("").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4) || "ORD";

export const CART_CODE = /\b([A-Z]{1,4}-\d{5})\b/;

/** Save a shop-page cart (prices from the database, not the browser) and return its short code. */
export async function saveCart(shopId: string, lines: CartLine[]) {
  const db = supabaseAdmin() as any;
  const { data: shop } = await db.from("shops").select("id, name").eq("id", shopId).maybeSingle();
  if (!shop) return null;
  const clean = lines.filter((l) => l && typeof l.product_id === "string").slice(0, 50);
  const { data: products } = await db.from("products").select("*").eq("shop_id", shopId).in("id", clean.map((l) => l.product_id));
  const byId = new Map<string, Product>((products ?? []).map((p: Product) => [p.id, p]));
  const items = clean
    .map((l) => {
      const p = byId.get(l.product_id);
      if (!p) return null;
      const qty = Math.min(99, Math.max(1, Math.floor(Number(l.qty) || 1)));
      const variant = l.variant ? findVariant(p, l.variant)?.name ?? l.variant : null;
      return { product_id: p.id, name: p.name, variant, qty, price: priceFor(p, variant) };
    })
    .filter(Boolean) as { product_id: string; name: string; variant: string | null; qty: number; price: number }[];
  if (!items.length) return null;
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  const code = `${prefix(shop.name)}-${crypto.randomInt(10000, 100000)}`;
  const { error } = await db.from("cart_links").insert({ shop_id: shopId, code, items, total });
  if (error) {
    console.warn("[cart] not saved (run supabase/011_cart_links.sql?):", error.message);
    return null;
  }
  return { code, count: items.reduce((s, i) => s + i.qty, 0), total };
}

/** If the customer sent a cart code, turn it back into the full order list for the bot. */
export async function expandCartCode(shopId: string, text: string): Promise<string> {
  const m = text.match(CART_CODE);
  if (!m || text.length > 200) return text;
  const db = supabaseAdmin() as any;
  const { data: cart } = await db
    .from("cart_links")
    .select("items, total")
    .eq("shop_id", shopId)
    .eq("code", m[1])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!cart) return text;
  const items = cart.items as { name: string; variant: string | null; qty: number; price: number }[];
  return [
    `Hi! I'd like to order these from your shop page (cart ${m[1]}):`,
    "",
    ...items.map((i) => `${i.qty} x ${i.name}${i.variant ? ` (${i.variant})` : ""} - ${rupees(i.price * i.qty)}`),
    "",
    `Items total: ${rupees(Number(cart.total))}`,
  ].join("\n");
}
