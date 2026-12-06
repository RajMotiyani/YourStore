"use client";
import { useState } from "react";

/** Welcome message box with ready-made examples the owner can tap to use. */
export function WelcomeEditor({ initial, examples }: { initial: string; examples: { title: string; text: string }[] }) {
  const [text, setText] = useState(initial);
  const preview = text.replace(/\{name\}/gi, "Priya").trim();
  return (
    <>
      <div className="field">
        <label>Your welcome message (leave empty to let the bot write its own greeting)</label>
        <textarea name="welcome_message" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="Tap an example below, then change it as you like." />
        <div className="muted">
          Write <b>{"{name}"}</b> where the customer&apos;s first name should go. *Stars* make text bold on WhatsApp.
        </div>
      </div>
      {preview && (
        <div className="field">
          <label>Preview (customer named Priya)</label>
          <div className="db-wpreview">
            {preview.split(/(\*[^*\n]+\*)/g).map((t, i) => (/^\*[^*\n]+\*$/.test(t) ? <b key={i}>{t.slice(1, -1)}</b> : t))}
          </div>
        </div>
      )}
      <label>Examples for your shop. Tap one to use it.</label>
      <div className="db-wexamples">
        {examples.map((ex) => (
          <button key={ex.title} type="button" className={`db-wexample${text === ex.text ? " on" : ""}`} onClick={() => setText(ex.text)}>
            <b>{ex.title}</b>
            <span>{ex.text.replace(/\{name\}/gi, "Priya")}</span>
          </button>
        ))}
      </div>
    </>
  );
}
