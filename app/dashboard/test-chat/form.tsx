"use client";
import { useRef } from "react";
import { useFormStatus } from "react-dom";

function Send() {
  const { pending } = useFormStatus();
  return <button disabled={pending}>{pending ? "Bot is typing..." : "Send"}</button>;
}

export function TestChatForm({ action }: { action: (f: FormData) => Promise<void> }) {
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={ref}
      action={async (f) => {
        await action(f);
        ref.current?.reset();
      }}
      className="row"
      style={{ marginTop: 12 }}
    >
      <input name="text" placeholder="e.g. Hi, chocolate cake ka price kya hai?" style={{ flex: 1 }} autoComplete="off" autoFocus />
      <Send />
    </form>
  );
}
