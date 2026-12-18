import type { CartItem, Delivery, OrderStatus } from "./types";

export const RANGES = [
  { id: "today", label: "Today" },
  { id: "7d", label: "Last 7 days" },
  { id: "30d", label: "Last 30 days" },
  { id: "90d", label: "Last 3 months" },
  { id: "month", label: "This month" },
  { id: "lastmonth", label: "Last month" },
] as const;
export type RangeId = (typeof RANGES)[number]["id"];
export const asRange = (v?: string): RangeId => (RANGES.some((r) => r.id === v) ? (v as RangeId) : "30d");

/** "2026-12-18" for a moment, in India time. */
export const istDay = (d: Date | string) => new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const istMidnight = (ymd: string) => new Date(`${ymd}T00:00:00+05:30`);

/** Start (inclusive) and end (exclusive) of a range, in India time. */
export function rangeBounds(id: RangeId, now = new Date()): { from: Date; to: Date } {
  const today = istMidnight(istDay(now));
  const tomorrow = new Date(today.getTime() + 86400_000);
  const [y, m] = istDay(now).split("-").map(Number);
  const monthStart = (yy: number, mm: number) => istMidnight(`${yy}-${String(mm).padStart(2, "0")}-01`);
  switch (id) {
    case "today": return { from: today, to: tomorrow };
    case "7d": return { from: new Date(today.getTime() - 6 * 86400_000), to: tomorrow };
    case "90d": return { from: new Date(today.getTime() - 89 * 86400_000), to: tomorrow };
    case "month": return { from: monthStart(y, m), to: tomorrow };
    case "lastmonth": return { from: m === 1 ? monthStart(y - 1, 12) : monthStart(y, m - 1), to: monthStart(y, m) };
    default: return { from: new Date(today.getTime() - 29 * 86400_000), to: tomorrow };
  }
}

export type ReportOrder = {
  id: string;
  order_number: number;
  status: OrderStatus;
  items: CartItem[];
  subtotal: number;
  discount?: number | null;
  discount_code?: string | null;
  delivery_fee: number;
  total: number;
  delivery: Delivery;
  paid_at: string | null;
  created_at: string;
  customer_id: string;
  customers: { name: string; wa_number: string; is_test: boolean } | null;
};

export const PAID: OrderStatus[] = ["paid", "preparing", "out_for_delivery", "delivered"];
/** A sale counts on the day it was paid (or created, for orders marked done without "Paid"). */
export const saleDate = (o: Pick<ReportOrder, "paid_at" | "created_at">) => o.paid_at || o.created_at;

export function summarise(orders: ReportOrder[], from: Date, to: Date) {
  const inRange = (iso: string) => { const t = new Date(iso).getTime(); return t >= from.getTime() && t < to.getTime(); };
  const real = orders.filter((o) => !o.customers?.is_test);
  const paid = real.filter((o) => PAID.includes(o.status) && inRange(saleDate(o)));
  const pending = real.filter((o) => o.status === "awaiting_payment" && inRange(o.created_at));
  const cancelled = real.filter((o) => o.status === "cancelled" && inRange(o.created_at));
  const sales = paid.reduce((s, o) => s + Number(o.total), 0);
  const items = paid.reduce((s, o) => s + (o.items ?? []).reduce((a, i) => a + i.qty, 0), 0);
  const discounts = paid.reduce((s, o) => s + (Number(o.discount) || 0), 0);

  // Sales per day (India time), every day in the range, oldest first.
  const days: { day: string; total: number }[] = [];
  for (let t = from.getTime(); t < to.getTime(); t += 86400_000) days.push({ day: istDay(new Date(t)), total: 0 });
  for (const o of paid) {
    const d = days.find((x) => x.day === istDay(saleDate(o)));
    if (d) d.total += Number(o.total);
  }

  // Best sellers by money, grouped by product (all sizes/colours together).
  const byProduct = new Map<string, { name: string; qty: number; total: number }>();
  for (const o of paid)
    for (const i of o.items ?? []) {
      const name = i.variant ? i.name.replace(new RegExp(`\\s*\\(${i.variant.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\)$`), "") : i.name;
      const p = byProduct.get(i.product_id) ?? { name, qty: 0, total: 0 };
      p.qty += i.qty;
      p.total += i.price * i.qty;
      byProduct.set(i.product_id, p);
    }
  const top = [...byProduct.values()].sort((a, b) => b.total - a.total).slice(0, 10);

  // Customers who bought in the range, and how many of them had bought before.
  const firstPaid = new Map<string, number>();
  for (const o of real.filter((o) => PAID.includes(o.status))) {
    const t = new Date(saleDate(o)).getTime();
    firstPaid.set(o.customer_id, Math.min(firstPaid.get(o.customer_id) ?? Infinity, t));
  }
  const buyers = new Set(paid.map((o) => o.customer_id));
  const returning = [...buyers].filter((c) => (firstPaid.get(c) ?? Infinity) < from.getTime()).length;

  return {
    sales, orders: paid.length, avg: paid.length ? sales / paid.length : 0, items, discounts,
    pending: { count: pending.length, total: pending.reduce((s, o) => s + Number(o.total), 0) },
    cancelled: cancelled.length, days, top, buyers: buyers.size, returning, paid,
  };
}

/** CSV that Excel opens directly (with ₹ and Hindi intact thanks to the BOM). */
export function toCsv(rows: (string | number)[][]) {
  const cell = (v: string | number) => {
    const s = String(v ?? "");
    // Stop spreadsheet formulas sneaking in through customer text.
    const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? `'${s}` : s;
    return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}

/** A phone number Excel keeps as text: "91 98765 43210" (a leading + or a long number would be changed). */
export const phoneCell = (digits: string) =>
  digits.length === 12 && digits.startsWith("91") ? `91 ${digits.slice(2, 7)} ${digits.slice(7)}` : digits.replace(/(\d{4})(?=\d)/g, "$1 ");
