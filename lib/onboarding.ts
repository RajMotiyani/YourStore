import { isUpiId } from "./payments";
import type { Shop } from "./types";

export type SetupStep = { id: string; label: string; hint: string; vars?: Record<string, number>; href: string; done: boolean; optional?: boolean };

/** The "Get started" checklist. Each step ticks itself off from the shop's real data. */
export function setupSteps(shop: Shop, productCount: number, triedBot: boolean): SetupStep[] {
  return [
    {
      id: "details",
      label: "Add your shop details",
      hint: "Shop name, type of shop, city and opening hours.",
      href: "/dashboard/settings",
      done: !!shop.business_type && !!shop.name?.trim() && shop.name.trim() !== "My Shop",
    },
    {
      id: "upi",
      label: "Add your UPI ID for payments",
      hint: "Customers pay you directly by UPI. No fees.",
      href: "/dashboard/settings",
      done: isUpiId(shop.upi_id) || !!shop.upi_qr_url,
    },
    {
      id: "products",
      label: "Add at least 3 products",
      hint: "With photos, prices and sizes or options. {n} of 3 added.",
      vars: { n: Math.min(productCount, 3) },
      href: "/dashboard/products",
      done: productCount >= 3,
    },
    {
      id: "welcome",
      label: "Write your welcome message",
      hint: "What customers see when they say Hi. Pick a ready-made one.",
      href: "/dashboard/settings#welcome",
      done: !!shop.welcome_message?.trim(),
    },
    {
      id: "try",
      label: "Try your bot like a customer",
      hint: "Say Hi, ask for a product and place a test order.",
      href: "/dashboard/test-chat",
      done: triedBot,
    },
    {
      id: "whatsapp",
      label: "Connect WhatsApp",
      hint: "So customers can chat with your bot on WhatsApp.",
      href: "/dashboard/settings",
      done: !!shop.wa_phone_number_id,
      optional: true,
    },
  ];
}
