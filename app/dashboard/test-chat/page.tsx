import { getOwnerShop } from "@/lib/shop";
import { getT } from "@/lib/lang";
import { resetTestChat, sendTestMessage } from "../actions";
import { TEST_NUMBER } from "@/lib/types";
import { TestChat } from "./form";

export default async function TestChatPage() {
  const { supabase, shop } = await getOwnerShop();
  const { t } = await getT();
  const { data: customer } = await supabase
    .from("customers")
    .select("id")
    .eq("shop_id", shop.id)
    .eq("wa_number", TEST_NUMBER)
    .maybeSingle();
  const { data: messages } = customer
    ? await supabase.from("messages").select("*").eq("customer_id", customer.id).order("created_at")
    : { data: [] };

  return (
    <>
      <h1>{t("Test the bot")}</h1>
      <p className="muted">
        Chat with your bot exactly as a customer would, without WhatsApp. It replies in the language the customer
        writes in (English, Hindi, Hinglish...). Ask prices, place an order. Test orders show up on the Orders page.
      </p>
      <details className="card" style={{ padding: "10px 16px" }}>
        <summary style={{ cursor: "pointer", fontWeight: 600 }}>How your bot works (what customers see)</summary>
        <ul style={{ lineHeight: 1.7, marginBottom: 4 }}>
          <li>
            <b>Menu buttons</b> (See items in stock, Offers, Call the shop, Instagram) appear on the customer&apos;s first
            message, after 12 hours of no chat, when they greet (Hi, Hello, Namaste...) or type <b>menu</b>. Each reply
            with buttons tells the customer they can type <b>menu</b> any time. Offers, Call and Instagram only show once
            you fill them in Settings.
          </li>
          <li>
            <b>Language:</b> the bot replies in the customer&apos;s language and script. &quot;Hi&quot; gets English,
            &quot;price kya hai&quot; gets Hinglish, Devanagari gets Hindi.
          </li>
          <li>
            <b>Ordering:</b> the bot collects the item, colour/size, name and address, shows the total, and only after the
            customer says yes sends the UPI QR or payment link. The order is <b>not confirmed</b> until it&apos;s paid.
          </li>
          <li>
            <b>Payment:</b> with Razorpay it confirms automatically. Without it, the customer sends a screenshot and you
            click <b>Mark paid and confirm</b> on the Orders page. The customer then gets the confirmation.
          </li>
          <li>
            <b>Stock</b> goes down only when an order is paid. Items in a cart or an unpaid order don&apos;t hold stock.
            Cancelling a paid order puts the stock back. At 0, the item shows as sold out on your shop page and in the chat.
          </li>
          <li>
            <b>Shop page:</b> &quot;See items in stock&quot; sends a link to your shop page with photos, filters and a cart.
          </li>
          <li>
            <b>Human help:</b> for complaints, refunds or anything unclear, the bot hands the chat to you and pauses itself in
            that chat. Reply from the Chats page.
          </li>
          <li>
            <b>Errors:</b> if the bot can&apos;t answer (for example the free AI is busy), the customer is told the shop will
            reply soon. Here in Test the bot you also see the reason.
          </li>
        </ul>
      </details>
      <TestChat messages={messages ?? []} action={sendTestMessage} />
      <form action={resetTestChat} style={{ marginTop: 8 }}>
        <button className="secondary">Start over</button>
      </form>
    </>
  );
}
