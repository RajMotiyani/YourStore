"use server";

import { redirect } from "next/navigation";
import { getOwnerShop } from "@/lib/shop";
import { sendTestMessage } from "@/app/dashboard/actions";
import { saveCart, type CartLine } from "@/lib/cartCode";

/** Owner testing before WhatsApp is connected: send the cart to Test the bot. */
export async function sendToTestChat(shopId: string, text: string) {
  const { shop } = await getOwnerShop();
  if (shop.id !== shopId) throw new Error("Log in as this shop's owner to test orders.");
  const f = new FormData();
  f.set("text", text);
  await sendTestMessage(f);
  redirect("/dashboard/test-chat");
}

/** Customer tapped "Order on WhatsApp": save the cart and get a short code to send. */
export async function createCart(shopId: string, lines: CartLine[]) {
  if (typeof shopId !== "string" || !Array.isArray(lines)) return null;
  return saveCart(shopId, lines);
}
