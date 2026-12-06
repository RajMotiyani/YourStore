import Link from "next/link";
import { notFound } from "next/navigation";
import { getOwnerShop } from "@/lib/shop";
import { ownerReply, setBotPaused } from "../../actions";
import { Messages } from "../../messages";
import { inServiceWindow } from "@/lib/whatsapp";

export default async function ChatPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ warn?: string }>;
}) {
  const { id } = await params;
  const { warn } = await searchParams;
  const { supabase, shop } = await getOwnerShop();
  const { data: customer } = await supabase.from("customers").select("*").eq("id", id).eq("shop_id", shop.id).maybeSingle();
  if (!customer) notFound();
  const windowClosed = !customer.is_test && !inServiceWindow(customer.last_message_at);
  const { data: messages } = await supabase
    .from("messages")
    .select("id, role, body, created_at, image_url")
    .eq("customer_id", id)
    .order("created_at")
    .limit(300);

  return (
    <>
      {warn === "window" && (
        <div className="notice">⚠️ Not sent. This customer's last message was over 24 hours ago, and WhatsApp only allows replies within 24 hours. Ask them to message you first, or wait until they do.</div>
      )}
      {warn && warn !== "window" && <div className="notice">⚠️ Not sent: {warn.slice(0, 300)}</div>}
      <p style={{ margin: "0 0 6px" }}><Link href="/dashboard/chats">← All chats</Link></p>
      <h1>{customer.name || "+" + customer.wa_number}</h1>
      {windowClosed && !warn && (
        <p className="muted">ℹ️ Last message from this customer was over 24 hours ago, so WhatsApp won't deliver a normal reply until they message again. Order updates still reach them (they use the approved template).</p>
      )}
      <div className="row" style={{ marginBottom: 12 }}>
        <span className="muted">+{customer.wa_number}</span>
        <a className="db-icon-btn" href={`tel:+${customer.wa_number}`} title="Call">📞</a>
        <a className="db-icon-btn" href={`https://wa.me/${customer.wa_number}`} target="_blank" rel="noreferrer" title="Open in WhatsApp">💬</a>
        <span className="spacer" />
        <form action={setBotPaused}>
          <input type="hidden" name="customer_id" value={id} />
          <input type="hidden" name="paused" value={String(!customer.bot_paused)} />
          <button className="secondary">{customer.bot_paused ? "Hand back to bot" : "Take over this chat"}</button>
        </form>
      </div>
      {customer.bot_paused && <div className="notice">The bot is paused in this chat while you reply. It resumes by itself 2 minutes after your last message, or tap Hand back to bot.</div>}
      <Messages messages={messages ?? []} />
      <form action={ownerReply} className="db-reply">
        <input type="hidden" name="customer_id" value={id} />
        <input name="body" placeholder="Type a reply (pauses the bot)" autoComplete="off" />
        <button>Send</button>
      </form>
      <p className="muted">WhatsApp only lets you send free messages within 24 hours of the customer&apos;s last message.</p>
    </>
  );
}
