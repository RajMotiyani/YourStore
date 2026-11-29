import Link from "next/link";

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
    </main>
  );
}
