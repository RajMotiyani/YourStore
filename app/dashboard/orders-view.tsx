import Link from "next/link";
import { saveShipment, sendBillNow, setBotPaused, setOrderStatus } from "./actions";
import { ShareShop } from "./share";
import { GettingStarted } from "./getting-started";
import type { SetupStep } from "@/lib/onboarding";
import { translator, type Lang, type T } from "@/lib/i18n";
import { COURIERS, ORDER_STATUSES, STATUS_LABEL, availableQty, statusLabel, rupees, type Order, type OrderStatus, type Product } from "@/lib/types";

export type OrderRow = Order & { customers: { id: string; name: string; wa_number: string; is_test: boolean } };

/** The one obvious next step for each status. */
const NEXT: Partial<Record<OrderStatus, { to: OrderStatus; label: string; hint: string }>> = {
  awaiting_payment: { to: "paid", label: "✓ Mark paid and confirm", hint: "Check your UPI app first. This confirms the order and tells the customer." },
  paid: { to: "preparing", label: "📦 Start preparing", hint: "Tells the customer their order is being prepared." },
  preparing: { to: "out_for_delivery", label: "🛵 Out for delivery", hint: "Tells the customer it's on the way." },
  out_for_delivery: { to: "delivered", label: "🎉 Mark delivered", hint: "Tells the customer it's delivered." },
};

const FILTERS: { id: string; label: string; match: (o: OrderRow) => boolean }[] = [
  { id: "", label: "All", match: () => true },
  { id: "todo", label: "To do", match: (o) => ["awaiting_payment", "paid", "preparing", "out_for_delivery"].includes(o.status) },
  ...ORDER_STATUSES.map((s) => ({ id: s, label: STATUS_LABEL[s], match: (o: OrderRow) => o.status === s })),
];

const inr = (n: number) => rupees(Math.round(n));
const fmt = (d: string) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const istDay = (d: Date | string) => new Date(d).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" });

function greeting(t: T) {
  const h = Number(new Date().toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }));
  return t(h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening");
}

