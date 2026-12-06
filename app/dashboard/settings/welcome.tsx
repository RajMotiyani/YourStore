"use client";
import { useEffect, useRef, useState } from "react";

type Example = { title: string; text: string };

const realName = (n: string) => (n.trim() && n.trim() !== "My Shop" ? n.trim() : "");

/**
 * Welcome message box with ready-made examples the owner can tap to use.
 * The examples follow the shop name and type typed above, as they are typed.
 * {shop} in the text becomes the shop's name when the message is sent.
 */
export function WelcomeEditor({ initial, examplesByType }: { initial: string; examplesByType: Record<string, Example[]> }) {
  // Older messages were saved with the default name written in.
  const [text, setText] = useState(initial.replace(/\bMy Shop\b/g, "{shop}"));
  const [shopName, setShopName] = useState("");
  const [kind, setKind] = useState("");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const form = box.current?.closest("form");
    if (!form) return;
    const read = () => {
      setShopName(realName(form.querySelector<HTMLInputElement>('input[name="name"]')?.value ?? ""));
      setKind(form.querySelector<HTMLSelectElement>('select[name="business_type"]')?.value ?? "");
    };
    read();
    form.addEventListener("input", read);
    form.addEventListener("change", read);
    return () => {
      form.removeEventListener("input", read);
      form.removeEventListener("change", read);
    };
  }, []);

  const fill = (t: string) => t.replace(/\{shop\}/gi, shopName || "your shop").replace(/\{name\}/gi, "Priya");
  const examples = examplesByType[kind] ?? examplesByType[""] ?? [];
  const preview = fill(text).trim();

  return (
    <div ref={box}>
      <div className="field">
        <label>Your welcome message (if empty, the first example below is used)</label>
        <textarea name="welcome_message" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="Tap an example below, then change it as you like." />
        <div className="muted">
          Write <b>{"{name}"}</b> where the customer&apos;s first name should go and <b>{"{shop}"}</b> for your shop&apos;s name. *Stars* make text bold on WhatsApp.
        </div>
      </div>
      {!shopName ? (
        <p className="cs-note warn">Type your shop name above first. The welcome messages will use it.</p>
      ) : (
        <>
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
                <span>{fill(ex.text)}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
