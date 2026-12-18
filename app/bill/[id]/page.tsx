import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { billDate, loadBill } from "@/lib/bill";
import { rupees } from "@/lib/types";
import { PrintButton } from "./print";

// The customer's bill for one order. Same link rules as the tracking page.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Bill", robots: { index: false } };

export default async function BillPage({ params }: { params: Promise<{ id: string }> }) {
  const b = await loadBill((await params).id);
  if (!b) notFound();
  return (
    <div className="bill-page" style={{ ["--brand" as string]: b.shop.color }}>
      <div className="bill-actions no-print">
        <PrintButton />
        <a className="btn secondary-link" href={`/bill/${b.id}/pdf?n=${b.number}`}>Download PDF</a>
      </div>
      <main className="bill">
        <header className="bill-head">
          <div>
            <h1>{b.shop.name}</h1>
            {b.shop.address && <p>{b.shop.address}</p>}
            {b.shop.phone && <p>Phone: {b.shop.phone}</p>}
            {b.shop.gstin && <p>GSTIN: <b>{b.shop.gstin}</b></p>}
          </div>
          <div className="bill-meta">
            <h2>BILL</h2>
            <p>Bill no. <b>{b.number}</b></p>
            <p>Date: {billDate(b.date)}</p>
            <p className={b.cancelled ? "bill-bad" : b.paid ? "bill-ok" : "bill-wait"}>{b.cancelled ? "CANCELLED" : b.paid ? "PAID" : "PAYMENT PENDING"}</p>
          </div>
        </header>
        <section className="bill-to">
          <span className="muted">Bill to</span>
          <b>{b.customer.name}</b>
          {b.customer.phone && <span>{b.customer.phone}</span>}
          {b.customer.address && <span style={{ whiteSpace: "pre-wrap" }}>{b.customer.address}</span>}
        </section>
        <table className="bill-table">
          <thead>
            <tr><th>#</th><th>Item</th><th className="r">Qty</th><th className="r">Rate</th><th className="r">Amount</th></tr>
          </thead>
          <tbody>
            {b.items.map((i, n) => (
              <tr key={n}>
                <td>{n + 1}</td>
                <td>{i.name}{i.note ? <div className="muted">{i.note}</div> : null}</td>
                <td className="r">{i.qty}</td>
                <td className="r">{rupees(i.price)}</td>
                <td className="r">{rupees(i.price * i.qty)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="bill-sum">
          <div><span>Items total</span><span>{rupees(b.subtotal)}</span></div>
          {b.discount > 0 && <div><span>Discount{b.discountCode ? ` (${b.discountCode})` : ""}</span><span>-{rupees(b.discount)}</span></div>}
          {!b.customer.pickup && <div><span>Delivery</span><span>{rupees(b.deliveryFee)}</span></div>}
          <div className="bill-total"><span>Total</span><span>{rupees(b.total)}</span></div>
        </div>
        <footer className="bill-foot">
          <p>Thank you for shopping with us!</p>
          <p className="muted">This is a computer-generated bill and needs no signature.</p>
        </footer>
      </main>
    </div>
  );
}
