import Link from "next/link";
import { getOwnerShop } from "@/lib/shop";
import { getT } from "@/lib/lang";
import { rupees } from "@/lib/types";
import { RANGES, asRange, rangeBounds, summarise, type ReportOrder } from "@/lib/reports";
import { BusinessTabs } from "../business-tabs";
import { UsageCard } from "../usage-card";
import { monthUsage } from "@/lib/usage";

export const metadata = { title: "Sales report" };

const inr = (n: number) => rupees(Math.round(n));
const short = (ymd: string) => new Date(`${ymd}T12:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const range = asRange((await searchParams).range);
  const { supabase, shop } = await getOwnerShop();
  const { t } = await getT();
  const { from, to } = rangeBounds(range);
  // All orders are needed to know who is a returning customer; 5000 covers a small shop's history.
  const usageP = monthUsage(supabase, shop.id);
  const { data } = await supabase
    .from("orders")
    .select("id, order_number, status, items, subtotal, discount, discount_code, delivery_fee, total, delivery, paid_at, created_at, customer_id, customers(name, wa_number, is_test)")
    .eq("shop_id", shop.id)
    .order("created_at", { ascending: false })
    .limit(5000);
  const r = summarise((data ?? []) as unknown as ReportOrder[], from, to);
  const max = Math.max(1, ...r.days.map((d) => d.total));
  const usage = await usageP;

  return (
    <>
      <h1>{t("Business")}</h1>
      <BusinessTabs active="/dashboard/reports" t={t} />
      <UsageCard u={usage} t={t} />
      <nav className="db-chips">
        {RANGES.map((x) => (
          <Link key={x.id} href={`/dashboard/reports?range=${x.id}`} className={`db-chip${x.id === range ? " on" : ""}`}>{t(x.label)}</Link>
        ))}
      </nav>

      <div className="db-stats db-stats-wide">
        <div className="db-stat main"><span>{t("Sales")}</span><b>{inr(r.sales)}</b></div>
        <div className="db-stat"><span>{t("Paid orders")}</span><b>{r.orders}</b></div>
        <div className="db-stat"><span>{t("Average order")}</span><b>{inr(r.avg)}</b></div>
        <div className="db-stat"><span>{t("Items sold")}</span><b>{r.items}</b></div>
        <div className="db-stat"><span>{t("Customers")}</span><b>{r.buyers}</b></div>
        <div className="db-stat"><span>{t("Returning customers")}</span><b>{r.returning}</b></div>
        <div className="db-stat"><span>{t("Waiting for payment")}</span><b>{inr(r.pending.total)}</b></div>
      </div>
      <p className="muted">
        {t("Cancelled: {n}", { n: r.cancelled })}
        {r.discounts > 0 ? ` · ${t("Discounts given: {amount}", { amount: inr(r.discounts) })}` : ""}
      </p>

      {r.days.length > 1 && (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>{t("Sales by day")}</h2>
          <div className="db-bars" role="img" aria-label={t("Sales by day")}>
            {r.days.map((d) => <div key={d.day} style={{ height: `${(d.total / max) * 100}%` }} title={`${short(d.day)}: ${inr(d.total)}`} />)}
          </div>
          <div className="db-bars-x"><span>{short(r.days[0].day)}</span><span>{short(r.days[r.days.length - 1].day)}</span></div>
        </div>
      )}

      <div className="card">
        <div className="row"><h2 style={{ margin: 0 }}>{t("Best sellers")}</h2><span className="spacer" /><Link href={`/dashboard/insights?range=${range === "90d" ? "90d" : range === "7d" ? "7d" : "30d"}`}>{t("See all →")}</Link></div>
        {r.top.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>{t("No paid orders in this period yet.")}</p>
        ) : (
          <div className="db-scroll">
            <table className="db-table">
              <thead><tr><th>{t("Product")}</th><th className="r">{t("Qty")}</th><th className="r">{t("Sales")}</th></tr></thead>
              <tbody>{r.top.map((p, i) => <tr key={i}><td>{p.name}</td><td className="r">{p.qty}</td><td className="r">{inr(p.total)}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </div>

      <a className="btn" href={`/dashboard/reports/export?range=${range}`}>⬇️ {t("Download for Excel")}</a>
      <p className="muted">{t("A sale is counted on the day it was paid. Test orders are not counted.")}</p>
    </>
  );
}
