import Link from "next/link";
import { DEMO_SHOPS } from "@/lib/demo";
import { businessType } from "@/lib/businessTypes";

const NIGHT = [
  { time: "10:30 PM", icon: "🔒", title: "You pull the shutter down", text: "Shop closed, lights off, you go home to your family." },
  { time: "11:47 PM", icon: "👗", title: "A wedding suit is ordered", text: "DukaanBot answers in Hinglish, checks the colour, size and address." },
  { time: "2:14 AM", icon: "💸", title: "₹1,598 paid by UPI", text: "The payment link went out on its own. The money is in your account." },
  { time: "7:00 AM", icon: "☀️", title: "You wake up to orders", text: "Every order is waiting in your dashboard, with the address and phone number." },
];

const STEPS = [
  { n: "1", title: "Add your products", text: "Click photos on your phone. DukaanBot fills in names, colours and sizes for you." },
  { n: "2", title: "Connect your WhatsApp", text: "Use your shop's own number. Customers keep chatting where they already are." },
  { n: "3", title: "Start getting orders", text: "Share your shop link on WhatsApp status and Instagram. Orders come in day and night." },
];

const FEATURES = [
  { icon: "🗣️", title: "Talks like you do", text: "Replies in Hindi, English, Hinglish or the customer's own language, in seconds." },
  { icon: "🛍️", title: "Your own online shop", text: "A beautiful shop page with photos, filters and a cart. No app to install." },
  { icon: "💳", title: "UPI payments", text: "Sends a payment link or QR with every order and tells you the moment it's paid." },
  { icon: "🔔", title: "Brings customers back", text: "Gently reminds people who left items in their cart, so fewer sales slip away." },
  { icon: "📦", title: "Order tracking", text: "Customers get a link to see if their order is packed, on the way or delivered." },
  { icon: "🙋", title: "You stay in control", text: "Jump into any chat from your dashboard whenever you want to talk yourself." },
];

const SHOP_ART: Record<string, string> = {
  clothing: "/banners/clothing.jpg",
  bakery: "/banners/bakery.jpg",
  grocery: "/banners/grocery.jpg",
  restaurant: "/banners/restaurant.jpg",
  laundry: "/banners/laundry.jpg",
};

