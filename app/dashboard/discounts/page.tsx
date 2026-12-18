import { getOwnerShop } from "@/lib/shop";
import { getT } from "@/lib/lang";
import { codeState, describeCode, type DiscountCode } from "@/lib/discounts";
import { rupees } from "@/lib/types";
import { BusinessTabs, Flash } from "../business-tabs";
import { deleteDiscount, saveDiscount, toggleDiscount } from "../growth-actions";

export const metadata = { title: "Discount codes" };

export default async function DiscountsPage({ searchParams }: { searchParams: Promise<{ ok?: string; warn?: string }> }) {
  const { ok, warn } = await searchParams;
  const { supabase, shop } = await getOwnerShop();
  const { t } = await getT();
  const [{ data, error }, { data: orders }] = await Promise.all([
    supabase.from("discount_codes").select("*").eq("shop_id", shop.id).order("created_at", { ascending: false }),
    supabase.from("orders").select("discount, discount_code, status").eq("shop_id", shop.id).not("discount_code", "is", null).limit(2000),
  ]);
  const codes = (data ?? []) as DiscountCode[];
  // Money given away per code, on paid orders.
  const given = new Map<string, number>();
  for (const o of (orders ?? []) as { discount: number; discount_code: string; status: string }[])
    if (!["awaiting_payment", "cancelled"].includes(o.status)) given.set(o.discount_code, (given.get(o.discount_code) ?? 0) + Number(o.discount));
  const stateLabel = { active: t("Active"), paused: t("Paused"), expired: t("Expired"), "used up": t("Used up") };
  const stateClass = { active: "paid", paused: "awaiting_payment", expired: "cancelled", "used up": "cancelled" };

  return (
    <>
      <h1>{t("Discount codes")}</h1>
      <BusinessTabs active="/dashboard/discounts" t={t} />
      <Flash ok={ok} warn={warn} />
      {error && <p className="notice">{t("Run supabase/015_growth.sql in Supabase (SQL Editor) first.")}</p>}

      <div className="card">
        <h2 style={{ marginTop: 0 }}>{t("New code")}</h2>
        <form action={saveDiscount}>
          <div className="grid">
            <div className="field">
              <label>{t("Code")}</label>
              <input name="code" required placeholder="DIWALI10" maxLength={20} style={{ textTransform: "uppercase" }} autoComplete="off" />
            </div>
            <div className="field">
              <label>{t("Discount")}</label>
              <div className="row" style={{ flexWrap: "nowrap" }}>
                <input name="value" type="number" min="1" step="1" required placeholder="10" style={{ flex: 1, minWidth: 0 }} />
                <select name="kind" defaultValue="percent" style={{ width: "auto" }}>
                  <option value="percent">% {t("off")}</option>
                  <option value="flat">₹ {t("off")}</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label>{t("Minimum order (₹, optional)")}</label>
              <input name="min_order" type="number" min="0" step="1" placeholder="0" />
            </div>
            <div className="field">
              <label>{t("Last day (optional)")}</label>
              <input name="expires_on" type="date" />
            </div>
            <div className="field">
              <label>{t("How many times it can be used (optional)")}</label>
              <input name="max_uses" type="number" min="1" step="1" placeholder={t("No limit")} />
            </div>
          </div>
          <button>{t("Create code")}</button>
        </form>
        <p className="muted" style={{ marginBottom: 0 }}>
          {t("Customers type the code in WhatsApp (or on your shop page) and the bot takes it off the total. A use is counted when the order is paid. Tip: mention the code in Settings → Current offers.")}
        </p>
      </div>

      {codes.length === 0 ? (
        <p className="muted">{t("No codes yet.")}</p>
      ) : (
        codes.map((c) => {
          const st = codeState(c);
          return (
            <div key={c.id} className="card db-code">
              <div className="row">
                <b className="db-code-name">{c.code}</b>
                <span className={`pill ${stateClass[st]}`}>{stateLabel[st]}</span>
                <span className="spacer" />
                <span className="muted">
                  {c.used_count === 1 ? t("Used once") : t("Used {n} times", { n: c.used_count })}{c.max_uses ? ` / ${c.max_uses}` : ""}
                  {given.get(c.code) ? ` · ${t("{amount} given", { amount: rupees(given.get(c.code)!) })}` : ""}
                </span>
              </div>
              <p style={{ margin: "6px 0 10px" }}>{describeCode(c)}</p>
              <div className="row">
                {(st === "active" || st === "paused") && (
                  <form action={toggleDiscount}>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="active" value={c.active ? "0" : "1"} />
                    <button className="secondary">{c.active ? t("Pause") : t("Turn on")}</button>
                  </form>
                )}
                <form action={deleteDiscount}>
                  <input type="hidden" name="id" value={c.id} />
                  <button className="db-ghost">{t("Delete")}</button>
                </form>
              </div>
            </div>
          );
        })
      )}
    </>
  );
}
