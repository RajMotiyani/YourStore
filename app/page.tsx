import Link from "next/link";
import { DEMO_SHOPS } from "@/lib/demo";
import { businessType } from "@/lib/businessTypes";

export default function Home() {
  return (
    <main className="wrap" style={{ maxWidth: 680, paddingTop: 64 }}>
      <h1 style={{ fontSize: 32 }}>DukaanBot</h1>
      <p style={{ fontSize: 18 }}>
        Your shop&apos;s WhatsApp, selling 24x7. Answers customers in Hindi, English or their own language, shows your
        catalogue, takes orders and collects UPI payments.
      </p>
      <ul>
        <li>Replies in seconds, even at 11 PM</li>
        <li>Orders with delivery details captured automatically</li>
        <li>UPI payment links, abandoned cart reminders</li>
        <li>You stay in control: take over any chat from the dashboard</li>
      </ul>
      <p className="row" style={{ marginTop: 24 }}>
        <Link className="btn" href="/login">Open dashboard</Link>
      </p>
      <h2 style={{ marginTop: 40 }}>See a demo shop page</h2>
      <p className="muted">Sample shops with photos, filters and a cart, like your customers will see.</p>
      <ul>
        {DEMO_SHOPS.map((d) => (
          <li key={d.slug}>
            <Link href={`/shop/${d.slug}`}>{d.name}</Link> <span className="muted">({businessType(d.business_type).label}, {d.products.length} items)</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
