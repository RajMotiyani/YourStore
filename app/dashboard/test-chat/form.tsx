"use client";
import { useEffect, useOptimistic, useRef, useTransition } from "react";
import { Messages, type Msg } from "../messages";

/**
 * Chat box for the test page. The typed message appears in the chat straight
 * away and the input clears, with a "typing..." bubble until the bot replies.
 */
export function TestChat({ messages, action }: { messages: Msg[]; action: (f: FormData) => Promise<void> }) {
  const formRef = useRef<HTMLFormElement>(null);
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

  return (
    <>
      <Messages messages={shown} />
      <div ref={endRef} />
      <form
        ref={formRef}
        className="row"
        style={{ marginTop: 12 }}
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const data = new FormData(form);
          const text = String(data.get("text") ?? "").trim();
          if (!text || pending) return;
          form.reset(); // clear the box immediately
          startTransition(async () => {
            addOptimistic(text);
            await action(data);
          });
        }}
      >
        <input name="text" placeholder="e.g. Hi, what do you have in kurtis?" style={{ flex: 1 }} autoComplete="off" autoFocus />
        <button disabled={pending}>Send</button>
      </form>
    </>
  );
}
