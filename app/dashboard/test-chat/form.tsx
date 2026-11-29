"use client";

import { useEffect, useOptimistic, useRef, useTransition } from "react";
import { Messages, type Msg } from "../messages";

export function TestChat({ messages, action }: { messages: Msg[]; action: (f: FormData) => Promise<void> }) {
  const endRef = useRef<HTMLDivElement>(null);
  const [pending, startTransition] = useTransition();
  const [shown, addOptimistic] = useOptimistic(messages, (cur: Msg[], text: string) => [
    ...cur,
    { id: `pending-${cur.length}`, role: "customer", body: text, created_at: new Date().toISOString() },
    { id: `typing-${cur.length}`, role: "bot", body: "typing…", created_at: new Date().toISOString(), typing: true },
  ]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [shown.length]);

  function send(text: string) {
    if (!text || pending) return;
    const data = new FormData();
    data.set("text", text);
    startTransition(async () => {
      addOptimistic(text);
      await action(data);
    });
  }

  // Menu buttons under the bot's latest message, like WhatsApp shows them.
  const last = shown[shown.length - 1];
  const options = last && last.role === "bot" && !last.typing ? last.options ?? [] : [];

  return (
    <>
      <Messages messages={shown} />
      {options.length > 0 && (
        <div className="row" style={{ flexWrap: "wrap", gap: 8, marginTop: 8 }}>
          {options.map((o) => (
            <button key={o} type="button" className="secondary" disabled={pending} onClick={() => send(o)}>
              {o}
            </button>
          ))}
        </div>
      )}
      <div ref={endRef} />
      <form
        className="row"
        style={{ marginTop: 12 }}
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const text = String(new FormData(form).get("text") ?? "").trim();
          if (!text || pending) return;
          form.reset();
          send(text);
        }}
      >
        <input name="text" placeholder="e.g. Hi, what do you have in kurtis?" style={{ flex: 1 }} autoComplete="off" autoFocus />
        <button disabled={pending}>Send</button>
      </form>
    </>
  );
}
