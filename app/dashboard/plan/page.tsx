import { getOwnerShop } from "@/lib/shop";
import { GRACE_DAYS, fmtDate, getBilling } from "@/lib/billing";
import { COMPANY, helpLink } from "@/lib/company";
import { getT } from "@/lib/lang";

export const metadata = { title: "My plan · DukaanBot" };

export default async function PlanPage() {
  const { supabase, shop } = await getOwnerShop();
  const [{ t }, b] = await Promise.all([getT(), getBilling(supabase, shop.id)]);
  const pill = { trial: t("Free trial"), active: t("Active"), grace: t("Payment due"), expired: t("Paused") }[b.status];
  const pillClass = { trial: "preparing", active: "paid", grace: "awaiting_payment", expired: "cancelled" }[b.status];
  const when =
    b.status === "active" ? t("Paid until {date}", { date: fmtDate(b.endsAt) })
    : b.daysLeft > 0 ? t("Ends on {date}", { date: fmtDate(b.endsAt) })
    : t("Ended on {date}", { date: fmtDate(b.endsAt) });
  const sent = helpLink(`Hi, I paid ₹${COMPANY.priceRupees} for DukaanBot. My shop: ${shop.name} (ID ${shop.id.slice(0, 8)}). Screenshot attached.`);
  const ask = helpLink(`Hi, I want to pay ₹${COMPANY.priceRupees} for DukaanBot. My shop: ${shop.name} (ID ${shop.id.slice(0, 8)}).`);
  const upiLink = COMPANY.payUpi
    ? `upi://pay?pa=${encodeURIComponent(COMPANY.payUpi)}&pn=${encodeURIComponent(COMPANY.legalName)}&am=${COMPANY.priceRupees}&cu=INR&tn=${encodeURIComponent("DukaanBot " + shop.id.slice(0, 8))}`
    : "";

  return (
    <>
      <h1>{t("My plan")}</h1>
      <div className="card db-plan">
        <div className="row">
          <div>
            <div className="muted">{t("DukaanBot plan")}</div>
            <div className="db-plan-price">₹{COMPANY.priceRupees} <span className="muted">{t("per month")}</span></div>
          </div>
          <span className="spacer" />
          <span className={`pill ${pillClass}`}>{pill}</span>
        </div>
        {b.endsAt && (
          <p className="muted" style={{ marginBottom: 0 }}>
            {when}
            {b.daysLeft > 0 && b.status !== "active" ? ` · ${t("{n} days left", { n: b.daysLeft })}` : ""}
          </p>
        )}
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>{t("What you get")}</h2>
        <ul className="db-plan-list">
          <li>{t("WhatsApp bot that replies to customers 24×7, in Hindi and English")}</li>
          <li>{t("Your shop page with photos, prices and sizes")}</li>
          <li>{t("Orders, UPI payments and delivery updates in one place")}</li>
          <li>{t("No commission on your sales")}</li>
        </ul>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>{t("How to pay")}</h2>
        {COMPANY.payUpi ? (
          <>
            <p>{t("Online payment is coming soon. For now, pay by UPI and send us the screenshot on WhatsApp. We turn on your month within a few hours.")}</p>
            <p>{t("UPI ID")}: <b className="db-plan-upi">{COMPANY.payUpi}</b></p>
            <div className="row" style={{ flexWrap: "wrap" }}>
              <a className="btn" href={upiLink}>{t("Pay ₹99")}</a>
              {sent && <a className="btn secondary" href={sent} target="_blank" rel="noreferrer">{t("Send payment screenshot on WhatsApp")}</a>}
            </div>
          </>
        ) : (
          <>
            <p>{t("Online payment is coming soon. For now, message us on WhatsApp and we will share how to pay.")}</p>
            {ask && <a className="btn" href={ask} target="_blank" rel="noreferrer">{t("Chat with us to pay")}</a>}
          </>
        )}
        <p className="muted" style={{ marginBottom: 0 }}>
          {t("Cancel any time. If you stop paying, the bot pauses after {n} days. Your products and orders stay safe.", { n: GRACE_DAYS })}
        </p>
      </div>
    </>
  );
}
