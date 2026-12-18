import Link from "next/link";
import type { T } from "@/lib/i18n";

export const BUSINESS_PAGES = [
  { href: "/dashboard/reports", label: "📊 Sales report" },
  { href: "/dashboard/insights", label: "🔥 Best sellers" },
  { href: "/dashboard/customers", label: "👥 Customers" },
  { href: "/dashboard/discounts", label: "🏷️ Discount codes" },
  { href: "/dashboard/reviews", label: "⭐ Reviews" },
];

/** Chips to move between the business pages. */
export function BusinessTabs({ active, t }: { active: string; t: T }) {
  return (
    <nav className="db-chips" aria-label={t("Business")}>
      {BUSINESS_PAGES.map((p) => (
        <Link key={p.href} href={p.href} className={`db-chip${p.href === active ? " on" : ""}`}>{t(p.label)}</Link>
      ))}
    </nav>
  );
}

/** Notice from ?ok= / ?warn= after a form. */
export function Flash({ ok, warn }: { ok?: string; warn?: string }) {
  if (warn) return <p className="notice">{warn}</p>;
  if (ok) return <p className="notice ok">✓ {ok}</p>;
  return null;
}
