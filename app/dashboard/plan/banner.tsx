import Link from "next/link";
import type { Billing } from "@/lib/billing";
import type { T } from "@/lib/i18n";

/** Strip at the top of the dashboard: trial countdown, payment due, or bot paused. Hidden while a paid month has 5+ days left. */
export function PlanBanner({ billing: b, t }: { billing: Billing; t: T }) {
  let text = "";
  let tone = "";
  if (b.status === "trial") {
    text = b.daysLeft <= 1 ? t("Free trial ends today.") : t("Free trial: {n} days left.", { n: b.daysLeft });
    text += " " + t("Then {price} to keep your bot running.", { price: t("₹99 per month") });
    tone = b.daysLeft <= 5 ? "warn" : "info";
  } else if (b.status === "active") {
    if (b.daysLeft > 5) return null;
    text = t("Your plan ends in {n} days.", { n: b.daysLeft });
    tone = "warn";
  } else if (b.status === "grace") {
    text = t("Your plan has ended. The bot stays on for {n} more days.", { n: b.graceLeft });
    tone = "warn";
  } else {
    text = t("Your bot is paused because the plan has ended. Customers get no replies.");
    tone = "bad";
  }
  return (
    <div className={`db-plan-banner ${tone}`}>
      <span>{text}</span>
      <Link href="/dashboard/plan" className="db-plan-pay">{t("Pay ₹99")}</Link>
    </div>
  );
}

