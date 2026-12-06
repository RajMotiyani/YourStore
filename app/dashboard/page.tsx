import Link from "next/link";
import { getOwnerShop } from "@/lib/shop";
import { setOrderStatus } from "./actions";
import { ORDER_STATUSES, STATUS_LABEL, rupees, type Order } from "@/lib/types";

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; saved?: string; warn?: string }> }) {
  const { status, saved, warn } = await searchParams;
  const { supabase, shop } = await getOwnerShop();
  let q = supabase
    .from("orders")
    .select("*, customers(id, name, wa_number, is_test)")
    .eq("shop_id", shop.id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (status) q = q.eq("status", status);
  const { data } = await q;
  const orders = (data ?? []) as (Order & { customers: { id: string; name: string; wa_number: string; is_test: boolean } })[];

  const today = new Date().toDateString();
  const paidToday = orders.filter((o) => o.paid_at && new Date(o.paid_at).toDateString() === today);

  return (
    <>
      {saved && (
        <div className="notice" style={{ background: "#e7f6ee", borderColor: "#9fd8b8" }}>
          ✓ Settings saved.
        </div>
      )}
      {warn && <div className="notice">⚠️ {warn}</div>}
      <h1>Orders</h1>
      <div className="grid" style={{ marginBottom: 16 }}>
        <div className="card"><div className="muted">Paid today</div><b style={{ fontSize: 22 }}>{rupees(paidToday.reduce((s, o) => s + Number(o.total), 0))}</b></div>
        <div className="card"><div className="muted">Orders today</div><b style={{ fontSize: 22 }}>{orders.filter((o) => new Date(o.created_at).toDateString() === today).length}</b></div>
        <div className="card"><div className="muted">Awaiting payment</div><b style={{ fontSize: 22 }}>{orders.filter((o) => o.status === "awaiting_payment").length}</b></div>
      </div>
      <p className="row">
        <Link href="/dashboard">All</Link>
        {ORDER_STATUSES.map((s) => <Link key={s} href={`/dashboard?status=${s}`}>{STATUS_LABEL[s]}</Link>)}
      </p>
      {orders.length === 0 ? (
        <p className="muted">No orders yet. Try placing one in <Link href="/dashboard/test-chat">Test the bot</Link>.</p>
      ) : (
        <table>
          <thead>
            <tr><th>#</th><th>Customer</th><th>Items</th><th>Delivery</th><th>Total</th><th>Status</th></tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td>{o.order_number}<div className="muted">{new Date(o.created_at).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}</div></td>
                <td>
                  <Link href={`/dashboard/chats/${o.customers.id}`}>{o.delivery?.name || o.customers.name || "Customer"}</Link>
                  <div className="muted">{o.customers.is_test ? "test" : "+" + o.customers.wa_number}</div>
                </td>
                <td>{o.items.map((i) => <div key={i.product_id}>{i.qty} x {i.name}{i.note ? <span className="muted"> ({i.note})</span> : null}</div>)}</td>
                <td>{o.delivery?.address}<div className="muted">{o.delivery?.date} {o.delivery?.notes}</div></td>
                <td>{rupees(o.total)}</td>
                <td>
                  <span className={`pill ${o.status}`}>{STATUS_LABEL[o.status]}</span>
                  {o.status === "awaiting_payment" && (
                    <form action={setOrderStatus} style={{ marginTop: 6 }}>
                      <input type="hidden" name="id" value={o.id} />
                      <input type="hidden" name="status" value="paid" />
                      <button title="Check your UPI app first. This confirms the order and tells the customer.">Mark paid and confirm</button>
                    </form>
                  )}
                  {/* key: re-create the form when the status changes, so the dropdown shows the new status */}
                  <form key={`${o.id}-${o.status}`} action={setOrderStatus} className="row" style={{ marginTop: 6 }}>
                    <input type="hidden" name="id" value={o.id} />
                    <select name="status" defaultValue={o.status} style={{ width: "auto" }}>
                      {ORDER_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                    </select>
                    <button className="secondary">Update</button>
                  </form>
                  <div className="row" style={{ marginTop: 4 }}>
                    <a className="muted" href={`/track/${o.id}`} target="_blank" rel="noreferrer">Tracking page ↗</a>
                    {o.payment_url && <a className="muted" href={o.payment_url} target="_blank">payment link</a>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
