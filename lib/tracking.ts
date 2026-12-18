// Order tracking: the progress steps, the tracking page link and the chat text.
import { isPickup, rupees, shipmentLines, statusLabel, type Order, type OrderStatus } from "./types";

export type StatusEvent = { status: OrderStatus; at: string };
export type TrackedOrder = Order & { status_history?: StatusEvent[] | null };

export const TRACK_STEPS: { status: OrderStatus; label: string; icon: string }[] = [
  { status: "awaiting_payment", label: "Ordered", icon: "🧾" },
  { status: "paid", label: "Paid", icon: "💳" },
  { status: "preparing", label: "Preparing", icon: "📦" },
  { status: "out_for_delivery", label: "Out for delivery", icon: "🛵" },
  { status: "delivered", label: "Delivered", icon: "🎉" },
];

/** The steps for this order: pickup orders end with "Ready for pickup" and "Collected". */
export function trackSteps(o: { delivery?: { method?: string } | null }) {
  if (!isPickup(o)) return TRACK_STEPS;
  return TRACK_STEPS.map((s) =>
    s.status === "out_for_delivery" ? { ...s, label: "Ready for pickup", icon: "🏪" } : s.status === "delivered" ? { ...s, label: "Collected", icon: "🎉" } : s
  );
}

/** How far along the order is: 0 = ordered ... 4 = delivered, -1 = cancelled. */
export function stepIndex(status: OrderStatus) {
  return status === "cancelled" ? -1 : TRACK_STEPS.findIndex((s) => s.status === status);
}

/** When each step was reached (if known). */
export function stepTimes(o: TrackedOrder): Partial<Record<OrderStatus, string>> {
  const t: Partial<Record<OrderStatus, string>> = { awaiting_payment: o.created_at };
  if (o.paid_at) t.paid = o.paid_at;
  for (const e of o.status_history ?? []) if (e?.status && e.at) t[e.status] = e.at;
  return t;
}

export const when = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
    : "";

export function trackUrl(order: Pick<Order, "id">) {
  const u = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const base = u && !u.includes("your-app") ? u.replace(/\/$/, "") : "";
  return `${base}/track/${order.id}`;
}

const STATUS_LINE: Record<OrderStatus, string> = {
  awaiting_payment: "⏳ Waiting for payment",
  paid: "✅ Paid, the shop will start preparing it soon",
  preparing: "📦 Being prepared",
  out_for_delivery: "🛵 Out for delivery",
  delivered: "🎉 Delivered",
  cancelled: "❌ Cancelled",
};

/** Full status of one order for the chat, with a step-by-step timeline. */
export function orderStatusText(o: TrackedOrder) {
  const items = (o.items ?? []).map((i) => `${i.qty} x ${i.name}`).join(", ");
  const line = isPickup(o) && o.status === "out_for_delivery" ? "🏪 Ready for pickup at the shop" : isPickup(o) && o.status === "delivered" ? "🎉 Collected" : STATUS_LINE[o.status];
  const head = `📦 *Order #${o.order_number}* · ${rupees(o.total)}\n${items}\n\n*${line}*`;
  if (o.status === "cancelled") return `${head}\n\nDetails: ${trackUrl(o)}`;
  const now = stepIndex(o.status);
  const times = stepTimes(o);
  const steps = trackSteps(o).map((s, i) => {
    const mark = i < now ? "✅" : i === now ? "🔵" : "⚪";
    const t = i <= now && times[s.status] ? ` · ${when(times[s.status])}` : "";
    return `${mark} ${s.label}${t}`;
  }).join("\n");
  const ship = o.shipment && !isPickup(o) ? shipmentLines(o.shipment) : [];
  return `${head}\n\n${steps}${ship.length ? `\n\n🚚 ${ship.join("\n")}` : ""}\n\nTrack it here: ${trackUrl(o)}`;
}

/** One line per order, for older orders. */
export const orderOneLine = (o: Order) =>
  `• #${o.order_number} · ${rupees(o.total)} · ${statusLabel(o.status, isPickup(o))} · ${when(o.created_at)}`;
