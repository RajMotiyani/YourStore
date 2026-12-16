import { after, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { parseEchoes, parseIncoming, sendWhatsAppImage, sendWhatsAppMenu, sendWhatsAppCta, sendWhatsAppText, verifyMetaSignature } from "@/lib/whatsapp";
import { getOrCreateCustomer, handleCustomerMessage } from "@/lib/agent";
import type { Shop } from "@/lib/types";
import { reportError } from "@/lib/alerts";

export const runtime = "nodejs";
export const maxDuration = 60;

// Meta calls GET once when you save the webhook URL, to check it's really yours.
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (
    url.searchParams.get("hub.mode") === "subscribe" &&
    url.searchParams.get("hub.verify_token") === process.env.WHATSAPP_VERIFY_TOKEN
  ) {
    return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

// Meta calls POST for every incoming message (and delivery receipts).
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyMetaSignature(raw, req.headers.get("x-hub-signature-256"))) {
    return new Response("Bad signature", { status: 401 });
  }
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }

  const incoming = parseIncoming(payload);
  const echoes = parseEchoes(payload);
  // Reply 200 to Meta right away; do the slow AI work after the response is sent.
  after(async () => {
    for (const echo of echoes) {
      try {
        await recordOwnerReply(echo);
      } catch (e) {
        console.error("[webhook] failed to record owner reply", e);
        await reportError("owner reply not saved", e);
      }
    }
    for (const msg of incoming) {
      try {
        await processMessage(msg);
      } catch (e) {
        console.error("[webhook] failed to process message", e);
        await reportError("customer message failed", e, await shopIdFor(msg.phoneNumberId));
      }
    }
  });
  return NextResponse.json({ ok: true });
}

async function shopIdFor(phoneNumberId: string) {
  const { data } = await (supabaseAdmin() as any).from("shops").select("id").eq("wa_phone_number_id", phoneNumberId).maybeSingle();
  return (data?.id as string) ?? null;
}

// The owner replied from the WhatsApp Business app on their phone: show it in the
// dashboard chat and let the bot step back (it takes over again after 2 quiet minutes).
async function recordOwnerReply(echo: ReturnType<typeof parseEchoes>[number]) {
  const db = supabaseAdmin() as any;
  const { data: shop } = await db.from("shops").select("id").eq("wa_phone_number_id", echo.phoneNumberId).maybeSingle();
  if (!shop) return;
  const customer = await getOrCreateCustomer(shop.id, echo.to, "");
  const { error } = await db
    .from("messages")
    .insert({ shop_id: shop.id, customer_id: customer.id, role: "owner", body: echo.text, wa_message_id: echo.waMessageId ?? null });
  if (error?.code === "23505") return; // already recorded
  if (error) throw error;
  await db.from("customers").update({ bot_paused: true }).eq("id", customer.id);
}

async function processMessage(msg: ReturnType<typeof parseIncoming>[number]) {
  const t0 = Date.now();
  const lap = (label: string) => console.log(`[webhook] timing ${label}: ${Date.now() - t0}ms`);
  if (msg.sentAt) console.log(`[webhook] timing reached us ${Math.round(t0 / 1000 - msg.sentAt)}s after the customer sent it`);
  const db = supabaseAdmin() as any;
  const { data: shop } = await db
    .from("shops")
    .select("*")
    .eq("wa_phone_number_id", msg.phoneNumberId)
    .maybeSingle();
  if (!shop) {
    console.warn("[webhook] no shop for phone number id", msg.phoneNumberId);
    return;
  }

  // The owner messaging their own shop number: just acknowledge (this also
  // opens the 24h window so order alerts can reach them).
  if (shop.owner_whatsapp && msg.from === shop.owner_whatsapp.replace(/\D/g, "")) {
    await sendWhatsAppText(shop, msg.from, "👋 Owner mode: you'll get new order alerts here for the next 24 hours. Manage your shop from the dashboard.");
    return;
  }

  lap("shop found");
  const customer = await getOrCreateCustomer(shop.id, msg.from, msg.name);
  const result = await handleCustomerMessage({ shop: shop as Shop, customer, text: msg.text, waMessageId: msg.waMessageId });
  lap("reply ready");
  if (!result) return;
  if (result.cta) {
    try {
      await sendWhatsAppCta(shop, msg.from, result.cta);
    } catch (e) {
      // e.g. the photo couldn't be loaded: try without it, then plain text with the link.
      console.warn("[webhook] button message failed:", (e as Error).message);
      try {
        if (!result.cta.image) throw e;
        await sendWhatsAppCta(shop, msg.from, { ...result.cta, image: null });
      } catch {
        await sendWhatsAppText(shop, msg.from, result.reply);
      }
    }
    lap("sent to WhatsApp");
    return;
  }
  const withMenu = result.options.length > 0 && result.photos.length === 0;
  if (withMenu) {
    try {
      await sendWhatsAppMenu(shop, msg.from, result.reply, result.options);
    } catch (e) {
      console.warn("[webhook] menu not sent, sending text:", (e as Error).message);
      await sendWhatsAppText(shop, msg.from, result.reply);
    }
  } else {
    await sendWhatsAppText(shop, msg.from, result.reply);
  }
  for (const photo of result.photos) {
    try {
      await sendWhatsAppImage(shop, msg.from, photo.url, photo.caption);
    } catch (e) {
      console.warn("[webhook] photo not sent:", (e as Error).message);
    }
  }
  // Photos went out after the text: put the menu last so it stays at the bottom.
  if (result.options.length > 0 && !withMenu) {
    await sendWhatsAppMenu(shop, msg.from, "Anything else? 👇", result.options).catch(() => {});
  }
  lap("sent to WhatsApp");
}
