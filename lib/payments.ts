import "server-only";
import crypto from "crypto";
import type { Order, Shop } from "./types";
import { rupees } from "./types";
import { trackUrl } from "./tracking";

export const razorpayEnabled = () => !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

/** Create a Razorpay payment link (UPI, cards, wallets) for an order. */
export async function createPaymentLink(order: Order, shop: Shop, customerPhone: string) {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const res = await fetch("https://api.razorpay.com/v1/payment_links", {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: Math.round(Number(order.total) * 100), // paise
      currency: "INR",
      description: `${shop.name} order #${order.order_number}`.slice(0, 2048),
      reference_id: order.id,
      customer: { contact: "+" + customerPhone.replace(/^\+/, "") },
      notify: { sms: false, email: false },
      notes: { order_id: order.id, shop_id: shop.id },
    }),
  });
  if (!res.ok) throw new Error(`Razorpay ${res.status}: ${await res.text()}`);
  const link = await res.json();
  return { id: link.id as string, url: link.short_url as string };
}

export function verifyRazorpaySignature(rawBody: string, signature: string | null) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  return expected.length === signature.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

/** Public base URL of the app ("" when only running on this computer). */
export function appBase() {
  const u = process.env.NEXT_PUBLIC_APP_URL ?? "";
  return u && !u.includes("your-app") ? u.replace(/\/$/, "") : "";
}

/** A real UPI ID looks like name@bank (e.g. raj@okicici, 9876543210@ybl). */
export const isUpiId = (v: string | null | undefined) => /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,63}$/.test((v ?? "").trim());

/** upi://pay link with the amount filled in. Any UPI app can read it from a QR code. */
export function upiUri(shop: Shop, order: Order) {
  // Keep the UPI ID as-is (some UPI apps don't decode %40 for "@").
  const pa = shop.upi_id.trim().replace(/[^a-zA-Z0-9.\-_@]/g, "");
  const enc = encodeURIComponent;
  return `upi://pay?pa=${pa}&pn=${enc(shop.name.slice(0, 50))}&am=${Number(order.total).toFixed(2)}&cu=INR&tn=${enc(`Order ${order.order_number}`)}`;
}

/**
 * Image the customer scans to pay: the shop's own uploaded QR if there is one,
 * otherwise a QR we generate from the UPI ID with the exact amount.
 */
export function paymentQrUrl(shop: Shop, order: Order): string | null {
  if (shop.upi_qr_url) return shop.upi_qr_url;
  if (isUpiId(shop.upi_id)) return `${appBase()}/api/pay/${order.id}/qr`;
  return null;
}

/** What the customer is told after confirming the order. The order is NOT confirmed yet. */
export function paymentInstructions(shop: Shop, order: Order) {
  const amt = rupees(order.total);
  if (order.payment_url) {
    return `To confirm order #${order.order_number}, please pay *${amt}* here (UPI, cards, wallets):\n${order.payment_url}\n\nYour order is confirmed as soon as the payment goes through.`;
  }
  const upi = isUpiId(shop.upi_id) ? shop.upi_id.trim() : "";
  if (upi || shop.upi_qr_url) {
    return [
      `To confirm order #${order.order_number}, please pay *${amt}* by UPI${upi ? ` to *${upi}*` : ""} (scan the QR code${upi ? " or pay the UPI ID" : ""} from GPay, PhonePe, Paytm or any UPI app).`,
      `After paying, please send the payment screenshot here. Your order is confirmed once the shop checks the payment. 🙏`,
    ].join("\n\n");
  }
  return `Order #${order.order_number} for *${amt}* is reserved. The shop will send you payment details shortly, and your order is confirmed once the payment is received.`;
}

/** Sent when payment is received (Razorpay webhook or owner marks Paid). */
export function confirmationText(order: Pick<Order, "id" | "order_number" | "total">) {
  return `✅ Payment of ${rupees(order.total)} received. Your order #${order.order_number} is confirmed! 🎉\nWe'll update you when it's on the way.\n\nTrack your order: ${trackUrl(order)}`;
}
