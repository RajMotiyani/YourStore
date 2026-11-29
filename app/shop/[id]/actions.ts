"use server";

import { redirect } from "next/navigation";
import { getOwnerShop } from "@/lib/shop";
import { sendTestMessage } from "@/app/dashboard/actions";

/** Owner testing before WhatsApp is connected: send the cart to Test the bot. */
export async function sendToTestChat(shopId: string, text: string) {
  const { shop } = await getOwnerShop();
  if (shop.id !== shopId) throw new Error("Log in as this shop's owner to test orders.");
  const f = new FormData();
  f.set("text", text);
  await sendTestMessage(f);
  redirect("/dashboard/test-chat");
}
