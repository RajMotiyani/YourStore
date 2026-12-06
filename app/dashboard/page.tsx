import { getOwnerShop } from "@/lib/shop";
import type { Product } from "@/lib/types";
import { OrdersView, type OrderRow } from "./orders-view";

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; saved?: string; warn?: string; q?: string }> }) {
  const { status, saved, warn, q } = await searchParams;
  const { supabase, shop } = await getOwnerShop();
  const [{ data: orders }, { data: products }] = await Promise.all([
    supabase
      .from("orders")
      .select("*, customers(id, name, wa_number, is_test)")
      .eq("shop_id", shop.id)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("products").select("*").eq("shop_id", shop.id),
  ]);
  return (
    <OrdersView
      shop={shop}
      orders={(orders ?? []) as OrderRow[]}
      products={(products ?? []) as Product[]}
      filter={status}
      q={q}
      saved={saved}
      warn={warn}
    />
  );
}
