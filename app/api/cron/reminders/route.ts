import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sendWhatsAppText } from "@/lib/whatsapp";
import { botAllowed, getBilling } from "@/lib/billing";

export const runtime = "nodejs";

// Abandoned-cart reminders. Call every 30-60 minutes with header
// "Authorization: Bearer <CRON_SECRET>" (Vercel Cron sends this automatically).
// 1st reminder: cart untouched for 2h. 2nd: untouched for 20h.
// We stop before 24h because WhatsApp only allows free-form messages within
// 24 hours of the customer's last message.
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const db = supabaseAdmin() as any;
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();

  const { data: carts } = await db
    .from("carts")
    .select("*, customers(wa_number, name, bot_paused, is_test, last_message_at), shops(*)")
    .lt("reminders_sent", 2)
    .lt("updated_at", hoursAgo(2))
    .gt("updated_at", hoursAgo(23));

  let sent = 0;
  for (const cart of carts ?? []) {
    if (!cart.items?.length) continue;
    const c = cart.customers;
    const shop = cart.shops;
    if (!shop?.bot_enabled || c.bot_paused || c.is_test) continue;
    if (!botAllowed(await getBilling(db, shop.id))) continue;
    if (!c.last_message_at || new Date(c.last_message_at).getTime() < now - 23 * 3600_000) continue;
    const age = (now - new Date(cart.updated_at).getTime()) / 3600_000;
    if (cart.reminders_sent === 1 && age < 20) continue;

    const names = cart.items.map((i: any) => i.name).join(", ");
    const text =
      cart.reminders_sent === 0
        ? `Hi${c.name ? " " + c.name : ""}! 😊 Your ${names} ${cart.items.length > 1 ? "are" : "is"} still waiting in your cart at ${shop.name}. Reply *yes* and I'll complete your order.`
        : `Last reminder from ${shop.name}: your cart (${names}) will be cleared soon. Want me to place the order?`;
    try {
      await sendWhatsAppText(shop, c.wa_number, text);
      await db.from("messages").insert({ shop_id: shop.id, customer_id: cart.customer_id, role: "bot", body: text });
      // Bump the counter without touching updated_at so the 20h clock keeps running.
      await db.from("carts").update({ reminders_sent: cart.reminders_sent + 1 }).eq("id", cart.id);
      sent++;
    } catch (e) {
      console.warn("[cron] reminder failed", e);
    }
  }
  return NextResponse.json({ ok: true, sent });
}
