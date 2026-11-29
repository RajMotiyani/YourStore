import { notFound } from "next/navigation";
import { getOwnerShop } from "@/lib/shop";
import { ownerReply, setBotPaused } from "../../actions";
import { Messages } from "../../messages";

export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, shop } = await getOwnerShop();
  const { data: customer } = await supabase.from("customers").select("*").eq("id", id).eq("shop_id", shop.id).maybeSingle();
  if (!customer) notFound();
  const { data: messages } = await supabase
    .from("messages")
    .select("id, role, body, created_at, image_url")
    .eq("customer_id", id)
    .order("created_at")
    .limit(300);

  return (
    <>
      <h1>{customer.name || "+" + customer.wa_number}</h1>
      <div className="row" style={{ marginBottom: 12 }}>
        <span className="muted">+{customer.wa_number}</span>
        <span className="spacer" />
        <form action={setBotPaused}>
          <input type="hidden" name="customer_id" value={id} />
          <input type="hidden" name="paused" value={String(!customer.bot_paused)} />
          <button className="secondary">{customer.bot_paused ? "Hand back to bot" : "Take over this chat"}</button>
        </form>
      </div>
      {customer.bot_paused && <div className="notice">The bot is paused in this chat. You are replying yourself.</div>}
      <Messages messages={messages ?? []} />
      <form action={ownerReply} className="row" style={{ marginTop: 12 }}>
        <input type="hidden" name="customer_id" value={id} />
        <input name="body" placeholder="Reply as the shop owner (pauses the bot)" style={{ flex: 1 }} autoComplete="off" />
        <button>Send</button>
      </form>
      <p className="muted">WhatsApp only lets you send free messages within 24 hours of the customer&apos;s last message.</p>
    </>
  );
}
