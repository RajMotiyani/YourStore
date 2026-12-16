import Link from "next/link";
import { notFound } from "next/navigation";
import { adminCheck } from "@/lib/admin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { billingStatus, fmtDate, type BillingRow } from "@/lib/billing";
import { COMPANY } from "@/lib/company";
import { BrandLogo } from "@/app/brand";
import { extendPlan } from "./actions";

export const metadata = { title: "Admin · DukaanBot", robots: { index: false } };
export const dynamic = "force-dynamic";

const DAY = 86_400_000;
const ago = (d?: string | null) => {
  if (!d) return "never";
  const m = Math.round((Date.now() - new Date(d).getTime()) / 60000);
  return m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`;
};
const LABEL = { trial: "Trial", active: "Paid", grace: "Payment due", expired: "Paused" } as const;
const PILL = { trial: "preparing", active: "paid", grace: "awaiting_payment", expired: "cancelled" } as const;

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const who = await adminCheck();
  if (!who.ok) notFound(); // Non-admins see an ordinary 404.
  const { q = "", status = "" } = await searchParams;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabaseAdmin() as any;
  const weekAgo = new Date(Date.now() - 7 * DAY).toISOString();
  const [shopsR, billR, ordersR, chatsR, usersR] = await Promise.all([
    db.from("shops").select("id, owner_id, name, city, business_type, created_at, wa_phone_number_id, wa_display_number, bot_enabled").order("created_at", { ascending: false }),
    db.from("shop_billing").select("*"),
    db.from("orders").select("shop_id, total, paid_at, created_at, status, customers(is_test)").order("created_at", { ascending: false }).limit(10000),
    db.from("customers").select("shop_id, last_message_at, is_test").eq("is_test", false).not("last_message_at", "is", null).limit(20000),
    db.auth.admin.listUsers({ perPage: 1000 }),
  ]);
  const { data: problems } = await db.from("app_errors").select("*").gt("created_at", new Date(Date.now() - DAY).toISOString()).order("created_at", { ascending: false }).limit(15);
  const billing = new Map<string, BillingRow>((billR.data ?? []).map((b: BillingRow) => [b.shop_id, b]));
  const emails = new Map<string, string>((usersR.data?.users ?? []).map((u: { id: string; email?: string }) => [u.id, u.email ?? ""]));

  type Stat = { orders: number; week: number; sales: number; last: string | null; chats: number };
  const stats = new Map<string, Stat>();
  const stat = (id: string) => stats.get(id) ?? (stats.set(id, { orders: 0, week: 0, sales: 0, last: null, chats: 0 }), stats.get(id)!);
  for (const o of ordersR.data ?? []) {
    if (o.customers?.is_test) continue;
    const s = stat(o.shop_id);
    s.orders++;
    if (o.created_at > weekAgo) s.week++;
    if (o.paid_at && o.status !== "cancelled") s.sales += Number(o.total);
  }
  for (const c of chatsR.data ?? []) {
    const s = stat(c.shop_id);
    s.chats++;
    if (!s.last || c.last_message_at > s.last) s.last = c.last_message_at;
  }

  const rows = (shopsR.data ?? []).map((shop: any) => ({ shop, b: billingStatus(billing.get(shop.id)), row: billing.get(shop.id), s: stat(shop.id), email: emails.get(shop.owner_id) ?? "" }));
  const count = (k: string) => rows.filter((r: any) => r.b.status === k).length;
  const needle = q.trim().toLowerCase();
  const shown = rows.filter(
    (r: any) =>
      (!status || r.b.status === status) &&
      (!needle || [r.shop.name, r.shop.city, r.email, r.shop.wa_display_number, r.shop.id].join(" ").toLowerCase().includes(needle))
  );
  const paying = count("active");
  const err = [shopsR, billR, ordersR, chatsR].find((r) => r.error)?.error;

  return (
    <div className="adm">
      <header className="adm-top">
        <Link href="/" className="lp-logo"><BrandLogo size={26} /></Link>
        <b>Admin</b>
        <span className="spacer" />
        <Link href="/dashboard">My dashboard →</Link>
      </header>
      <main className="adm-main">
        {err && <div className="notice">⚠️ {err.message}{/shop_billing/.test(err.message) ? " — run supabase/012_billing.sql in Supabase → SQL Editor." : ""}</div>}
        {(problems ?? []).length > 0 && (
          <div className="card adm-problems">
            <b>⚠️ {problems.length === 15 ? "15+" : problems.length} problem{problems.length === 1 ? "" : "s"} in the last 24 hours</b>
            <ul>
              {problems.map((p: any) => (
                <li key={p.id}>
                  <span className="muted">{ago(p.created_at)}</span> <b>{p.kind}</b>
                  {p.shop_id && <> · {(shopsR.data ?? []).find((x: any) => x.id === p.shop_id)?.name ?? "a shop"}</>}
                  <div className="muted adm-err">{p.message}</div>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="db-stats adm-stats">
          <div className="db-stat main"><span>Shops</span><b>{rows.length}</b></div>
          <div className="db-stat"><span>On trial</span><b>{count("trial")}</b></div>
          <div className="db-stat"><span>Paying</span><b>{paying}</b></div>
          <div className="db-stat"><span>Due / paused</span><b>{count("grace") + count("expired")}</b></div>
          <div className="db-stat"><span>WhatsApp connected</span><b>{rows.filter((r: any) => r.shop.wa_phone_number_id).length}</b></div>
          <div className="db-stat"><span>Monthly income</span><b>₹{(paying * COMPANY.priceRupees).toLocaleString("en-IN")}</b></div>
        </div>

        <form className="db-search" action="/admin">
          {status && <input type="hidden" name="status" value={status} />}
          <input name="q" defaultValue={q} placeholder="Search shop, city, email, number" type="search" />
          <button className="secondary">Search</button>
        </form>
        <div className="db-chips">
          {["", "trial", "active", "grace", "expired"].map((k) => (
            <Link key={k} href={`/admin${k ? `?status=${k}` : ""}`} className={`db-chip${status === k ? " on" : ""}`}>
              {k ? LABEL[k as keyof typeof LABEL] : "All"} {k ? count(k) : rows.length}
            </Link>
          ))}
        </div>

        <div className="adm-list">
          {shown.map(({ shop, b, row, s, email }: any) => (
            <article key={shop.id} className="card adm-shop">
              <div className="row">
                <div style={{ minWidth: 0 }}>
                  <b className="adm-name">{shop.name}</b>
                  <div className="muted">{[shop.business_type, shop.city, email].filter(Boolean).join(" · ")}</div>
                </div>
                <span className="spacer" />
                <span className={`pill ${PILL[b.status as keyof typeof PILL]}`}>{LABEL[b.status as keyof typeof LABEL]}</span>
              </div>
              <div className="adm-facts">
                <span>Joined {fmtDate(new Date(shop.created_at))}</span>
                <span>{b.endsAt ? `${b.status === "active" ? "Paid until" : b.daysLeft > 0 ? "Trial ends" : "Ended"} ${fmtDate(b.endsAt)}` : "No plan row"}</span>
                <span>{shop.wa_phone_number_id ? `📱 ${shop.wa_display_number || "WhatsApp connected"}` : "WhatsApp not connected"}{shop.bot_enabled ? "" : " · bot off"}</span>
                <span>{s.orders} orders ({s.week} this week) · ₹{Math.round(s.sales).toLocaleString("en-IN")} paid</span>
                <span>{s.chats} customer{s.chats === 1 ? "" : "s"} · last chat {ago(s.last)}</span>
              </div>
              {row?.note && <div className="muted adm-note">{row.note}</div>}
              <div className="row adm-actions">
                <form action={extendPlan}><input type="hidden" name="shop_id" value={shop.id} /><input type="hidden" name="kind" value="paid" /><input type="hidden" name="days" value="30" /><button>+1 month paid</button></form>
                <form action={extendPlan}><input type="hidden" name="shop_id" value={shop.id} /><input type="hidden" name="kind" value="trial" /><input type="hidden" name="days" value="7" /><button className="secondary">+7 days trial</button></form>
                <details>
                  <summary className="muted">More</summary>
                  <div className="row adm-actions">
                    <form action={extendPlan}><input type="hidden" name="shop_id" value={shop.id} /><input type="hidden" name="kind" value="paid" /><input type="hidden" name="days" value="365" /><button className="secondary">+1 year paid</button></form>
                    <form action={extendPlan}><input type="hidden" name="shop_id" value={shop.id} /><input type="hidden" name="kind" value="free" /><button className="secondary">Make free</button></form>
                    <a href={`/shop/${shop.id}`} target="_blank" rel="noreferrer">Shop page ↗</a>
                    {shop.wa_display_number && <a href={`https://wa.me/${String(shop.wa_display_number).replace(/\D/g, "")}`} target="_blank" rel="noreferrer">WhatsApp ↗</a>}
                  </div>
                </details>
              </div>
            </article>
          ))}
          {shown.length === 0 && <p className="muted">No shops match.</p>}
        </div>
      </main>
    </div>
  );
}