export default function Home() {
  return (
    <div className="lp">
      <header className="lp-nav">
        <div className="lp-in lp-nav-in">
          <Link href="/" className="lp-logo">
            <span className="lp-logo-mark">D</span> DukaanBot
          </Link>
          <nav className="lp-links">
            <a href="#how">How it works</a>
            <a href="#features">Features</a>
            <a href="#demos">Demo shops</a>
          </nav>
          <Link href="/login" className="lp-nav-login">Log in</Link>
          <Link href="/login" className="lp-btn lp-btn-sm">Start free</Link>
        </div>
      </header>

      {/* ---------- Hero ---------- */}
      <section className="lp-hero">
        <div className="lp-stars" aria-hidden />
        <div className="lp-in lp-hero-in">
          <div className="lp-hero-copy">
            <span className="lp-badge"><span className="lp-dot" /> Open 24 hours, 7 days a week</span>
            <h1>
              Your shutter closes at night.
              <br />
              <span className="lp-grad">Your shop doesn&apos;t.</span>
            </h1>
            <p className="lp-lead">
              DukaanBot puts your dukaan online and sells for you on WhatsApp. It answers every customer, shows your
              products, takes the order and collects the UPI payment, even at 2 AM while you sleep.
            </p>
            <div className="lp-cta">
              <Link href="/login" className="lp-btn lp-btn-lg">Make my shop online <span aria-hidden>→</span></Link>
              <a href="#demos" className="lp-btn-ghost">See a demo shop</a>
            </div>
            <ul className="lp-ticks">
              <li>Free to start</li>
              <li>No app for customers</li>
              <li>Set up in one evening</li>
            </ul>
          </div>

          <div className="lp-hero-art" aria-label="Example WhatsApp chat with a customer at night">
            <div className="lp-phone">
              <div className="lp-phone-top">
                <span className="lp-avatar">👗</span>
                <div>
                  <b>Rang Boutique</b>
                  <small>online</small>
                </div>
                <span className="lp-clock">11:47 PM</span>
              </div>
              <div className="lp-chat">
                <p className="lp-msg in" style={{ animationDelay: ".2s" }}>Hi! Maroon anarkali suit L size mein hai?</p>
                <p className="lp-msg out" style={{ animationDelay: "1s" }}>
                  Haan ji! 👗 Anarkali Suit with Dupatta, Maroon, size L is in stock. ₹1,499. Kahan bhejna hai?
                </p>
                <p className="lp-msg in" style={{ animationDelay: "1.8s" }}>Malviya Nagar, Jaipur. Kal tak mil jayega?</p>
                <p className="lp-msg out" style={{ animationDelay: "2.6s" }}>
                  Ji, kal shaam tak 🚚<br />Order #1042 confirmed ✅<br />Total ₹1,598 with delivery.
                  <span className="lp-pay">Pay ₹1,598 by UPI</span>
                </p>
                <p className="lp-msg sys" style={{ animationDelay: "3.4s" }}>✅ Payment received</p>
              </div>
            </div>
            <div className="lp-float lp-float-a">
              <span>🛒</span>
              <div><b>New order</b><small>₹1,598 · 11:49 PM</small></div>
            </div>
            <div className="lp-float lp-float-b">
              <span>🌙</span>
              <div><b>You were asleep</b><small>DukaanBot handled it</small></div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- For every kind of shop ---------- */}
      <section className="lp-strip">
        <div className="lp-in">
          <p>Made for the shops on your street</p>
          <div className="lp-strip-row">
            <span>👗 Boutiques and clothing</span>
            <span>🛒 Kirana stores</span>
            <span>🧁 Bakeries</span>
            <span>🍛 Tiffin and restaurants</span>
            <span>👔 Laundries</span>
            <span>🏪 Any local shop</span>
          </div>
        </div>
      </section>

      {/* ---------- While you sleep ---------- */}
      <section className="lp-sec lp-night">
        <div className="lp-in">
          <div className="lp-head">
            <span className="lp-kicker">A night with DukaanBot</span>
            <h2>While you rest, your shop keeps selling</h2>
            <p>Customers don&apos;t only shop between 10 and 9. Now you don&apos;t lose them when you close.</p>
          </div>
          <ol className="lp-timeline">
            {NIGHT.map((n) => (
              <li key={n.time}>
                <span className="lp-time">{n.time}</span>
                <span className="lp-ticon" aria-hidden>{n.icon}</span>
                <b>{n.title}</b>
                <p>{n.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section className="lp-sec" id="how">
        <div className="lp-in">
          <div className="lp-head">
            <span className="lp-kicker">How it works</span>
            <h2>Online in three simple steps</h2>
            <p>No website to build, no computer skills needed. If you can use WhatsApp, you can use DukaanBot.</p>
          </div>
          <div className="lp-steps">
            {STEPS.map((s) => (
              <div className="lp-step" key={s.n}>
                <span className="lp-step-n">{s.n}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Features ---------- */}
      <section className="lp-sec lp-soft" id="features">
        <div className="lp-in">
          <div className="lp-head">
            <span className="lp-kicker">Everything in one place</span>
            <h2>Like hiring your best salesperson, who never takes a day off</h2>
          </div>
          <div className="lp-features">
            {FEATURES.map((f) => (
              <div className="lp-feature" key={f.title}>
                <span className="lp-ficon" aria-hidden>{f.icon}</span>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Demo shops ---------- */}
      <section className="lp-sec" id="demos">
        <div className="lp-in">
          <div className="lp-head">
            <span className="lp-kicker">See it for yourself</span>
            <h2>Peek into a real-looking shop</h2>
            <p>These sample shops show exactly what your customers will see. Tap one and try adding to cart.</p>
          </div>
          <div className="lp-demos">
            {DEMO_SHOPS.map((d) => (
              <Link href={`/shop/${d.slug}`} className="lp-demo" key={d.slug}>
                <div className="lp-demo-img">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={SHOP_ART[d.business_type] ?? "/banners/other.jpg"} alt="" />
                </div>
                <div className="lp-demo-info">
                  <b>{d.name}</b>
                  <small>{businessType(d.business_type).label} · {d.city}</small>
                  <span className="lp-demo-go">Open shop →</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Final call to action ---------- */}
      <section className="lp-final">
        <div className="lp-in lp-final-in">
          <h2>Your customers are already on WhatsApp. Meet them there, any hour.</h2>
          <p>
            Big brands have apps and websites that never sleep. Now your dukaan can too. Start today, it takes one
            evening.
          </p>
          <Link href="/login" className="lp-btn lp-btn-lg lp-btn-light">Make my shop online, free <span aria-hidden>→</span></Link>
        </div>
      </section>

      <footer className="lp-foot">
        <div className="lp-in lp-foot-in">
          <span className="lp-logo"><span className="lp-logo-mark">D</span> DukaanBot</span>
          <span>Made with ❤️ for India&apos;s small shops</span>
          <Link href="/login">Shop owner login</Link>
        </div>
      </footer>
    </div>
  );
}
