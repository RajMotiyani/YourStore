import "server-only";
import crypto from "crypto";
import type { Shop } from "./types";

const GRAPH = () => `https://graph.facebook.com/${process.env.GRAPH_API_VERSION || "v23.0"}`;

/** Send a plain text WhatsApp message from the shop's number. */
export async function sendWhatsAppText(shop: Pick<Shop, "wa_phone_number_id" | "wa_access_token">, to: string, body: string) {
  const token = shop.wa_access_token || process.env.WHATSAPP_ACCESS_TOKEN;
  if (!shop.wa_phone_number_id || !token) {
    throw new Error("WhatsApp is not connected for this shop (missing phone number ID or token).");
  }
  const res = await fetch(`${GRAPH()}/${shop.wa_phone_number_id}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "text",
      text: { body: body.slice(0, 4000), preview_url: true },
    }),
  });
  if (!res.ok) {
    throw new Error(`WhatsApp send failed (${res.status}): ${await res.text()}`);
  }
  return res.json();
}

/**
 * Send text with a tappable menu (WhatsApp "list" message). When the customer
 * taps a row, its title comes back to us as a normal text message.
 */
export async function sendWhatsAppMenu(
  shop: Pick<Shop, "wa_phone_number_id" | "wa_access_token">,
  to: string,
  body: string,
  options: string[]
) {
  const token = shop.wa_access_token || process.env.WHATSAPP_ACCESS_TOKEN;
  if (!shop.wa_phone_number_id || !token) throw new Error("WhatsApp is not connected for this shop.");
  const res = await fetch(`${GRAPH()}/${shop.wa_phone_number_id}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "interactive",
      interactive: {
        type: "list",
        body: { text: body.slice(0, 4096) },
        action: {
          button: "Menu",
          sections: [{ title: "Options", rows: options.slice(0, 10).map((t, i) => ({ id: `menu_${i}`, title: t.slice(0, 24) })) }],
        },
      },
    }),
  });
  if (!res.ok) throw new Error(`WhatsApp menu send failed (${res.status}): ${await res.text()}`);
  return res.json();
}

/** Send a photo (public URL) with an optional caption. */
export async function sendWhatsAppImage(
  shop: Pick<Shop, "wa_phone_number_id" | "wa_access_token">,
  to: string,
  link: string,
  caption = ""
) {
  const token = shop.wa_access_token || process.env.WHATSAPP_ACCESS_TOKEN;
  if (!shop.wa_phone_number_id || !token) throw new Error("WhatsApp is not connected for this shop.");
  const res = await fetch(`${GRAPH()}/${shop.wa_phone_number_id}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "image",
      image: { link, caption: caption.slice(0, 1000) },
    }),
  });
  if (!res.ok) throw new Error(`WhatsApp image send failed (${res.status}): ${await res.text()}`);
  return res.json();
}

/** Check the X-Hub-Signature-256 header so only Meta can call our webhook. */
export function verifyMetaSignature(rawBody: string, header: string | null): boolean {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) return true; // Not configured yet (local testing). Set it before going live.
  if (!header?.startsWith("sha256=")) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const given = header.slice("sha256=".length);
  return given.length === expected.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

export type IncomingMessage = {
  phoneNumberId: string;
  from: string;
  waMessageId: string;
  name: string;
  text: string | null; // null when the message is not text (image, voice, sticker...)
  sentAt: number; // unix seconds when the customer sent it (from Meta)
};

/** Pull the customer messages out of Meta's nested webhook payload. */
export function parseIncoming(payload: any): IncomingMessage[] {
  const out: IncomingMessage[] = [];
  for (const entry of payload?.entry ?? []) {
    for (const change of entry?.changes ?? []) {
      const value = change?.value;
      const phoneNumberId = value?.metadata?.phone_number_id;
      for (const m of value?.messages ?? []) {
        const contact = (value.contacts ?? []).find((c: any) => c.wa_id === m.from);
        let text: string | null = null;
        if (m.type === "text") text = m.text?.body ?? null;
        else if (m.type === "button") text = m.button?.text ?? null;
        else if (m.type === "interactive")
          text = m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? null;
        out.push({
          phoneNumberId,
          from: m.from,
          waMessageId: m.id,
          name: contact?.profile?.name ?? "",
          text,
          sentAt: Number(m.timestamp) || 0,
        });
      }
    }
  }
  return out;
}
