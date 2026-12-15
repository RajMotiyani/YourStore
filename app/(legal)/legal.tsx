import Link from "next/link";
import { COMPANY } from "@/lib/company";

export const LEGAL_LINKS = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/refund", label: "Refunds" },
  { href: "/data-deletion", label: "Data deletion" },
  { href: "/contact", label: "Contact" },
];

/** Email / WhatsApp line, or a note while they're not set yet. */
export function ContactLine() {
  const parts = [];
  if (COMPANY.email) parts.push(<a key="e" href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>);
  if (COMPANY.phone) parts.push(<a key="p" href={`https://wa.me/${COMPANY.phone}`}>WhatsApp +{COMPANY.phone}</a>);
  if (!parts.length) return <span>the contact details on our <Link href="/contact">Contact page</Link></span>;
  return <>{parts.reduce<React.ReactNode[]>((acc, p, i) => (i ? [...acc, " or ", p] : [p]), [])}</>;
}

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="lp lg">
      <header className="lp-nav">
        <div className="lp-in lp-nav-in">
          <Link href="/" className="lp-logo">
            <span className="lp-logo-mark">D</span> {COMPANY.brand}
          </Link>
          <span className="spacer" />
          <Link href="/login" className="lp-nav-login">Shop owner login</Link>
        </div>
      </header>
      <main className="lg-main">
        <h1>{title}</h1>
        <p className="lg-updated">Last updated: {COMPANY.updated}</p>
        {children}
      </main>
      <footer className="lp-foot">
        <div className="lp-in lp-foot-in">
          <span className="lp-logo"><span className="lp-logo-mark">D</span> {COMPANY.brand}</span>
          <nav className="lg-links">
            {LEGAL_LINKS.map((l) => (
              <Link key={l.href} href={l.href}>{l.label}</Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
