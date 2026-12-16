"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useT } from "./lang";

type Step = { target?: string; title: string; text: string };

const STEPS = (shopName: string): Step[] => [
  {
    title: "Welcome, {shop}! 👋",
    text: "This is your shop's control room. Your WhatsApp assistant greets customers, shows your products, takes orders and sends the UPI QR, day and night. Here's a 1-minute tour.",
  },
  { target: "orders", title: "📦 Orders", text: "Every order the bot takes lands here. Check the payment, then move it along with one tap: Paid → Preparing → Out for delivery → Delivered. The customer gets a WhatsApp update each time." },
  { target: "catalogue", title: "🛍️ Catalogue", text: "Add products with photos, prices, sizes or colours, and stock. The bot and your shop page use this. Sold something at the counter? Tap \"Sold in shop\" so stock stays right." },
  { target: "chats", title: "💬 Chats", text: "See every customer conversation. You can reply yourself any time: the bot steps back, and takes over again 2 minutes after you go quiet." },
  { target: "test", title: "🤖 Test bot", text: "Chat with your bot just like a customer would, before real customers do. Test orders don't count in your sales or stock." },
  { target: "shop", title: "🏪 Shop page", text: "Your own online catalogue. Share the link on WhatsApp status, Instagram or with customers. They pick items and order on WhatsApp in a few taps." },
  { target: "settings", title: "⚙️ Settings", text: "Your UPI ID for payments, the welcome message, your brand colour, and the WhatsApp connection." },
  { target: "start", title: "✅ Your next steps", text: "Follow this checklist to get ready. Each step ticks itself off as you finish it. You can replay this tour from here any time." },
];

const EVENT = "db-start-tour";
export const startTour = () => window.dispatchEvent(new Event(EVENT));

/** The first visible element for a tour target (phone tabs or computer menu). */
function find(target?: string): HTMLElement | null {
  if (!target) return null;
  for (const el of Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`))) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden") return el;
  }
  return null;
}

/** Guided tour: shows once on the first visit, and again from "Take a quick tour". */
export function Tour({ shopId, shopName }: { shopId: string; shopName: string }) {
  const key = `db-tour-done:${shopId}`;
  const t = useT();
  const steps = useMemo(() => STEPS(shopName).map((s) => ({ ...s, title: t(s.title, { shop: shopName }), text: t(s.text) })), [shopName, t]);
  const [i, setI] = useState<number | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    const open = () => setI(0);
    window.addEventListener(EVENT, open);
    // First visit to the dashboard: start by itself.
    if (!localStorage.getItem(key) && window.location.pathname === "/dashboard") {
      const t = setTimeout(open, 600);
      return () => { clearTimeout(t); window.removeEventListener(EVENT, open); };
    }
    return () => window.removeEventListener(EVENT, open);
  }, [key]);

  const measure = useCallback(() => {
    if (i === null) return;
    const el = find(steps[i].target);
    if (el && steps[i].target === "start") el.scrollIntoView({ block: "center" });
    setRect(el ? el.getBoundingClientRect() : null);
  }, [i, steps]);

  useLayoutEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => { window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); };
  }, [measure]);

  if (i === null) return null;
  const step = steps[i];
  const last = i === steps.length - 1;
  const close = () => { localStorage.setItem(key, "1"); setI(null); };

  // Spotlight around the target, with the card above or below it.
  const pad = 6;
  const hole = rect && { top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 };
  const below = !rect || rect.top + rect.height / 2 < window.innerHeight / 2;
  const cardStyle: React.CSSProperties = !rect
    ? { top: "50%", left: "50%", transform: "translate(-50%, -50%)" }
    : below
      ? { top: Math.min(rect.bottom + 14, window.innerHeight - 260), left: Math.max(12, Math.min(rect.left, window.innerWidth - 352)) }
      : { bottom: window.innerHeight - rect.top + 14, left: Math.max(12, Math.min(rect.left, window.innerWidth - 352)) };

  return (
    <div className="tour" role="dialog" aria-label="App tour">
      {hole ? <div className="tour-hole" style={hole} /> : <div className="tour-dim" />}
      <div className="tour-card" style={cardStyle}>
        <div className="tour-count">{i + 1} / {steps.length}</div>
        <h3>{step.title}</h3>
        <p>{step.text}</p>
        <div className="row">
          {!last && <button type="button" className="db-ghost" onClick={close}>{t("Skip tour")}</button>}
          <span className="spacer" />
          {i > 0 && <button type="button" className="secondary" onClick={() => setI(i - 1)}>{t("Back")}</button>}
          <button type="button" onClick={() => (last ? close() : setI(i + 1))}>{last ? t("Let's go! 🚀") : t("Next")}</button>
        </div>
      </div>
    </div>
  );
}
