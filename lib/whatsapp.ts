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
  options: string[],
  button = "Menu"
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
      // Up to 3 short choices: tappable buttons right under the message. More: a "Menu" list.
      interactive: options.length <= 3 && body.length <= 1024 && options.every((t) => [...t].length <= 20)
        ? {
            type: "button",
            body: { text: body.slice(0, 1024) },
            action: { buttons: options.map((t, i) => ({ type: "reply", reply: { id: `opt_${i}`, title: t } })) },
          }
        : {
        type: "list",
        body: { text: body.slice(0, 4096) },
        action: {
          button: button.slice(0, 20),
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

/** Send a file (public URL), e.g. a PDF bill. */
export async function sendWhatsAppDocument(
  shop: Pick<Shop, "wa_phone_number_id" | "wa_access_token">,
  to: string,
  link: string,
  filename: string,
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
      type: "document",
      document: { link, filename, caption: caption.slice(0, 1000) },
    }),
  });
  if (!res.ok) throw new Error(`WhatsApp document send failed (${res.status}): ${await res.text()}`);
  return res.json();
}

/**
 * Check the X-Hub-Signature-256 header so only Meta can call our webhook.
 * WHATSAPP_APP_SECRET may hold several app secrets, comma-separated (one per Meta app,
 * e.g. a separate test app for each friend's shop).
 */
export function verifyMetaSignature(rawBody: string, header: string | null): boolean {
  const secrets = (process.env.WHATSAPP_APP_SECRET ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  if (!secrets.length) return true; // Not configured yet (local testing). Set it before going live.
  if (!header?.startsWith("sha256=")) return false;
  const given = Buffer.from(header.slice("sha256=".length));
  return secrets.some((secret) => {
    const expected = Buffer.from(crypto.createHmac("sha256", secret).update(rawBody).digest("hex"));
    return given.length === expected.length && crypto.timingSafeEqual(given, expected);
  });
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

/** A message the owner typed in the WhatsApp Business app on the shop's number (coexistence). */
export type OwnerEcho = { phoneNumberId: string; to: string; waMessageId: string; text: string };

/** Pull the owner's own replies (sent from their phone) out of an "smb_message_echoes" webhook. */
export function parseEchoes(payload: any): OwnerEcho[] {
  const out: OwnerEcho[] = [];
  for (const entry of payload?.entry ?? []) {
    for (const change of entry?.changes ?? []) {
      if (change?.field !== "smb_message_echoes") continue;
      const value = change.value;
      const phoneNumberId = value?.metadata?.phone_number_id;
      for (const m of value?.message_echoes ?? []) {
        if (!m?.to) continue;
        const text =
          m.type === "text" ? m.text?.body ?? "" : m.type === "image" ? `📷 Photo${m.image?.caption ? `: ${m.image.caption}` : ""}` : `(${m.type ?? "message"})`;
        out.push({ phoneNumberId, to: String(m.to), waMessageId: m.id, text });
      }
    }
  }
  return out;
}

/** Name of the Meta-approved template used for order updates outside the 24-hour window. See README. */
export const ORDER_UPDATE_TEMPLATE = process.env.WHATSAPP_ORDER_TEMPLATE || "order_update";
export const ORDER_UPDATE_TEMPLATE_LANG = process.env.WHATSAPP_ORDER_TEMPLATE_LANG || "en";

/** Template body variables can't contain new lines, tabs or 4+ spaces. */
const templateParam = (s: string) => s.replace(/[\r\n\t]+/g, " ").replace(/ {4,}/g, "   ").trim().slice(0, 900) || "-";

/** Send an approved template message (allowed any time, unlike normal messages). */
export async function sendWhatsAppTemplate(
  shop: Pick<Shop, "wa_phone_number_id" | "wa_access_token">,
  to: string,
  name: string,
  lang: string,
  params: string[]
) {
  const token = shop.wa_access_token || process.env.WHATSAPP_ACCESS_TOKEN;
  if (!shop.wa_phone_number_id || !token) throw new Error("WhatsApp is not connected for this shop.");
  const res = await fetch(`${GRAPH()}/${shop.wa_phone_number_id}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "template",
      template: {
        name,
        language: { code: lang },
        components: [{ type: "body", parameters: params.map((p) => ({ type: "text", text: templateParam(p) })) }],
      },
    }),
  });
  if (!res.ok) throw new Error(`WhatsApp template send failed (${res.status}): ${await res.text()}`);
  return res.json();
}

/** True when the customer wrote to us in the last 24 hours, so a normal message is allowed. */
export function inServiceWindow(lastMessageAt: string | null | undefined) {
  return !!lastMessageAt && Date.now() - new Date(lastMessageAt).getTime() < 23.5 * 3600_000;
}

/**
 * Order update that always tries to reach the customer:
 * inside 24h → the full normal message; outside (or if WhatsApp refuses it) →
 * the "order_update" template: "Order #{{1}}: {{2}} ... {{3}}" (order no., short status, track link).
 * Returns how it was sent.
 */
export async function sendOrderUpdate(
  shop: Pick<Shop, "wa_phone_number_id" | "wa_access_token">,
  to: string,
  opts: { lastMessageAt?: string | null; fullText: string; orderNumber: number | string; statusLine: string; trackLink: string }
): Promise<"text" | "template"> {
  if (inServiceWindow(opts.lastMessageAt)) {
    try {
      await sendWhatsAppText(shop, to, opts.fullText);
      return "text";
    } catch (e) {
      // 131047 = more than 24 hours since the customer's last message. Anything else is a real error.
      if (!/131047|re-engagement/i.test((e as Error).message)) throw e;
    }
  }
  await sendWhatsAppTemplate(shop, to, ORDER_UPDATE_TEMPLATE, ORDER_UPDATE_TEMPLATE_LANG, [
    String(opts.orderNumber),
    opts.statusLine,
    opts.trackLink,
  ]);
  return "template";
}

/** A message with one button that opens a link (WhatsApp "cta_url"), optionally with a photo on top. */
export async function sendWhatsAppCta(
  shop: Pick<Shop, "wa_phone_number_id" | "wa_access_token">,
  to: string,
  cta: { body: string; footer?: string; label: string; url: string; image?: string | null }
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
        type: "cta_url",
        ...(cta.image ? { header: { type: "image", image: { link: cta.image } } } : {}),
        body: { text: cta.body.slice(0, 1024) },
        ...(cta.footer ? { footer: { text: cta.footer.slice(0, 60) } } : {}),
        action: { name: "cta_url", parameters: { display_text: cta.label.slice(0, 20), url: cta.url } },
      },
    }),
  });
  if (!res.ok) throw new Error(`WhatsApp button send failed (${res.status}): ${await res.text()}`);
  return res.json();
}

/** The bot's own WhatsApp number (digits), read from Meta. "" if it can't be read. */
export async function fetchBotNumber(phoneNumberId: string | null | undefined, token: string | null | undefined): Promise<string> {
  token = token || process.env.WHATSAPP_ACCESS_TOKEN;
  if (!phoneNumberId || !token) return "";
  try {
    const res = await fetch(`${GRAPH()}/${phoneNumberId}?fields=display_phone_number`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return "";
    const j = (await res.json()) as { display_phone_number?: string };
    return (j.display_phone_number ?? "").replace(/\D/g, "");
  } catch {
    return "";
  }
}
