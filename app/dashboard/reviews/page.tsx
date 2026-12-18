import { getOwnerShop } from "@/lib/shop";
import { getT } from "@/lib/lang";
import { stars, type Review } from "@/lib/reviews";
import { BusinessTabs } from "../business-tabs";
import { setReviewHidden } from "../growth-actions";

export const metadata = { title: "Reviews" };

export default async function ReviewsPage() {
  const { supabase, shop } = await getOwnerShop();
  const { t } = await getT();
  const { data, error } = await supabase
    .from("reviews")
    .select("id, order_id, rating, comment, name, hidden, created_at, orders(order_number)")
    .eq("shop_id", shop.id)
    .order("created_at", { ascending: false })
    .limit(500);
  const list = (data ?? []) as unknown as (Review & { orders: { order_number: number } | null })[];
  const shown = list.filter((r) => !r.hidden);
  const avg = shown.length ? shown.reduce((s, r) => s + r.rating, 0) / shown.length : 0;
  const count = (n: number) => shown.filter((r) => r.rating === n).length;

  return (
    <>
      <h1>{t("Business")}</h1>
      <BusinessTabs active="/dashboard/reviews" t={t} />
      {error && <p className="notice">{t("Run supabase/015_growth.sql in Supabase (SQL Editor) first.")}</p>}
      <div className="card">
        <div className="row" style={{ alignItems: "flex-start", gap: 24 }}>
          <div>
            <div style={{ fontSize: 34, fontWeight: 700 }}>{shown.length ? avg.toFixed(1) : "-"}</div>
            <div className="stars">{stars(avg)}</div>
            <div className="muted">{t("{n} reviews", { n: shown.length })}</div>
          </div>
          <div style={{ flex: 1, minWidth: 180 }}>
            {[5, 4, 3, 2, 1].map((n) => (
              <div key={n} className="row" style={{ flexWrap: "nowrap", fontSize: 13 }}>
                <span style={{ width: 22 }}>{n}★</span>
                <div style={{ flex: 1, background: "var(--line)", borderRadius: 4, height: 8 }}>
                  <div style={{ width: `${shown.length ? (count(n) / shown.length) * 100 : 0}%`, background: "#f59e0b", height: 8, borderRadius: 4 }} />
                </div>
                <span className="muted" style={{ width: 28, textAlign: "right" }}>{count(n)}</span>
              </div>
            ))}
          </div>
        </div>
        <p className="muted" style={{ marginBottom: 0 }}>
          {t("After you mark an order Delivered, the bot asks the customer to rate it. Customers can also write a review on their order page. Reviews with words appear on your shop page.")}
        </p>
      </div>

      {list.length === 0 ? (
        <p className="muted">{t("No reviews yet.")}</p>
      ) : (
        <div className="card">
          {list.map((r) => (
            <div key={r.id} className={`db-review${r.hidden ? " hidden" : ""}`}>
              <div className="row">
                <span className="stars">{stars(r.rating)}</span>
                <b>{r.name || t("Customer")}</b>
                <span className="muted">
                  {r.orders?.order_number ? `#${r.orders.order_number} · ` : ""}
                  {new Date(r.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}
                </span>
                <span className="spacer" />
                {r.hidden && <span className="pill cancelled">{t("Hidden")}</span>}
                <form action={setReviewHidden}>
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="hidden" value={r.hidden ? "0" : "1"} />
                  <button className="db-ghost">{r.hidden ? t("Show") : t("Hide")}</button>
                </form>
              </div>
              {r.comment ? <p style={{ margin: "6px 0 0", whiteSpace: "pre-wrap" }}>{r.comment}</p> : <p className="muted" style={{ margin: "6px 0 0" }}>{t("Rating only, no words.")}</p>}
            </div>
          ))}
        </div>
      )}
      <p className="muted">{t("Hide a review only if it is abusive, fake or shares private details. Hiding honest bad reviews misleads customers.")}</p>
    </>
  );
}
