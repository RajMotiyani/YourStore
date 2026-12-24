import Link from "next/link";
import { getOwnerShop } from "@/lib/shop";
import { getT } from "@/lib/lang";

export default async function ChatsPage({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const { deleted } = await searchParams;
  const { supabase, shop } = await getOwnerShop();
  const { data } = await supabase
    .from("customers")
    .select("id, name, wa_number, bot_paused, last_message_at, is_test")
    .eq("shop_id", shop.id)
    .eq("is_test", false)
    .order("last_message_at", { ascending: false, nullsFirst: false })
    .limit(100);
  const customers = data ?? [];
  const { t } = await getT();
  return (
    <>
      {deleted && <div className="notice">{t("Number deleted.")}</div>}
      <h1>{t("Chats")}</h1>
      {customers.length === 0 ? (
        <p className="muted">{t("No customer chats yet. They appear here once customers message your WhatsApp number.")}</p>
      ) : (
        <div className="db-chats">
          {customers.map((c) => (
            <Link key={c.id} href={`/dashboard/chats/${c.id}`} className="db-chatrow">
              <span className="db-avatar">{(c.name || "#").slice(0, 1).toUpperCase()}</span>
              <div className="db-chatrow-main">
                <b>{c.name || "+" + c.wa_number}</b>
                <span className="muted">+{c.wa_number}</span>
              </div>
              <div style={{ textAlign: "right" }}>
                <div className="muted">
                  {c.last_message_at
                    ? new Date(c.last_message_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })
                    : ""}
                </div>
                {c.bot_paused ? <span className="pill awaiting_payment">{t("⏸ Bot paused")}</span> : <span className="pill">{t("Bot")}</span>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
