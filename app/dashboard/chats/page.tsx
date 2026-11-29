import Link from "next/link";
import { getOwnerShop } from "@/lib/shop";

export default async function ChatsPage() {
  const { supabase, shop } = await getOwnerShop();
  const { data } = await supabase
    .from("customers")
    .select("id, name, wa_number, bot_paused, last_message_at, is_test")
    .eq("shop_id", shop.id)
    .eq("is_test", false)
    .order("last_message_at", { ascending: false, nullsFirst: false })
    .limit(100);
  const customers = data ?? [];
  return (
    <>
      <h1>Chats</h1>
      {customers.length === 0 ? (
        <p className="muted">No customer chats yet. They appear here once customers message your WhatsApp number.</p>
      ) : (
        <table>
          <thead><tr><th>Customer</th><th>Last message</th><th>Bot</th></tr></thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id}>
                <td><Link href={`/dashboard/chats/${c.id}`}>{c.name || "+" + c.wa_number}</Link><div className="muted">+{c.wa_number}</div></td>
                <td>{c.last_message_at ? new Date(c.last_message_at).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" }) : ""}</td>
                <td>{c.bot_paused ? <span className="pill awaiting_payment">You are handling it</span> : <span className="pill">Bot active</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
