import "server-only";
import crypto from "crypto";
import type { Order, Shop } from "./types";
import { rupees } from "./types";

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

/** Text the customer sees when Razorpay is not set up: pay the shop's UPI ID directly. */
export function manualUpiText(shop: Shop, order: Order) {
  if (!shop.upi_id) return `The shop will share payment details for ${rupees(order.total)} shortly.`;
  return `Please pay ${rupees(order.total)} by UPI to *${shop.upi_id}* (note: order #${order.order_number}) and send a screenshot here. The shop will confirm once it's received.`;
}
