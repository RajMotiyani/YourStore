import crypto from "node:crypto";

// Meta "Embedded Signup": the shop owner logs in with Facebook inside our dashboard and
// picks their WhatsApp number. With the WhatsApp Business app option ("coexistence")
// they keep using the app on the same number, and the bot answers through the API.

const GRAPH = () => `https://graph.facebook.com/${process.env.GRAPH_API_VERSION || "v23.0"}`;

export const signupConfig = () => ({
  appId: (process.env.NEXT_PUBLIC_META_APP_ID || "").trim(),
  configId: (process.env.NEXT_PUBLIC_META_SIGNUP_CONFIG_ID || "").trim(),
});

class MetaError extends Error {}

async function graph(path: string, token: string, init?: RequestInit) {
  const res = await fetch(`${GRAPH()}/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
    signal: AbortSignal.timeout(15000),
  });
  const j = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) throw new MetaError(j?.error?.error_user_msg || j?.error?.message || `Meta error ${res.status}`);
  return j;
}

/** Swap the one-time code from the Facebook popup for a long-lived business token. */
async function exchangeCode(code: string): Promise<string> {
  const { appId } = signupConfig();
  const secret = (process.env.WHATSAPP_APP_SECRET ?? "").split(",")[0].trim();
  if (!appId || !secret) throw new MetaError("The app is missing NEXT_PUBLIC_META_APP_ID or WHATSAPP_APP_SECRET in Vercel.");
  const url = new URL(`${GRAPH()}/oauth/access_token`);
  url.searchParams.set("client_id", appId);
  url.searchParams.set("client_secret", secret);
  url.searchParams.set("code", code);
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  const j = (await res.json().catch(() => ({}))) as any;
  if (!res.ok || !j.access_token) throw new MetaError(j?.error?.message || "Facebook login code could not be used. Please try again.");
  return j.access_token as string;
}

export type ConnectResult = { phoneNumberId: string; token: string; displayNumber: string; wabaId: string };

/**
 * Finish the setup after the owner completes the Facebook popup:
 * get a token, find the number, point its messages at our webhook.
 */
export async function finishSignup(opts: {
  code: string;
  wabaId: string;
  phoneNumberId?: string;
  /** true when the owner kept the WhatsApp Business app on the number (coexistence). */
  businessApp: boolean;
}): Promise<ConnectResult> {
  if (!/^\d+$/.test(opts.wabaId)) throw new MetaError("Meta did not send the WhatsApp account. Please try again.");
  const token = await exchangeCode(opts.code);

  let phoneNumberId = opts.phoneNumberId && /^\d+$/.test(opts.phoneNumberId) ? opts.phoneNumberId : "";
  if (!phoneNumberId) {
    const list = await graph(`${opts.wabaId}/phone_numbers?fields=id,display_phone_number`, token);
    phoneNumberId = list?.data?.[0]?.id ?? "";
    if (!phoneNumberId) throw new MetaError("No phone number was found on this WhatsApp account.");
  }

  // Send this account's customer messages to our webhook.
  await graph(`${opts.wabaId}/subscribed_apps`, token, { method: "POST" });

  if (opts.businessApp) {
    // Coexistence: the number already works in the WhatsApp Business app, so no
    // registration. Ask Meta to share the app's contacts so chats line up (best effort).
    await graph(`${phoneNumberId}/smb_app_data`, token, {
      method: "POST",
      body: JSON.stringify({ messaging_product: "whatsapp", sync_type: "smb_app_state_sync" }),
    }).catch((e) => console.warn("[connect] contact sync skipped:", (e as Error).message));
  } else {
    // A fresh number used only by the bot must be registered once.
    const pin = String(crypto.randomInt(100000, 1000000));
    await graph(`${phoneNumberId}/register`, token, {
      method: "POST",
      body: JSON.stringify({ messaging_product: "whatsapp", pin }),
    }).catch((e) => {
      // Already registered numbers say so; anything else is a real problem.
      if (!/already|registered/i.test((e as Error).message)) throw e;
    });
  }

  const info = await graph(`${phoneNumberId}?fields=display_phone_number`, token).catch(() => ({}));
  const displayNumber = String(info?.display_phone_number ?? "").replace(/\D/g, "");
  return { phoneNumberId, token, displayNumber, wabaId: opts.wabaId };
}

export const isMetaError = (e: unknown): e is Error => e instanceof MetaError;
