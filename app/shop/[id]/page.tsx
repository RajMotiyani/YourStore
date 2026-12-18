import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { businessType } from "@/lib/businessTypes";
import { availableQty, type Product } from "@/lib/types";
import { Storefront, type PublicShop } from "./storefront";
import { demoShop } from "@/lib/demo";
import { brandColor } from "@/lib/theme";
import { fetchBotNumber } from "@/lib/whatsapp";
import { shopReviews } from "@/lib/reviews";

// The public shop page customers open from WhatsApp. No login needed.
// Only public fields are passed to the browser (see "pub" below): never tokens or owner details.
const PRODUCT_FIELDS = "id, shop_id, name, description, category, price, image_url, in_stock, stock_qty, variants, unit, created_at";

const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

async function load(id: string) {
  const demo = demoShop(id);
  if (demo) {
    const { products, slug, ...shop } = demo;
    return { shop: { ...shop, id: slug, wa_display_number: "", wa_phone_number_id: null, demo: true }, products: products as (Product & { created_at: string })[] };
  }
  if (!isUuid(id)) return null;
  const db = supabaseAdmin() as any;
  // select("*") so a missing newer column (migration not run yet) doesn't hide the page.
  // Only public fields are passed on to the browser below.
  const { data: shop, error } = await db.from("shops").select("*").eq("id", id).maybeSingle();
  if (error) console.error("[shop page] could not load shop:", error.message);
  if (!shop) return null;
  const { data: products } = await db.from("products").select(PRODUCT_FIELDS).eq("shop_id", id).order("created_at", { ascending: false }).limit(500);
  return { shop, products: (products ?? []) as (Product & { created_at: string })[] };
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const data = await load((await params).id);
  if (!data) return { title: "Shop not found" };
  const description = data.shop.description || `Shop ${data.shop.name}: photos, prices and easy ordering on WhatsApp`;
  const photo = data.products.find((p) => /^https?:\/\//.test(p.image_url ?? "") && availableQty(p) !== 0)?.image_url;
  // Link previews (WhatsApp, Instagram...) show this title, text and photo.
  return { title: data.shop.name, description, openGraph: { title: `${data.shop.name} 🛍️ Shop now`, description, ...(photo ? { images: [photo] } : {}) } };
}

/** Where "Order on WhatsApp" goes: the bot's number when WhatsApp is connected, else the shop's own. */
async function orderNumber(s: any): Promise<string> {
  const saved = String(s.wa_display_number ?? "").replace(/\D/g, "");
  if (s.demo || !s.wa_phone_number_id) return saved || String(s.shop_phone ?? "").replace(/\D/g, "");
  // Connected: always ask Meta which number the bot is on, so an old number typed
  // in Settings (like the owner's personal one) can never be used by mistake.
  const bot = await fetchBotNumber(s.wa_phone_number_id, s.wa_access_token);
  if (bot && bot !== saved) await (supabaseAdmin() as any).from("shops").update({ wa_display_number: bot }).eq("id", s.id);
  return bot || saved;
}

/** Reviews and whether any discount code is on (both need 015_growth.sql; missing = none). */
async function extras(shopId: string) {
  const db = supabaseAdmin() as any;
  const [rating, { count }] = await Promise.all([
    shopReviews(shopId),
    db.from("discount_codes").select("id", { count: "exact", head: true }).eq("shop_id", shopId).eq("active", true),
  ]);
  return { rating, hasCodes: (count ?? 0) > 0 };
}

export default async function ShopPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string }> }) {
  const data = await load((await params).id);
  if (!data) notFound();
  const { q } = await searchParams;
  const s = data.shop;
  const pub: PublicShop = {
    id: s.id,
    name: s.name,
    description: s.description ?? "",
    city: s.city ?? "",
    hours: s.hours ?? "",
    delivery_fee: Number(s.delivery_fee) || 0,
    delivery_areas: s.delivery_areas ?? "",
    shop_phone: s.shop_phone ?? "",
    instagram: s.instagram ?? "",
    offers: s.offers ?? "",
    whatsapp: await orderNumber(s),
    connected: Boolean(s.wa_phone_number_id),
    optionsLabel: businessType(s.business_type).optionsLabel || "Options",
    demo: Boolean(s.demo),
    color: brandColor(s),
    ...(s.demo ? {} : await extras(s.id)),
  };
  return <Storefront shop={pub} products={data.products} initialQuery={q ?? ""} />;
}
