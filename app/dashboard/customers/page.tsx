import Link from "next/link";
import { getOwnerShop } from "@/lib/shop";
import { getT } from "@/lib/lang";
import { rupees } from "@/lib/types";
import { customerList } from "@/lib/customers";
import { BusinessTabs } from "../business-tabs";

export const metadata = { title: "Customers" };

const SORTS = [
  { id: "spent", label: "Top spenders" },
  { id: "recent", label: "Recent orders" },
  { id: "new", label: "Newest chats" },
] as const;
const date = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) : "-");

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; sort?: string }> }) {
  const { q = "", sort = "spent" } = await searchParams;
  const { supabase, shop } = await getOwnerShop();
  const { t } = await getT();
  const all = await customerList(supabase, shop.id);
  const needle = q.trim().toLowerCase();
  const list = all
    .filter((c) => !needle || c.name.toLowerCase().includes(needle) || c.wa_number.includes(needle.replace(/\D/g, "") || "~"))
    .sort((a, b) =>
      sort === "recent" ? (b.lastOrder ?? "").localeCompare(a.lastOrder ?? "")
      : sort === "new" ? b.created_at.localeCompare(a.created_at)
      : b.spent - a.spent || b.orders - a.orders
    );
  const buyers = all.filter((c) => c.orders > 0);
  const repeat = buyers.filter((c) => c.orders > 1).length;

  return (
    <>
      <h1>{t("Business")}</h1>
      <BusinessTabs active="/dashboard/customers" t={t} />
      <div className="db-stats">
        <div className="db-stat main"><span>{t("Bought again")}</span><b>{repeat}</b></div>
        <div className="db-stat"><span>{t("Bought at least once")}</span><b>{buyers.length}</b></div>
        <div className="db-stat"><span>{t("People who chatted")}</span><b>{all.length}</b></div>
      </div>
      <form className="row" style={{ marginBottom: 8 }}>
        <input name="q" defaultValue={q} placeholder={t("Search name or number")} style={{ flex: 1, minWidth: 0 }} />
        <input type="hidden" name="sort" value={sort} />
        <button className="secondary">{t("Search")}</button>
      </form>
      <nav className="db-chips">
        {SORTS.map((s) => (
          <Link key={s.id} href={`/dashboard/customers?sort=${s.id}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={`db-chip${s.id === sort ? " on" : ""}`}>{t(s.label)}</Link>
        ))}
      </nav>
      {list.length === 0 ? (
        <p className="muted">{all.length ? t("No customer matches your search.") : t("No customers yet. They appear here after they message your WhatsApp number.")}</p>
      ) : (
        <div className="card db-scroll" style={{ padding: 8 }}>
          <table className="db-table">
            <thead>
              <tr><th>{t("Customer")}</th><th className="r">{t("Orders")}</th><th className="r">{t("Spent")}</th><th>{t("Last order")}</th></tr>
            </thead>
            <tbody>
              {list.slice(0, 300).map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link href={`/dashboard/chats/${c.id}`}><b>{c.name || t("Customer")}</b></Link>
                    <div className="muted">+{c.wa_number}{c.opted_in ? "" : ` · ${t("no offers")}`}</div>
                  </td>
                  <td className="r">{c.orders}</td>
                  <td className="r">{rupees(Math.round(c.spent))}</td>
                  <td>{date(c.lastOrder)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <a className="btn" href="/dashboard/customers/export">⬇️ {t("Download for Excel")}</a>
      <p className="muted">{t("Only paid orders are counted. \"No offers\" means the customer typed STOP, so don't send them offers.")}</p>
    </>
  );
}
