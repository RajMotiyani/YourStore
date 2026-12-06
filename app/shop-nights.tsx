"use client";
import Link from "next/link";
import { useState } from "react";

type Step = { time: string; icon: string; title: string; text: string };
type ShopExample = { id: string; chip: string; icon: string; shop: string; href: string; cta: string; steps: Step[] };

const MORNING = "Every order is waiting in your dashboard, with the address and phone number.";

const EXAMPLES: ShopExample[] = [
  {
    id: "clothing",
    chip: "Boutiques and clothing",
    icon: "👗",
    shop: "Rang Boutique, Jaipur",
    href: "/shop/demo-clothing",
    cta: "Open the Rang Boutique demo",
    steps: [
      { time: "9:00 PM", icon: "🔒", title: "You pull the shutter down", text: "Shop closed, lights off, you go home to your family." },
      { time: "11:47 PM", icon: "👗", title: "A wedding suit is ordered", text: "DukaanBot answers in Hinglish, checks the colour, size and address." },
      { time: "2:14 AM", icon: "💸", title: "₹1,598 paid by UPI", text: "The payment link went out on its own. The money is in your account." },
      { time: "7:00 AM", icon: "☀️", title: "You wake up to orders", text: MORNING },
    ],
  },
  {
    id: "grocery",
    chip: "Kirana stores",
    icon: "🛒",
    shop: "Sharma Kirana Store, Indore",
    href: "/shop/demo-grocery",
    cta: "Open the Sharma Kirana demo",
    steps: [
      { time: "10:00 PM", icon: "🔒", title: "You pull the shutter down", text: "The last customer leaves. You count the cash and go home." },
      { time: "10:40 PM", icon: "🛒", title: "Next week's ration is ordered", text: "\"Atta 10 kg, toor dal 1 kg, sarson tel.\" DukaanBot builds the cart in seconds." },
      { time: "10:42 PM", icon: "💸", title: "₹883 paid by UPI", text: "Free delivery above ₹500 is applied on its own. The money is in your account." },
      { time: "7:00 AM", icon: "☀️", title: "The packing list is ready", text: "Open the shop and start packing. " + MORNING },
    ],
  },
  {
    id: "bakery",
    chip: "Bakeries",
    icon: "🧁",
    shop: "Sweet Crumbs Bakery, Pune",
    href: "/shop/demo-bakery",
    cta: "Open the Sweet Crumbs demo",
    steps: [
      { time: "10:00 PM", icon: "🔒", title: "The oven goes off", text: "Counter cleaned, shutter down, you go home to rest." },
      { time: "11:30 PM", icon: "🎂", title: "A birthday cake is ordered", text: "DukaanBot answers in Hinglish, takes the size, message on cake and time." },
      { time: "11:32 PM", icon: "💸", title: "₹1,039 paid by UPI", text: "The payment link went out on its own. The money is in your account." },
      { time: "7:00 AM", icon: "☀️", title: "You bake knowing it's sold", text: MORNING },
    ],
  },
  {
    id: "restaurant",
    chip: "Tiffin and restaurants",
    icon: "🍛",
    shop: "Spice Route Kitchen, Bengaluru",
    href: "/shop/demo-restaurant",
    cta: "Open the Spice Route demo",
    steps: [
      { time: "11:00 PM", icon: "🔒", title: "The kitchen closes", text: "Last order delivered, stoves off, the team goes home." },
      { time: "1:30 AM", icon: "🍛", title: "Tomorrow's office lunch is booked", text: "6 Veg Thalis for 1 PM. DukaanBot notes the time and the office address." },
      { time: "1:31 AM", icon: "💸", title: "₹1,110 paid by UPI", text: "Paid in advance, so there's no risk of a cancelled bulk order." },
      { time: "10:00 AM", icon: "☀️", title: "You cook what's already sold", text: "The order is in your dashboard with the delivery time and address." },
    ],
  },
  {
    id: "laundry",
    chip: "Laundries",
    icon: "👔",
    shop: "FreshFold Laundry, Hyderabad",
    href: "/shop/demo-laundry",
    cta: "Open the FreshFold demo",
    steps: [
      { time: "8:00 PM", icon: "🔒", title: "You close the counter", text: "Machines off, today's deliveries done, you head home." },
      { time: "10:20 PM", icon: "👔", title: "A pickup is booked", text: "5 kg wash and iron plus a silk saree. DukaanBot fixes pickup for 9 AM." },
      { time: "10:21 PM", icon: "💸", title: "₹745 paid by UPI", text: "The payment link went out on its own. The money is in your account." },
      { time: "9:00 AM", icon: "🛵", title: "Your rider is on the way", text: "Address, items and pickup time are in your dashboard. No calls needed." },
    ],
  },
  {
    id: "other",
    chip: "Any local shop",
    icon: "🏪",
    shop: "your shop",
    href: "/login",
    cta: "Make my shop online",
    steps: [
      { time: "9:30 PM", icon: "🔒", title: "You pull the shutter down", text: "Shop closed, lights off, you go home to your family." },
      { time: "11:15 PM", icon: "🎁", title: "A gift is ordered for tomorrow", text: "A customer picks from your shop page and asks for gift wrapping." },
      { time: "11:16 PM", icon: "💸", title: "₹1,250 paid by UPI", text: "The payment link went out on its own. The money is in your account." },
      { time: "8:00 AM", icon: "☀️", title: "You wake up to orders", text: MORNING },
    ],
  },
];

export default function ShopNights() {
  const [active, setActive] = useState(EXAMPLES[0].id);
  const ex = EXAMPLES.find((e) => e.id === active) ?? EXAMPLES[0];

  return (
    <>
      <section className="lp-strip">
        <div className="lp-in">
          <p>Made for the shops on your street. Tap one to see its night</p>
          <div className="lp-strip-row" role="tablist" aria-label="Shop type">
            {EXAMPLES.map((e) => (
              <button
                key={e.id}
                type="button"
                role="tab"
                aria-selected={e.id === active}
                aria-controls="night"
                className={e.id === active ? "lp-chip on" : "lp-chip"}
                onClick={() => setActive(e.id)}
              >
                <span aria-hidden>{e.icon}</span> {e.chip}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-sec lp-night" id="night" role="tabpanel">
        <div className="lp-in">
          <div className="lp-head">
            <span className="lp-kicker">A night with DukaanBot</span>
            <h2>While you rest, your shop keeps selling</h2>
            <p>
              Customers don&apos;t only shop between 10 and 9. Now you don&apos;t lose them when you close.
              <br />
              <span className="lp-example">Example: <b>{ex.icon} {ex.shop}</b></span>
            </p>
          </div>
          <ol className="lp-timeline" key={ex.id}>
            {ex.steps.map((n, i) => (
              <li key={n.time + n.title} style={{ animationDelay: `${i * 0.08}s` }}>
                <span className="lp-time">{n.time}</span>
                <span className="lp-ticon" aria-hidden>{n.icon}</span>
                <b>{n.title}</b>
                <p>{n.text}</p>
              </li>
            ))}
          </ol>
          <p className="lp-night-cta">
            <Link href={ex.href} className="lp-link-btn">{ex.cta} <span aria-hidden>→</span></Link>
          </p>
        </div>
      </section>
    </>
  );
}
