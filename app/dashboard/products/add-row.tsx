"use client";

import { useRef, useState } from "react";

/** Shows the next hidden row of the options table, so a product can have as many colours as it needs. */
export function AddOptionRow({ label }: { label: string }) {
  const btn = useRef<HTMLButtonElement>(null);
  const [left, setLeft] = useState(true);

  function add() {
    const form = btn.current?.closest("form");
    const row = form?.querySelector<HTMLTableRowElement>("tr[data-more][hidden]");
    if (!row) return setLeft(false);
    row.hidden = false;
    row.querySelector<HTMLInputElement>('input[name^="opt_name_"]')?.focus();
    if (!form?.querySelector("tr[data-more][hidden]")) setLeft(false);
  }

  if (!left) return <div className="muted" style={{ marginTop: 6 }}>That&apos;s the most rows at once. Save, then edit to add more.</div>;
  return (
    <button type="button" ref={btn} className="secondary" onClick={add} style={{ marginTop: 8 }}>
      {label}
    </button>
  );
}
