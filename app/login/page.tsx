"use client";
import Link from "next/link";
import { BrandLogo } from "@/app/brand";
import { useActionState } from "react";
import { login } from "./actions";

export default function LoginPage() {
  const [message, action, pending] = useActionState(login, null);
  return (
    <main className="au">
      <section className="au-side">
        <div className="lp-stars" aria-hidden />
        <Link href="/" className="lp-logo au-logo">
          <BrandLogo />
        </Link>
        <div className="au-side-copy">
          <span className="lp-badge"><span className="lp-dot" /> Your shop, open 24×7</span>
          <h2>
            Sell while you sleep.
            <br />
            <span className="lp-grad">Wake up to orders.</span>
          </h2>
          <ul className="au-points">
            <li><span>💬</span> Replies to every customer on WhatsApp, in their language</li>
            <li><span>🛍️</span> Your own online shop page with photos and a cart</li>
            <li><span>💳</span> Takes orders and collects UPI payments for you</li>
          </ul>
        </div>
        <p className="au-quote">Made for India&apos;s bakeries, kirana stores, boutiques, kitchens and laundries.</p>
      </section>

      <section className="au-main">
        <div className="au-box">
          <h1>Welcome, shop owner 👋</h1>
          <p className="au-sub">Log in to your dashboard, or create a free account to put your shop online today.</p>
          <form action={action}>
            <div className="field">
              <label htmlFor="email">Email</label>
              <input id="email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" />
            </div>
            <div className="field">
              <label htmlFor="password">Password (6+ characters)</label>
              <input id="password" name="password" type="password" required minLength={6} autoComplete="current-password" placeholder="••••••" />
            </div>
            {message && <p className="error au-error">{message}</p>}
            <button name="mode" value="login" disabled={pending} className="au-btn">
              {pending ? "Please wait…" : "Log in"}
            </button>
            <div className="au-or"><span>New to DukaanBot?</span></div>
            <button name="mode" value="signup" className="secondary au-btn" disabled={pending}>
              Create my shop account, free
            </button>
          </form>
          <p className="au-back">
            <Link href="/">← See how DukaanBot works</Link>
          </p>
          <p className="au-legal">
            By creating an account you agree to our <Link href="/terms">Terms</Link> and{" "}
            <Link href="/privacy">Privacy Policy</Link>.
          </p>
        </div>
      </section>
    </main>
  );
}
