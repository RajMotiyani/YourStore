import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { confirmationText, verifyRazorpaySignature } from "@/lib/payments";
import { sendOrderUpdate } from "@/lib/whatsapp";
import { trackUrl } from "@/lib/tracking";
import { countDiscount, notifyOwner, takeStock } from "@/lib/agent";
import { sendBill } from "@/lib/bill";
import { rupees } from "@/lib/types";

export const runtime = "nodejs";

// Razorpay calls this when a payment link is paid.
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyRazorpaySignature(raw, req.headers.get("x-razorpay-signature"))) {
    return new Response("Bad signature", { status: 401 });
  }
  const event = JSON.parse(raw);
  if (event.event !== "payment_link.paid") return NextResponse.json({ ignored: event.event });

  const link = event.payload?.payment_link?.entity;
  const orderId = link?.reference_id || link?.notes?.order_id;
  if (!orderId) return NextResponse.json({ ignored: "no order id" });

  const db = supabaseAdmin() as any;
  const { data: order } = await db
    .from("orders")
    .update({ status: "paid", paid_at: new Date().toISOString() })
    .eq("id", orderId)
    .eq("status", "awaiting_payment")
    .select("*, customers(wa_number, name, is_test, last_message_at), shops(*)")
    .maybeSingle();
  if (!order) return NextResponse.json({ ok: true, note: "already handled" });

  if ("status_history" in order)
    await db
      .from("orders")
      .update({ status_history: [...(order.status_history ?? []), { status: "paid", at: order.paid_at }] })
      .eq("id", order.id);
  const shop = order.shops;
  const customer = order.customers;
  const stock = await takeStock(order.items ?? []);
  await countDiscount(order, 1);
  if (!stock.ok && !customer.is_test)
    await notifyOwner(shop, `⚠️ Order #${order.order_number} was paid, but "${stock.item}" had already sold out. Please contact the customer.`);
  const thanks = confirmationText(order);
  if (!customer.is_test) {
    try {
      await sendOrderUpdate(shop, customer.wa_number, {
        lastMessageAt: customer.last_message_at,
        fullText: thanks,
        orderNumber: order.order_number,
        statusLine: "Payment received, your order is confirmed ✅",
        trackLink: trackUrl(order),
      });
    } catch (e) {
      console.warn("[razorpay] customer notify failed", e);
    }
    if (shop.auto_bill !== false) await sendBill(shop, order, customer).catch((e) => console.warn("[razorpay] bill not sent", e));
    await notifyOwner(shop, `💰 Order #${order.order_number} is PAID and confirmed (${rupees(order.total)}) by ${customer.name || "+" + customer.wa_number}.`);
  }
  await db.from("messages").insert({ shop_id: shop.id, customer_id: order.customer_id, role: "bot", body: thanks });
  return NextResponse.json({ ok: true });
}
