import { PAID, saleDate, type ReportOrder } from "./reports";
import { availableQty, type Product } from "./types";

export type ItemInsight = {
  product_id: string;
  name: string;
  category: string;
  image: string;
  qty: number;
  sales: number;
  orders: number;
  share: number; // % of all sales money
  prevQty: number; // same length period just before
  options: { name: string; qty: number }[];
  stockLeft: number | null; // null = unlimited / not tracked
};

const baseName = (name: string, variant?: string | null) =>
  variant ? name.replace(new RegExp(`\\s*\\(${variant.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\)$`), "") : name;

/**
 * What sold in [from, to), compared with the period of the same length before it.
 * Only paid orders from real customers count.
 */
export function itemInsights(orders: ReportOrder[], products: Product[], from: Date, to: Date) {
  const len = to.getTime() - from.getTime();
  const prevFrom = from.getTime() - len;
  const real = orders.filter((o) => !o.customers?.is_test && PAID.includes(o.status));
  const inNow = real.filter((o) => { const t = new Date(saleDate(o)).getTime(); return t >= from.getTime() && t < to.getTime(); });
  const inPrev = real.filter((o) => { const t = new Date(saleDate(o)).getTime(); return t >= prevFrom && t < from.getTime(); });
  const byId = new Map(products.map((p) => [p.id, p]));

  const map = new Map<string, ItemInsight & { optMap: Map<string, number>; orderIds: Set<string> }>();
  let total = 0;
  for (const o of inNow)
    for (const i of o.items ?? []) {
      const p = byId.get(i.product_id);
      const row = map.get(i.product_id) ?? {
        product_id: i.product_id, name: p?.name ?? baseName(i.name, i.variant), category: p?.category ?? "", image: p?.image_url ?? "",
        qty: 0, sales: 0, orders: 0, share: 0, prevQty: 0, options: [], stockLeft: p ? availableQty(p) : null, optMap: new Map(), orderIds: new Set(),
      };
      row.qty += i.qty;
      row.sales += i.price * i.qty;
      row.orderIds.add(o.id);
      if (i.variant) row.optMap.set(i.variant, (row.optMap.get(i.variant) ?? 0) + i.qty);
      total += i.price * i.qty;
      map.set(i.product_id, row);
    }
  for (const o of inPrev) for (const i of o.items ?? []) { const r = map.get(i.product_id); if (r) r.prevQty += i.qty; }

  const items: ItemInsight[] = [...map.values()]
    .map(({ optMap, orderIds, ...r }) => ({
      ...r,
      orders: orderIds.size,
      share: total ? Math.round((r.sales / total) * 1000) / 10 : 0,
      options: [...optMap.entries()].map(([name, qty]) => ({ name, qty })).sort((a, b) => b.qty - a.qty),
    }))
    .sort((a, b) => b.qty - a.qty || b.sales - a.sales);

  // Sales by category.
  const cats = new Map<string, { qty: number; sales: number }>();
  for (const r of items) { const c = cats.get(r.category || "Other") ?? { qty: 0, sales: 0 }; c.qty += r.qty; c.sales += r.sales; cats.set(r.category || "Other", c); }
  const categories = [...cats.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.sales - a.sales);

  // In stock, but nobody bought it in this period (oldest first: they've had the longest chance).
  const sold = new Set(items.map((r) => r.product_id));
  const notSelling = products
    .filter((p) => !sold.has(p.id) && availableQty(p) !== 0 && new Date((p as Product & { created_at?: string }).created_at ?? 0).getTime() < from.getTime())
    .map((p) => ({ id: p.id, name: p.name, category: p.category, image: p.image_url, stockLeft: availableQty(p) }));

  // Best sellers about to run out.
  const lowStock = items.filter((r) => r.stockLeft !== null && r.stockLeft <= Math.max(3, Math.ceil(r.qty / 2))).slice(0, 10);

  return { items, categories, notSelling, lowStock, total, prevFrom: new Date(prevFrom) };
}
