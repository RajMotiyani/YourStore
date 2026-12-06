import type { Shop } from "./types";

type ShopInfo = Pick<Shop, "name" | "business_type" | "city" | "hours" | "delivery_areas" | "offers">;

/** Ready-made welcome messages with the shop's own name and trade. {name} becomes the customer's first name. */
export function welcomeExamples(shop: ShopInfo): { title: string; text: string }[] {
  // {shop} is filled in with the shop's name when the message is sent, so a later name change shows up too.
  const n = "{shop}";
  const city = shop.city?.trim();
  const inCity = city ? ` in ${city}` : "";
  const hours = shop.hours?.trim() ? `\n🕙 Open: ${shop.hours.trim()}` : "";
  const deliver = shop.delivery_areas?.trim() ? `\n🚚 We deliver: ${shop.delivery_areas.trim()}` : "";

  const byType: Record<string, { title: string; text: string }[]> = {
    clothing: [
      { title: "Warm and simple", text: `Namaste {name} 🙏 Welcome to *${n}*${inCity}!\nWe have beautiful suits, kurtis and more in all sizes. Tell me what you're looking for, or see our latest collection below 👇` },
      { title: "New arrivals", text: `Hi {name}! 👗 Welcome to *${n}*.\n✨ New designs arrive every week, in many colours and sizes.\nAsk me for any colour, size or budget and I'll show you photos.${deliver}` },
      { title: "Festive", text: `Welcome to *${n}* 🌸\nShop the latest ethnic wear for every occasion: weddings, festivals and daily wear.\nType what you need (e.g. "pink suit size M") or tap Menu 👇${hours}` },
    ],
    bakery: [
      { title: "Warm and simple", text: `Hi {name}! 🎂 Welcome to *${n}*${inCity}.\nFresh cakes, pastries and cookies, baked to order. What are you celebrating?` },
      { title: "Custom cakes", text: `Welcome to *${n}* 🧁\nWe make custom cakes for birthdays, anniversaries and parties. Tell me the date, flavour and size, and I'll help you order.${hours}` },
      { title: "Short", text: `Namaste {name} 🙏 *${n}* here. Tap Menu to see today's cakes and prices 👇` },
    ],
    grocery: [
      { title: "Warm and simple", text: `Namaste {name} 🙏 Welcome to *${n}*${inCity}.\nSend me your grocery list and we'll deliver it to your door.${deliver}` },
      { title: "Quick order", text: `Hi {name}! 🛒 *${n}* here.\nJust type what you need, like "1 kg atta, 2 Amul milk", and I'll make your bill.${hours}` },
      { title: "Short", text: `Welcome to *${n}* 🛍️ Daily needs, fresh stock, fast delivery. What can I get you today?` },
    ],
    restaurant: [
      { title: "Warm and simple", text: `Hi {name}! 🍽️ Welcome to *${n}*${inCity}.\nHungry? Tap Menu to see today's dishes, or just tell me what you'd like to eat.` },
      { title: "Tiffin", text: `Namaste {name} 🙏 *${n}* here.\nHome-style tiffin and meals, made fresh every day. Order for today or plan your week.${hours}` },
      { title: "Short", text: `Welcome to *${n}* 😋 What would you like to order today?${deliver}` },
    ],
    laundry: [
      { title: "Warm and simple", text: `Hi {name}! 👕 Welcome to *${n}*${inCity}.\nWash, iron and dry cleaning with free pickup and drop. What can we clean for you?` },
      { title: "Pickup", text: `Namaste {name} 🙏 *${n}* here.\nTell me what clothes you have and a pickup time, and we'll collect them from your door.${hours}` },
      { title: "Short", text: `Welcome to *${n}* ✨ Fresh, clean clothes without the hassle. Tap Menu to see our prices 👇` },
    ],
  };
  const generic = [
    { title: "Warm and simple", text: `Hi {name}! 👋 Welcome to *${n}*${inCity}.\nHow can I help you today? Ask me about any product, price or delivery.` },
    { title: "Friendly", text: `Namaste {name} 🙏 Thank you for messaging *${n}*!\nTap Menu to see what's in stock, or type your question.${hours}` },
    { title: "Short", text: `Welcome to *${n}* 😊 What are you looking for today?${deliver}` },
  ];
  const list = byType[shop.business_type ?? ""] ?? generic;
  if (shop.offers?.trim()) list.push({ title: "With your offer", text: `Hi {name}! 🎉 Welcome to *${n}*.\n🎁 ${shop.offers.trim().split("\n")[0]}\nTap Menu to see what's in stock 👇` });
  return list;
}

/** The shop's real name, or "" while it is still the default. */
export function realShopName(name: string | null | undefined) {
  const n = (name ?? "").trim();
  return n && n !== "My Shop" ? n : "";
}

/** Put the shop's name into a welcome text: {shop}, and old texts saved with the default "My Shop". */
export function fillShop(text: string, shopName: string | null | undefined) {
  const n = realShopName(shopName) || "our shop";
  return text.replace(/\{shop\}/gi, n).replace(/\bMy Shop\b/g, n);
}

/** The welcome text for one customer. */
export function renderWelcome(text: string, customerName: string | null | undefined, shopName?: string | null) {
  const first = (customerName ?? "").trim().split(/\s+/)[0] ?? "";
  return fillShop(text, shopName)
    .replace(/\{name\}/gi, first)
    .replace(/ +([!,.?])/g, "$1") // "Hi !" -> "Hi!" when there is no name
    .replace(/ {2,}/g, " ")
    .trim();
}
