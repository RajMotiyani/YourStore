import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { paymentQrUrl, upiUri } from "@/lib/payments";
import type { Product } from "@/lib/types";
import type { TrackedOrder } from "@/lib/tracking";
import { TrackView } from "./view";

// Public order tracking page (the link is sent to the customer on WhatsApp).
// The order id is a long random id, so only people with the link can open it.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Track your order", robots: { index: false } };

const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

export default async function TrackPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ review?: string }> }) {
  const { id } = await params;
  const { review: reviewNote } = await searchParams;
  if (!isUuid(id)) notFound();
  const db = supabaseAdmin() as any;
  const { data: order } = await db.from("orders").select("*, shops(*)").eq("id", id).maybeSingle();
  if (!order) notFound();
  const o = order as TrackedOrder & { shops: any };
  const shop = o.shops;

  const ids = [...new Set((o.items ?? []).map((i) => i.product_id))];
  const { data: prods } = ids.length ? await db.from("products").select("id, image_url, variants").in("id", ids) : { data: [] };
  const imageFor = (pid: string, variant?: string | null) => {
    const p = (prods ?? []).find((x: Product) => x.id === pid) as Product | undefined;
    const v = variant ? (p?.variants ?? []).find((x) => x.name === variant) : undefined;
    return v?.image_url || p?.image_url || "";
  };

  const unpaid = o.status === "awaiting_payment";
  const { data: review } = o.status === "delivered" ? await db.from("reviews").select("rating, comment").eq("order_id", o.id).maybeSingle() : { data: null };
  return (
    <TrackView
      o={o}
      shop={shop}
      imageFor={imageFor}
      qr={unpaid && !o.payment_url ? paymentQrUrl(shop, o) : null}
      upiLink={unpaid && shop.upi_id ? upiUri(shop, o) : null}
      review={review ?? null}
      reviewNote={reviewNote}
    />
  );
}
