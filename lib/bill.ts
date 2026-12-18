import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import { appBase } from "./payments";
import { inServiceWindow, sendWhatsAppDocument } from "./whatsapp";
import type { Shop } from "./types";
import type { CartItem, Delivery } from "./types";

/** Everything printed on a bill. Built from the order and shop rows, never from the browser. */
export type Bill = {
  id: string;
  number: number;
  date: string;
  paid: boolean;
  paidAt: string | null;
  cancelled: boolean;
  shop: { name: string; address: string; phone: string; gstin: string; color: string };
  customer: { name: string; phone: string; address: string; pickup: boolean };
  items: CartItem[];
  subtotal: number;
  discount: number;
  discountCode: string;
  deliveryFee: number;
  total: number;
};

const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

/** Public links: the order id is a long random id, like the tracking link. */
export const billUrl = (o: { id: string }) => `${appBase()}/bill/${o.id}`;
export const billPdfUrl = (o: { id: string; order_number: number }) => `${appBase()}/bill/${o.id}/pdf?n=${o.order_number}`;

export async function loadBill(id: string): Promise<Bill | null> {
  if (!isUuid(id)) return null;
  const db = supabaseAdmin() as any;
  const { data: o } = await db.from("orders").select("*, shops(*), customers(name, wa_number)").eq("id", id).maybeSingle();
  if (!o) return null;
  const s = o.shops ?? {};
  const d: Delivery = o.delivery ?? {};
  const pickup = d.method === "pickup";
  return {
    id: o.id,
    number: o.order_number,
    date: o.paid_at || o.created_at,
    paid: ["paid", "preparing", "out_for_delivery", "delivered"].includes(o.status),
    paidAt: o.paid_at,
    cancelled: o.status === "cancelled",
    shop: {
      name: s.name ?? "",
      address: String(s.bill_address ?? "").trim() || s.city || "",
      phone: s.shop_phone || "",
      gstin: String(s.gstin ?? "").trim().toUpperCase(),
      color: /^#[0-9a-f]{6}$/i.test(s.theme_color ?? "") ? s.theme_color : "#128c7e",
    },
    customer: {
      name: d.name || o.customers?.name || "Customer",
      phone: o.customers?.wa_number ? `+${o.customers.wa_number}` : "",
      address: pickup ? "Pickup from the shop" : d.address || "",
      pickup,
    },
    items: o.items ?? [],
    subtotal: Number(o.subtotal) || 0,
    discount: Number(o.discount) || 0,
    discountCode: o.discount_code || "",
    deliveryFee: Number(o.delivery_fee) || 0,
    total: Number(o.total) || 0,
  };
}

export const billDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });

/** A GSTIN is 15 characters: 2-digit state code, PAN, entity number, Z, check character. */
export const isGstin = (v: string) => /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v.trim().toUpperCase());

/**
 * Send the PDF bill on WhatsApp. Files can only be sent within 24 hours of the customer's
 * last message; after that the bill is still on their tracking page.
 */
export async function sendBill(
  shop: Pick<Shop, "wa_phone_number_id" | "wa_access_token">,
  order: { id: string; order_number: number },
  customer: { wa_number: string; last_message_at?: string | null; is_test?: boolean }
): Promise<"sent" | "late" | "test"> {
  if (customer.is_test) return "test";
  if (!inServiceWindow(customer.last_message_at)) return "late";
  await sendWhatsAppDocument(shop, customer.wa_number, billPdfUrl(order), `Bill-${order.order_number}.pdf`, `🧾 Your bill for order #${order.order_number}`);
  return "sent";
}
