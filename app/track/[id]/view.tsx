import { brandStyle } from "@/lib/theme";
import { rupees } from "@/lib/types";
import { stepIndex, stepTimes, trackSteps, when, type TrackedOrder } from "@/lib/tracking";

/** The tracking page layout (data is loaded by page.tsx). */
export function TrackView({
  o,
  shop,
  imageFor,
  qr,
  upiLink,
}: {
  o: TrackedOrder;
  shop: any;
  imageFor: (productId: string, variant?: string | null) => string;
  qr: string | null;
  upiLink: string | null;
}) {
  const now = stepIndex(o.status);
  const STEPS = trackSteps(o);
  const times = stepTimes(o);
  const cancelled = o.status === "cancelled";
  const unpaid = o.status === "awaiting_payment";
  const phone = String(shop.shop_phone ?? "").replace(/[^\d+]/g, "");
  const wa = String(shop.wa_display_number || shop.shop_phone || "").replace(/\D/g, "");
  const waNum = wa.length === 10 ? `91${wa}` : wa;

  return (
    <div className="sf" style={brandStyle(shop)}>
      <header className="sf-top">
        <div className="sf-top-in">
          <div className="sf-brand">
            <b>{shop.name}</b>
            {shop.city && <span className="muted"> · {shop.city}</span>}
          </div>
          <span className="spacer" />
          <a className="btn tr-shop" href={`/shop/${shop.id}`}>Shop again</a>
        </div>
      </header>

      <main className="tr-wrap">
        <div className="tr-card">
          <div className="row" style={{ alignItems: "baseline" }}>
            <h1 style={{ margin: 0 }}>Order #{o.order_number}</h1>
            <span className="spacer" />
            <span className="muted">Placed {when(o.created_at)}</span>
          </div>

          {cancelled ? (
            <div className="tr-cancel">❌ This order was cancelled. Message the shop if you have any questions.</div>
          ) : (
            <>
              <div className="tr-now">
                {STEPS[now].icon} {now === 0 ? "Waiting for payment" : STEPS[now].label}
              </div>
              <ol className="tr-steps">
                {STEPS.map((s, i) => (
                  <li key={s.status} className={i < now ? "done" : i === now ? "now" : ""}>
                    <span className="tr-dot">{i < now ? "✓" : i + 1}</span>
                    <span className="tr-label">{s.label}</span>
                    <span className="tr-time">{i <= now ? when(times[s.status]) : ""}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>

        {o.shipment && o.delivery?.method !== "pickup" && !cancelled && (o.shipment.courier || o.shipment.awb || o.shipment.link || o.shipment.receipt_url) && (
          <div className="tr-card tr-ship">
            <h2 style={{ marginTop: 0 }}>🚚 Shipped by courier</h2>
            {o.shipment.courier && <p className="tr-ship-row"><span className="muted">Courier</span><b>{o.shipment.courier}</b></p>}
            {o.shipment.awb && <p className="tr-ship-row"><span className="muted">Tracking number (AWB)</span><b className="tr-awb">{o.shipment.awb}</b></p>}
            {o.shipment.shipped_at && <p className="tr-ship-row"><span className="muted">Shipped</span><span>{when(o.shipment.shipped_at)}</span></p>}
            {o.shipment.link && <a className="btn" href={o.shipment.link} target="_blank" rel="noreferrer">Track on the courier&apos;s website</a>}
            {o.shipment.receipt_url && (
              <a href={o.shipment.receipt_url} target="_blank" rel="noreferrer" className="tr-receipt">
                <img src={o.shipment.receipt_url} alt="Courier receipt" />
                <span className="muted">Courier receipt (tap to open)</span>
              </a>
            )}
          </div>
        )}

        {unpaid && (
          <div className="tr-card tr-pay">
            <h2 style={{ marginTop: 0 }}>Pay {rupees(o.total)} to confirm your order</h2>
            {o.payment_url ? (
              <a className="btn sf-wa" href={o.payment_url}>Pay now</a>
            ) : (
              <div className="row" style={{ alignItems: "flex-start", gap: 20 }}>
                {qr && <img src={qr} alt="UPI QR code" width={180} height={180} style={{ background: "#fff", border: "1px solid var(--line)", borderRadius: 8 }} />}
                <div style={{ flex: 1, minWidth: 220 }}>
                  {upiLink && (
                    <a className="btn sf-wa" href={upiLink} style={{ marginBottom: 10 }}>Pay with any UPI app</a>
                  )}
                  {shop.upi_id && <p className="muted">UPI ID: <b>{shop.upi_id}</b></p>}
                  <p className="muted">
                    Scan the QR or tap the button on your phone. Then send the payment screenshot on WhatsApp. Your order is confirmed
                    once the shop checks the payment.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="tr-card">
          <h2 style={{ marginTop: 0 }}>Items</h2>
          {(o.items ?? []).map((i, n) => {
            const img = imageFor(i.product_id, i.variant);
            return (
              <div key={n} className="sf-line">
                <div className="sf-line-img">{img ? <img src={img} alt="" /> : null}</div>
                <div style={{ flex: 1 }}>
                  <b>{i.name}</b>
                  <div className="muted">
                    {i.qty} x {rupees(i.price)}
                    {i.note ? ` · ${i.note}` : ""}
                  </div>
                </div>
                <b>{rupees(i.price * i.qty)}</b>
              </div>
            );
          })}
          <div className="sf-total">
            <div className="row"><span>Items</span><span className="spacer" /><span>{rupees(o.subtotal)}</span></div>
            <div className="row muted"><span>Delivery</span><span className="spacer" /><span>{rupees(o.delivery_fee)}</span></div>
            <div className="row"><b>Total</b><span className="spacer" /><b>{rupees(o.total)}</b></div>
          </div>
        </div>

        <div className="tr-card">
          <h2 style={{ marginTop: 0 }}>{o.delivery?.method === "pickup" ? "🏪 Pickup from the shop" : "Delivery"}</h2>
          <p style={{ margin: "4px 0" }}><b>{o.delivery?.name}</b></p>
          {o.delivery?.method !== "pickup" && <p style={{ margin: "4px 0", whiteSpace: "pre-wrap" }}>{o.delivery?.address}</p>}
          {(o.delivery?.date || o.delivery?.notes) && (
            <p className="muted" style={{ margin: "4px 0" }}>{[o.delivery?.date, o.delivery?.notes].filter(Boolean).join(" · ")}</p>
          )}
        </div>

        <div className="tr-card">
          <h2 style={{ marginTop: 0 }}>Need help?</h2>
          <div className="row">
            {waNum && <a className="btn" href={`https://wa.me/${waNum}?text=${encodeURIComponent(`Hi, about my order #${o.order_number}`)}`}>💬 Chat on WhatsApp</a>}
            {phone && <a className="btn secondary-link" href={`tel:${phone}`}>📞 Call the shop</a>}
          </div>
        </div>
      </main>
    </div>
  );
}
