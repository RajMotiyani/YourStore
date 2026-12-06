import { availableQty, type Product, type Shop } from "./types";

/**
 * The customer menu: fixed choices the bot shows at the start of a chat (and when
 * the customer types "menu"). Answers come from the shop's settings and catalogue,
 * not from the AI, so they are always correct and instant.
 * Titles must stay within 24 characters (WhatsApp list row limit).
 */
export const MENU = {
  stock: "🛍️ See items in stock",
  track: "📦 Track my order",
  offers: "🎁 Offers",
  call: "📞 Call the shop",
  instagram: "📸 Instagram page",
} as const;
export type MenuKey = keyof typeof MENU;

/** Public shop page with photos and filters. Relative when the app URL isn't set (works in Test the bot). */
export function shopPageUrl(shop: Pick<Shop, "id">) {
  const u = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const base = u && !u.includes("your-app") ? u.replace(/\/$/, "") : "";
  return `${base}/shop/${shop.id}`;
}

export function instagramUrl(v: string) {
  const s = v.trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  const handle = s.replace(/^@/, "").replace(/^(www\.)?instagram\.com\//i, "").replace(/\/+$/, "");
  return `https://instagram.com/${handle}`;
}

/** Menu choices this shop can offer (only the ones it has filled in). */
export function menuOptions(shop: Shop): string[] {
  const keys: MenuKey[] = ["stock", "track"];
  if (shop.offers?.trim()) keys.push("offers");
  if (shop.shop_phone?.trim()) keys.push("call");
  if (shop.instagram?.trim()) keys.push("instagram");
  return keys.map((k) => MENU[k]);
}

const norm = (s: string) => s.replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trim().toLowerCase();

/** Which menu choice the customer picked, if their message is exactly one of the titles. */
export function matchMenu(text: string): MenuKey | null {
  const t = norm(text);
  for (const [k, title] of Object.entries(MENU)) if (norm(title) === t) return k as MenuKey;
  return null;
}

/** "Hi", "hello", "namaste"... A greeting mid-chat also brings the menu back. */
export const isGreeting = (text: string) =>
  /^\s*(hi+|hii+|hey+|hello+|helo|hlo|namaste|namaskar|good (morning|afternoon|evening)|ram ram|jai shree krishna|salaam|sat sri akal)\b[\s!.,🙏👋]*$/i.test(text);

/** "track", "where is my order", "mera order kahan hai"... (short messages only). */
export const isTrackRequest = (text: string) => {
  const t = text.trim().toLowerCase();
  if (t.length > 60) return false;
  return (
    /^(track|tracking|track order|my orders?|order status)[\s?.!]*$/.test(t) ||
    /\b(track|tracking|status|where|when)\b.*\b(order|parcel|package|delivery)\b/.test(t) ||
    /\b(mera|my) (order|parcel)\b.*\b(kaha|kahan|kab|where|status)\b/.test(t) ||
    /\border (kaha|kahan|kab)\b/.test(t)
  );
};

export const isMenuRequest = (text: string) => /^\s*(menu|options|main menu)\s*[.!?]*\s*$/i.test(text);

/** "See items in stock": an inviting message with a button that opens the shop page. */
export function stockInvite(shop: Shop, products: Product[]): { body: string; footer: string; label: string; url: string; image: string | null } | null {
  const live = products.filter((p) => availableQty(p) !== 0);
  if (live.length === 0) return null;
  const cats = [...new Set(live.map((p) => p.category?.trim()).filter(Boolean))].slice(0, 3);
  const list = cats.length > 1 ? `${cats.slice(0, -1).join(", ")} & ${cats[cats.length - 1]}` : cats[0];
  const what = list ? `Shop our ${list}` : `${live.length} ${live.length === 1 ? "design" : "designs"} to choose from`;
  // A generic banner for the kind of business (public/banners), not a product photo.
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? "").trim().replace(/\/+$/, "");
  const kind = ["bakery", "clothing", "grocery", "laundry", "restaurant"].includes(shop.business_type ?? "") ? shop.business_type : "other";
  const image = base && !base.includes("your-app") ? `${base}/banners/${kind}.jpg` : null;
  return {
    body: `✨ *${shop.name}* collection is ready for you!\n\n🛍️ ${what}\n📸 Real photos, prices, colours and sizes\n🛒 Pick your favourites and order in a few taps`,
    footer: "Tap the button below to start shopping",
    label: "View collection",
    url: shopPageUrl(shop),
    image,
  };
}

function stockList(shop: Shop, products: Product[]) {
  const inv = stockInvite(shop, products);
  if (!inv) return "Sorry, everything is sold out right now. Please check again soon 🙏";
  return `${inv.body}\n\n👉 ${inv.url}`;
}

export function menuAnswer(key: Exclude<MenuKey, "track">, shop: Shop, products: Product[]): string {
  switch (key) {
    case "stock":
      return stockList(shop, products);
    case "offers":
      return shop.offers.trim() ? `🎁 *Current offers*\n\n${shop.offers.trim()}` : "No special offers right now. Check again soon!";
    case "call": {
      const digits = shop.shop_phone.replace(/[^\d+]/g, "");
      const num = digits.startsWith("+") ? digits : digits.length === 10 ? `+91${digits}` : `+${digits}`;
      return `📞 Call us at ${num}${shop.hours ? `\nWe're open: ${shop.hours}` : ""}\n\nOr just keep chatting here, I can help with orders.`;
    }
    case "instagram":
      return `📸 Follow us on Instagram:\n${instagramUrl(shop.instagram)}`;
  }
}