export function OrdersView({
  shop,
  lang = "en",
  orders,
  products,
  paused = [],
  steps = [],
  filter = "",
  q = "",
  saved,
  warn,
}: {
  shop: { id: string; name: string; welcome_message?: string };
  lang?: Lang;
  orders: OrderRow[];
  products: Product[];
  paused?: { id: string; name: string; wa_number: string }[];
  steps?: SetupStep[];
  filter?: string;
  q?: string;
  saved?: string;
  warn?: string;
}) {
  const t = translator(lang);
  const today = istDay(new Date());
  const weekAgo = Date.now() - 7 * 86400_000;
  const real = orders.filter((o) => !o.customers?.is_test);
  const paid = (o: OrderRow) => !!o.paid_at && o.status !== "cancelled";
  const salesToday = real.filter((o) => paid(o) && istDay(o.paid_at!) === today).reduce((s, o) => s + Number(o.total), 0);
  const salesWeek = real.filter((o) => paid(o) && new Date(o.paid_at!).getTime() > weekAgo).reduce((s, o) => s + Number(o.total), 0);
  const ordersToday = orders.filter((o) => istDay(o.created_at) === today).length;
  const count = (s: OrderStatus[]) => orders.filter((o) => s.includes(o.status)).length;
  const toPay = count(["awaiting_payment"]);
  const toPack = count(["paid"]);
  const toDeliver = count(["preparing", "out_for_delivery"]);

  const low = products
    .filter((p) => p.in_stock)
    .flatMap((p) =>
      (p.variants ?? []).length
        ? p.variants.map((v) => ({ p, label: `${p.name} (${v.name})`, qty: availableQty(p, v.name) }))
        : [{ p, label: p.name, qty: availableQty(p) }]
    )
    .filter((x) => x.qty !== null && x.qty !== undefined && Number.isFinite(x.qty) && (x.qty as number) <= 2)
    .slice(0, 6);

  const f = FILTERS.find((x) => x.id === filter) ?? FILTERS[0];
  const needle = q.trim().toLowerCase().replace(/^#/, "");
  const digits = needle.replace(/\D/g, "");
  const shown = orders.filter(f.match).filter(
    (o) =>
      !needle ||
      String(o.order_number) === needle ||
      (o.delivery?.name ?? "").toLowerCase().includes(needle) ||
      (o.customers?.name ?? "").toLowerCase().includes(needle) ||
      (digits.length >= 4 && o.customers?.wa_number?.includes(digits))
  );
  const href = (id: string) => `/dashboard${id ? `?status=${id}` : ""}`;

  return (
    <>
      {saved && <div className="notice ok">{t("✓ Settings saved.")}</div>}
      {warn && <div className="notice">⚠️ {warn}</div>}

      <div className="db-hello">
        <h1>{greeting(t)} 👋</h1>
      </div>

      {steps.length > 0 && <GettingStarted shopId={shop.id} steps={steps} />}

      <div className="db-stats">
        <div className="db-stat main"><span>{t("Sales today")}</span><b>{inr(salesToday)}</b></div>
        <div className="db-stat"><span>{t("Last 7 days")}</span><b>{inr(salesWeek)}</b></div>
        <div className="db-stat"><span>{t("New orders today")}</span><b>{ordersToday}</b></div>
      </div>

      <nav className="db-biz" aria-label={t("Business")}>
        <Link href="/dashboard/reports"><b>📊</b>{t("Sales report")}</Link>
        <Link href="/dashboard/insights"><b>🔥</b>{t("Best sellers")}</Link>
        <Link href="/dashboard/customers"><b>👥</b>{t("Customers")}</Link>
        <Link href="/dashboard/discounts"><b>🏷️</b>{t("Discount codes")}</Link>
        <Link href="/dashboard/reviews"><b>⭐</b>{t("Reviews")}</Link>
      </nav>

      {paused.length > 0 && (
        <div className="card db-paused">
          <b>{lang === "hi" ? t("⏸ Bot paused in {n} chats", { n: paused.length }) : `⏸ Bot paused in ${paused.length} chat${paused.length > 1 ? "s" : ""}`}</b>
          <div className="muted">{t("You replied or took over, so the bot is staying quiet there. It resumes by itself 2 minutes after the last reply from the shop, or tap Resume now.")}</div>
          {paused.map((c) => (
            <div key={c.id} className="row db-paused-row">
              <Link href={`/dashboard/chats/${c.id}`}>{c.name || "+" + c.wa_number}</Link>
              <span className="spacer" />
              <form action={setBotPaused}>
                <input type="hidden" name="customer_id" value={c.id} />
                <input type="hidden" name="paused" value="false" />
                <button>{t("▶ Resume bot")}</button>
              </form>
            </div>
          ))}
        </div>
      )}

      {(toPay > 0 || toPack > 0 || toDeliver > 0) && (
        <div className="db-todo">
          {toPay > 0 && <Link href={href("awaiting_payment")} className="db-todo-item warn"><b>{toPay}</b> {t("waiting for payment")}</Link>}
          {toPack > 0 && <Link href={href("paid")} className="db-todo-item"><b>{toPack}</b> {t("paid, to pack")}</Link>}
          {toDeliver > 0 && <Link href={href("todo")} className="db-todo-item"><b>{toDeliver}</b> {t("to deliver")}</Link>}
        </div>
      )}

      {low.length > 0 && (
        <div className="card db-low">
          <b>{t("⚠️ Running low")}</b>
          <ul>
            {low.map((x) => (
              <li key={x.label}>
                <Link href={`/dashboard/products?edit=${x.p.id}`}>{x.label}</Link>{" "}
                <span className={x.qty === 0 ? "error" : "muted"}>{x.qty === 0 ? t("sold out") : t("{n} left", { n: x.qty as number })}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!shop.welcome_message?.trim() && steps.length === 0 && (
        <Link href="/dashboard/settings#welcome" className="card db-nudge">
          <b>{t("👋 Write your welcome message")}</b>
          <span className="muted">{t("Choose from ready-made examples with your shop name. Customers see it when they say Hi.")}</span>
        </Link>
      )}

      <ShareShop path={`/shop/${shop.id}`} shopName={shop.name} />

      <h2>{t("Orders")}</h2>
      <form className="db-search" action="/dashboard">
        {filter && <input type="hidden" name="status" value={filter} />}
        <input name="q" defaultValue={q} placeholder={t("Search by name, phone or order #")} type="search" />
        <button className="secondary">{t("Search")}</button>
      </form>
      <div className="db-chips">
        {FILTERS.map((x) => {
          const n = orders.filter(x.match).length;
          return (
            <Link key={x.id} href={href(x.id)} className={`db-chip${x.id === f.id ? " on" : ""}`}>
              {t(x.label)}{x.id ? ` ${n}` : ""}
            </Link>
          );
        })}
      </div>

      {orders.length === 0 ? (
        <div className="card db-empty">
          <b>{t("No orders yet")}</b>
          <p className="muted">{t("Share your shop link above, or place a practice order in {test}.").split("{test}").map((p, i) => (i ? <span key={i}><Link href="/dashboard/test-chat">{t("Test bot")}</Link>{p}</span> : p))}</p>
        </div>
      ) : shown.length === 0 ? (
        <p className="muted">{t("No orders match.")} <Link href="/dashboard">{t("Show all")}</Link></p>
      ) : (
        <div className="db-orders">
          {shown.map((o) => <OrderCard key={o.id} o={o} t={t} />)}
        </div>
      )}
    </>
  );
}

function OrderCard({ o, t }: { o: OrderRow; t: T }) {
  const pickup = o.delivery?.method === "pickup";
  const next =
    pickup && o.status === "preparing"
      ? { to: "out_for_delivery" as OrderStatus, label: "🏪 Ready for pickup", hint: "Tells the customer to come and collect it." }
      : pickup && o.status === "out_for_delivery"
        ? { to: "delivered" as OrderStatus, label: "🎉 Mark collected", hint: "Customer picked it up." }
        : NEXT[o.status];
  const phone = o.customers?.is_test ? "" : o.customers?.wa_number ?? "";
  const name = o.delivery?.name || o.customers?.name || t("Customer");
  return (
    <article className={`db-order s-${o.status}`}>
      <header>
        <b>#{o.order_number}</b>
        <span className="muted">{fmt(o.created_at)}</span>
        <span className="spacer" />
        <span className={`pill ${o.status}`}>{t(statusLabel(o.status, pickup))}</span>
      </header>

      <div className="db-order-who">
        <div>
          <Link href={`/dashboard/chats/${o.customers?.id}`} className="db-order-name">{name}</Link>
          <div className="muted">{o.customers?.is_test ? t("Test order") : `+${phone}`}</div>
        </div>
        {phone && (
          <div className="row">
            <a className="db-icon-btn" href={`tel:+${phone}`} title="Call">📞</a>
            <a className="db-icon-btn" href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer" title="WhatsApp">💬</a>
          </div>
        )}
      </div>

      <ul className="db-order-items">
        {o.items.map((i, n) => (
          <li key={`${i.product_id}-${n}`}>
            <span>{i.qty} × {i.name}{i.note ? <span className="muted"> ({i.note})</span> : null}</span>
            <span>{rupees(i.price * i.qty)}</span>
          </li>
        ))}
        {Number(o.discount) > 0 && <li className="muted"><span>🏷️ {t("Discount")}{o.discount_code ? ` (${o.discount_code})` : ""}</span><span>-{rupees(Number(o.discount))}</span></li>}
        {Number(o.delivery_fee) > 0 && <li className="muted"><span>{t("Delivery")}</span><span>{rupees(o.delivery_fee)}</span></li>}
        <li className="db-order-total"><span>{t("Total")}</span><b>{rupees(o.total)}</b></li>
      </ul>

      {(o.delivery?.method === "pickup" || o.delivery?.address || o.delivery?.date || o.delivery?.notes) && (
        <div className="db-order-addr">
          {o.delivery?.method === "pickup" ? <b>{t("🏪 Pickup from shop")}</b> : <>📍 {o.delivery?.address}</>}
          {(o.delivery?.date || o.delivery?.notes) && <div className="muted">{[o.delivery?.date, o.delivery?.notes].filter(Boolean).join(" · ")}</div>}
        </div>
      )}

      {o.shipment && (o.shipment.courier || o.shipment.awb || o.shipment.link || o.shipment.receipt_url) && (
        <div className="db-ship">
          <b>🚚 {o.shipment.courier || t("Courier")}</b>
          {o.shipment.awb && <span> · {t("AWB")} <code>{o.shipment.awb}</code></span>}
          {o.shipment.link && <> · <a href={o.shipment.link} target="_blank" rel="noreferrer">{t("Courier tracking ↗")}</a></>}
          {o.shipment.receipt_url && <> · <a href={o.shipment.receipt_url} target="_blank" rel="noreferrer">{t("Receipt photo ↗")}</a></>}
        </div>
      )}

      <footer>
        {next && (
          <form action={setOrderStatus}>
            <input type="hidden" name="id" value={o.id} />
            <input type="hidden" name="status" value={next.to} />
            <button className="db-next" title={next.hint}>{t(next.label)}</button>
          </form>
        )}
        {!pickup && ["paid", "preparing", "out_for_delivery", "delivered"].includes(o.status) && (
          <details className="db-more db-ship-form" open={false}>
            <summary>{o.shipment ? t("🚚 Edit courier details") : t("🚚 Add courier details")}</summary>
            <form action={saveShipment} className="db-ship-fields">
              <input type="hidden" name="id" value={o.id} />
              <label>{t("Courier company")}
                <select name="courier" defaultValue={COURIERS.includes(o.shipment?.courier ?? "") ? o.shipment?.courier : ""}>
                  <option value="">{t("Choose…")}</option>
                  {COURIERS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label>{t("Other courier (type the name)")}
                <input name="courier_other" defaultValue={o.shipment?.courier && !COURIERS.includes(o.shipment.courier) ? o.shipment.courier : ""} placeholder="e.g. Maruti Courier" />
              </label>
              <label>{t("Tracking number (AWB / consignment no.)")}
                <input name="awb" defaultValue={o.shipment?.awb ?? ""} placeholder="e.g. EK123456789IN" autoComplete="off" />
              </label>
              <label>{t("Tracking link (optional)")}
                <input name="link" type="url" defaultValue={o.shipment?.link ?? ""} placeholder="https://…" />
              </label>
              <label>{t("Photo of the courier receipt (optional)")}
                <input name="receipt" type="file" accept="image/*" />
              </label>
              {o.shipment?.receipt_url && (
                <label className="row" style={{ margin: 0 }}><input type="checkbox" name="remove_receipt" style={{ width: "auto" }} /> {t("Remove the saved receipt photo")}</label>
              )}
              <label className="row" style={{ margin: 0 }}>
                <input type="checkbox" name="notify" value="on" defaultChecked style={{ width: "auto" }} /> {t("Send these details to the customer on WhatsApp")}
              </label>
              <input type="hidden" name="notify" value="off" />
              <button>{t("Save courier details")}</button>
              {["paid", "preparing"].includes(o.status) && <span className="muted">{t("The order will move to Out for delivery.")}</span>}
            </form>
          </details>
        )}
        <details className="db-more">
          <summary>{t("More")}</summary>
          {/* key: re-create the form when the status changes, so the dropdown shows the new status */}
          <form key={`${o.id}-${o.status}`} action={setOrderStatus} className="row">
            <input type="hidden" name="id" value={o.id} />
            <select name="status" defaultValue={o.status} aria-label="Change status">
              {ORDER_STATUSES.map((s) => <option key={s} value={s}>{t(statusLabel(s, pickup))}</option>)}
            </select>
            <button className="secondary">{t("Change")}</button>
          </form>
          <div className="row">
            <a href={`/track/${o.id}`} target="_blank" rel="noreferrer">{t("Tracking page ↗")}</a>
            <a href={`/bill/${o.id}`} target="_blank" rel="noreferrer">{t("🧾 Bill ↗")}</a>
            {o.payment_url && <a href={o.payment_url} target="_blank" rel="noreferrer">{t("Payment link ↗")}</a>}
          </div>
          {["paid", "preparing", "out_for_delivery", "delivered"].includes(o.status) && (
            <form action={sendBillNow}>
              <input type="hidden" name="id" value={o.id} />
              <button className="secondary">{t("🧾 Send bill on WhatsApp")}</button>
            </form>
          )}
        </details>
      </footer>
    </article>
  );
}
