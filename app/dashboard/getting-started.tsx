"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { SetupStep } from "@/lib/onboarding";
import { startTour } from "./tour";

/** "Get started" card on the dashboard home. Hides itself once everything is done (or when closed). */
export function GettingStarted({ shopId, steps }: { shopId: string; steps: SetupStep[] }) {
  const key = `db-setup-hidden:${shopId}`;
  const [hidden, setHidden] = useState(true); // avoid a flash before we read localStorage
  useEffect(() => setHidden(localStorage.getItem(key) === "1"), [key]);

  const must = steps.filter((s) => !s.optional);
  const doneCount = must.filter((s) => s.done).length;
  const allDone = doneCount === must.length;
  if (hidden || (allDone && steps.every((s) => s.done))) return null;
  const next = steps.find((s) => !s.done);

  return (
    <div className="card db-setup" data-tour="start">
      <div className="row" style={{ alignItems: "flex-start" }}>
        <div style={{ flex: 1 }}>
          <h2 style={{ margin: 0 }}>{allDone ? "🎉 Your shop is ready!" : "🚀 Get your shop ready"}</h2>
          <div className="muted" style={{ marginTop: 4 }}>
            {allDone ? "Connect WhatsApp so customers can order any time." : `${doneCount} of ${must.length} done. Takes about 10 minutes.`}
          </div>
        </div>
        <button type="button" className="db-ghost db-setup-x" aria-label="Hide" title="Hide this card" onClick={() => { localStorage.setItem(key, "1"); setHidden(true); }}>
          ✕
        </button>
      </div>
      <div className="db-setup-bar"><span style={{ width: `${Math.round((doneCount / must.length) * 100)}%` }} /></div>
      <ol className="db-setup-list">
        {steps.map((s) => (
          <li key={s.id} className={s.done ? "done" : s === next ? "next" : undefined}>
            <span className="db-setup-tick" aria-hidden>{s.done ? "✓" : ""}</span>
            <Link href={s.href}>
              <b>{s.label}</b>
              {s.optional && !s.done && <span className="muted"> (when you&apos;re ready)</span>}
              {!s.done && <span className="db-setup-hint">{s.hint}</span>}
            </Link>
            {s === next && <Link href={s.href} className="btn db-setup-go">Start</Link>}
          </li>
        ))}
      </ol>
      <button type="button" className="db-ghost" onClick={() => startTour()}>👀 Take a quick tour of the app</button>
    </div>
  );
}
