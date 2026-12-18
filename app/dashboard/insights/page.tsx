import Link from "next/link";
import { getOwnerShop } from "@/lib/shop";
import { getT } from "@/lib/lang";
import { rupees, type Product } from "@/lib/types";
import { rangeBounds, type RangeId, type ReportOrder } from "@/lib/reports";
import { itemInsights } from "@/lib/insights";
import { BusinessTabs } from "../business-tabs";

export const metadata = { title: "Best sellers" };

const RANGES: { id: RangeId; label: string }[] = [
  { id: "7d", label: "Last 7 days" },
  { id: "30d", label: "Last 30 days" },
  { id: "90d", label: "Last 3 months" },
];
const inr = (n: number) => rupees(Math.round(n));
const SHOW = 30;

export default async function InsightsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const q = (await searchParams).range;
  const range: RangeId = RANGES.some((r) => r.id === q) ? (q as RangeId) : "30d";
  const { supabase, shop } = await getOwnerShop();
  const { t } = await getT();
  const { from, to } = rangeBounds(range);
  const [{ data: orders }, { data: products }] = await Promise.all([
    supabase
      .from("orders")
      .select("id, order_number, status, items, subtotal, discount, discount_code, delivery_fee, total, delivery, paid_at, created_at, customer_id, customers(name, wa_number, is_test)")
      .eq("shop_id", shop.id)
      .gte("created_at", new Date(from.getTime() - (to.getTime() - from.getTime()) - 30 * 86400_000).toISOString())
      .order("created_at", { ascending: false })
      .limit(5000),
    supabase.from("products").select("*").eq("shop_id", shop.id).limit(1000),
  ]);
  const r = itemInsights((orders ?? []) as unknown as ReportOrder[], (products ?? []) as Product[], from, to);
  const max = Math.max(1, ...r.items.map((i) => i.qty));
  const period = t(RANGES.find((x) => x.id === range)!.label).toLowerCase();

  return (
    <>
      <h1>{t("Business")}</h1>
      <BusinessTabs active="/dashboard/insights" t={t} />
      <nav className="db-chips">
        {RANGES.map((x) => (
          <Link key={x.id} href={`/dashboard/insights?range=${x.id}`} className={`db-chip${x.id === range ? " on" : ""}`}>{t(x.label)}</Link>
        ))}
      </nav>

      {r.items.length === 0 ? (
        <div className="card"><p className="muted" style={{ margin: 0 }}>{t("No paid orders in this period yet. Best sellers appear here once customers pay for orders.")}</p></div>
      ) : (
        <>
          {r.items[0] && (
            <div className="card db-insight-hero">
              <span className="muted">{t("Your best seller")}</span>
              <b>🏆 {r.items[0].name}</b>
              <span>
                {t("{n} sold", { n: r.items[0].qty })} · {inr(r.items[0].sales)} · {t("{p}% of your sales", { p: r.items[0].share })}
                {r.items[0].options[0] ? ` · ${t("most wanted: {o}", { o: r.items[0].options[0].name })}` : ""}
              </span>
            </div>
          )}

          {r.lowStock.length > 0 && (
            <div className="card db-insight-warn">
              <h2 style={{ marginTop: 0 }}>⚠️ {t("Selling fast, few left")}</h2>
              {r.lowStock.map((i) => (
                <div key={i.product_id} className="row" style={{ flexWrap: "nowrap" }}>
                  <span style={{ flex: 1 }}>{i.name}</span>
                  <span className="muted">{t("{n} sold", { n: i.qty })}</span>
                  <b>{i.stockLeft === 0 ? t("Sold out") : t("{n} left", { n: i.stockLeft ?? 0 })}</b>
                </div>
              ))}
              <p className="muted" style={{ marginBottom: 0 }}>{t("Order more of these soon so you don't miss sales.")}</p>
            </div>
          )}

          <div className="card">
            <h2 style={{ marginTop: 0 }}>{t("Most sold items")}</h2>
            <p className="muted" style={{ marginTop: -6 }}>{t("Ranked by pieces sold. The arrow compares with the same number of days just before.")}</p>
            <ol className="db-rank">
              {r.items.slice(0, SHOW).map((i, n) => {
                const diff = i.qty - i.prevQty;
                return (
                  <li key={i.product_id}>
                    <span className="db-rank-n">{n + 1}</span>
                    <div className="db-rank-img">{i.image ? <img src={i.image} alt="" loading="lazy" /> : <span>{i.name.slice(0, 1)}</span>}</div>
                    <div className="db-rank-body">
                      <div className="row" style={{ flexWrap: "nowrap" }}>
                        <b className="db-rank-name">{i.name}</b>
                        <span className="spacer" />
                        <b>{i.qty}</b>
                      </div>
                      <div className="db-rank-bar"><div style={{ width: `${(i.qty / max) * 100}%` }} /></div>
                      <div className="muted">
                        {inr(i.sales)} · {i.orders === 1 ? t("1 order") : t("{n} orders", { n: i.orders })}
                        {" · "}
                        {diff > 0 ? <span className="db-up">▲ {diff}</span> : diff < 0 ? <span className="db-down">▼ {-diff}</span> : <span>= {t("same")}</span>}
                      </div>
                      {i.options.length > 0 && (
                        <div className="muted">{i.options.slice(0, 5).map((o) => `${o.name} ${o.qty}`).join(" · ")}</div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
            {r.items.length > SHOW && <p className="muted">{t("And {n} more items.", { n: r.items.length - SHOW })}</p>}
          </div>

          {r.categories.length > 1 && (
            <div className="card">
              <h2 style={{ marginTop: 0 }}>{t("By category")}</h2>
              <table className="db-table">
                <thead><tr><th>{t("Category")}</th><th className="r">{t("Pieces")}</th><th className="r">{t("Sales")}</th></tr></thead>
                <tbody>{r.categories.map((c) => <tr key={c.name}><td>{c.name === "Other" ? t("Other") : c.name}</td><td className="r">{c.qty}</td><td className="r">{inr(c.sales)}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </>
      )}

      {r.notSelling.length > 0 && (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>💤 {t("Not sold {period}", { period })}</h2>
          <p className="muted" style={{ marginTop: -6 }}>{t("In stock, but no one bought them. Try a new photo, a better price, or a discount code.")}</p>
          <div className="db-sleep">
            {r.notSelling.slice(0, 40).map((p) => (
              <span key={p.id} className="db-chip">{p.name}{p.stockLeft !== null ? ` (${p.stockLeft})` : ""}</span>
            ))}
          </div>
          {r.notSelling.length > 40 && <p className="muted">{t("And {n} more items.", { n: r.notSelling.length - 40 })}</p>}
        </div>
      )}
      <p className="muted">{t("Only paid orders count. Test orders are left out.")}</p>
    </>
  );
}
