import "server-only";
import { PAID, saleDate } from "./reports";
import type { OrderStatus } from "./types";

export type CustomerRow = {
  id: string; name: string; wa_number: string; opted_in: boolean; created_at: string;
  orders: number; spent: number; lastOrder: string | null;
};

/** Every real (non-test) customer with their paid orders, total spend and last order. */
export async function customerList(supabase: any, shopId: string): Promise<CustomerRow[]> {
  const [{ data: customers }, { data: orders }] = await Promise.all([
    supabase.from("customers").select("id, name, wa_number, opted_in, created_at").eq("shop_id", shopId).eq("is_test", false).limit(5000),
    supabase.from("orders").select("customer_id, total, status, paid_at, created_at, delivery").eq("shop_id", shopId).limit(10000),
  ]);
  const stats = new Map<string, { orders: number; spent: number; last: string | null; name: string }>();
  for (const o of (orders ?? []) as { customer_id: string; total: number; status: OrderStatus; paid_at: string | null; created_at: string; delivery: { name?: string } | null }[]) {
    if (!PAID.includes(o.status)) continue;
    const s = stats.get(o.customer_id) ?? { orders: 0, spent: 0, last: null, name: "" };
    s.orders += 1;
    s.spent += Number(o.total);
    const when = saleDate(o);
    if (!s.last || when > s.last) { s.last = when; s.name = o.delivery?.name || s.name; }
    stats.set(o.customer_id, s);
  }
  return ((customers ?? []) as Omit<CustomerRow, "orders" | "spent" | "lastOrder">[]).map((c) => {
    const s = stats.get(c.id);
    return { ...c, name: c.name || s?.name || "", orders: s?.orders ?? 0, spent: s?.spent ?? 0, lastOrder: s?.last ?? null };
  });
}
