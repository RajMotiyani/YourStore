import { availableQty, rupees, stockLabel, type Product, type Shop } from "./types";

/**
 * The customer menu: fixed choices the bot shows at the start of a chat (and when
 * the customer types "menu"). Answers come from the shop's settings and catalogue,
 * not from the AI, so they are always correct and instant.
 * Titles must stay within 24 characters (WhatsApp list row limit).
 */
export const MENU = {
  stock: "🛍️ See items in stock",
  offers: "🎁 Offers",
  call: "📞 Call the shop",
  instagram: "📸 Instagram page",
} as const;
export type MenuKey = keyof typeof MENU;

export function instagramUrl(v: string) {
  const s = v.trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  const handle = s.replace(/^@/, "").replace(/^(www\.)?instagram\.com\//i, "").replace(/\/+$/, "");
  return `https://instagram.com/${handle}`;
}

/** Menu choices this shop can offer (only the ones it has filled in). */
export function menuOptions(shop: Shop): string[] {
  const keys: MenuKey[] = ["stock"];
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

export const isMenuRequest = (text: string) => /^\s*(menu|options|main menu)\s*[.!?]*\s*$/i.test(text);

function stockList(products: Product[]) {
  const live = products.filter((p) => availableQty(p) !== 0);
  if (live.length === 0) return "Sorry, everything is sold out right now. Please check again soon 🙏";
  const groups = new Map<string, string[]>();
  for (const p of live.slice(0, 40)) {
    const opts = (p.variants ?? [])
      .filter((v) => availableQty(p, v.name) !== 0)
      .map((v) => v.name)
      .join(", ");
    const left = stockLabel(availableQty(p));
    const line = `• *${p.name}*: ${rupees(p.price)}${p.unit ? ` ${p.unit}` : ""}${opts ? ` (${opts})` : ""}${left ? `, ${left}` : ""}`;
    const cat = p.category?.trim() || "";
    groups.set(cat, [...(groups.get(cat) ?? []), line]);
  }
  const body = [...groups.entries()]
    .map(([cat, lines]) => (cat ? `*${cat}*\n${lines.join("\n")}` : lines.join("\n")))
    .join("\n\n");
  const more = live.length > 40 ? `\n\n…and ${live.length - 40} more. Ask me for anything specific.` : "";
  return `Here's what's in stock now:\n\n${body}${more}\n\nTell me which one you like and I can send a photo or take your order.`;
}

export function menuAnswer(key: MenuKey, shop: Shop, products: Product[]): string {
  switch (key) {
    case "stock":
      return stockList(products);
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
