import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { businessType } from "@/lib/businessTypes";
import type { Product } from "@/lib/types";
import { Storefront, type PublicShop } from "./storefront";
import { demoShop } from "@/lib/demo";

// The public shop page customers open from WhatsApp. No login needed.
// Only public fields are read here: never select tokens or owner details.
const SHOP_FIELDS =
  "id, name, description, city, hours, delivery_fee, delivery_areas, business_type, shop_phone, instagram, offers, wa_display_number, wa_phone_number_id";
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
  const { data: shop } = await db.from("shops").select(SHOP_FIELDS).eq("id", id).maybeSingle();
  if (!shop) return null;
  const { data: products } = await db.from("products").select(PRODUCT_FIELDS).eq("shop_id", id).order("created_at", { ascending: false }).limit(500);
  return { shop, products: (products ?? []) as (Product & { created_at: string })[] };
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const data = await load((await params).id);
  if (!data) return { title: "Shop not found" };
  return { title: data.shop.name, description: data.shop.description || `Shop ${data.shop.name} on WhatsApp` };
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
    whatsapp: (s.wa_display_number || s.shop_phone || "").replace(/\D/g, ""),
    connected: Boolean(s.wa_phone_number_id),
    optionsLabel: businessType(s.business_type).optionsLabel || "Options",
    demo: Boolean(s.demo),
  };
  return <Storefront shop={pub} products={data.products} initialQuery={q ?? ""} />;
}
