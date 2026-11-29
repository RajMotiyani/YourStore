"use client";
import { useActionState } from "react";
import { login } from "./actions";

export default function LoginPage() {
  const [message, action, pending] = useActionState(login, null);
  return (
    <main className="wrap" style={{ maxWidth: 380, paddingTop: 80 }}>
      <h1>DukaanBot for shop owners</h1>
      <form action={action} className="card">
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required autoComplete="email" />
        </div>
        <div className="field">
          <label htmlFor="password">Password (6+ characters)</label>
          <input id="password" name="password" type="password" required minLength={6} autoComplete="current-password" />
        </div>
        {message && <p className="error">{message}</p>}
        <div className="row">
          <button name="mode" value="login" disabled={pending}>Log in</button>
          <button name="mode" value="signup" className="secondary" disabled={pending}>Create account</button>
        </div>
      </form>
    </main>
  );
}
