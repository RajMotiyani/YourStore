import { getOwnerShop } from "@/lib/shop";
import { resetTestChat, sendTestMessage } from "../actions";
import { TEST_NUMBER } from "@/lib/types";
import { TestChat } from "./form";

export default async function TestChatPage() {
  const { supabase, shop } = await getOwnerShop();
  const { data: customer } = await supabase
    .from("customers")
    .select("id")
    .eq("shop_id", shop.id)
    .eq("wa_number", TEST_NUMBER)
    .maybeSingle();
  const { data: messages } = customer
    ? await supabase.from("messages").select("id, role, body, created_at, image_url").eq("customer_id", customer.id).order("created_at")
    : { data: [] };

  return (
    <>
      <h1>Test the bot</h1>
      <p className="muted">
        Chat with your bot exactly as a customer would, without WhatsApp. It replies in the language the customer
        writes in (English, Hindi, Hinglish...). Ask prices, place an order. Test orders show up on the Orders page.
      </p>
      <TestChat messages={messages ?? []} action={sendTestMessage} />
      <form action={resetTestChat} style={{ marginTop: 8 }}>
        <button className="secondary">Start over</button>
      </form>
    </>
  );
}
