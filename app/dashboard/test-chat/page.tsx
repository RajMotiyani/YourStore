import { getOwnerShop } from "@/lib/shop";
import { resetTestChat, sendTestMessage } from "../actions";
import { Messages } from "../messages";
import { TEST_NUMBER } from "@/lib/types";
import { TestChatForm } from "./form";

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
        Chat with your bot exactly as a customer would, without WhatsApp. Try Hindi or Hinglish, ask prices, place an
        order. Test orders show up on the Orders page.
      </p>
      <Messages messages={messages ?? []} />
      <TestChatForm action={sendTestMessage} />
      <form action={resetTestChat} style={{ marginTop: 8 }}>
        <button className="secondary">Start over</button>
      </form>
    </>
  );
}
