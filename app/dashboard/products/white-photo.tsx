"use client";

// TEST ONLY (branch test/white-background): the product photo picker with a
// "Make background white" option. The work runs on the shopkeeper's device.

import { useEffect, useRef, useState } from "react";
import { useT } from "../lang";
import { MODEL_MB, modelSaved, whiteBackground } from "@/lib/white-bg";

type State =
  | { kind: "idle" }
  | { kind: "download"; pct: number }
  | { kind: "working"; pct: number }
  | { kind: "done"; before: string; after: string; secs: number }
  | { kind: "failed" };

export default function WhitePhoto({ label }: { label: string }) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const [white, setWhite] = useState(true);
  const [saved, setSaved] = useState<boolean | null>(null);
  const [state, setState] = useState<State>({ kind: "idle" });
  const busy = state.kind === "download" || state.kind === "working";
  const busyRef = useRef(false);
  busyRef.current = busy;

  useEffect(() => { modelSaved().then(setSaved); }, []);

  // Don't let the form be saved while the photo is still being cleaned.
  useEffect(() => {
    const form = input.current?.form;
    if (!form) return;
    const stop = (e: Event) => { if (busyRef.current) { e.preventDefault(); e.stopPropagation(); } };
    form.addEventListener("submit", stop, true);
    return () => form.removeEventListener("submit", stop, true);
  }, []);

  async function onPick() {
    const el = input.current;
    const file = el?.files?.[0];
    if (!el || !file || !white || file.name.startsWith("white-")) return;
    const before = URL.createObjectURL(file);
    try {
      setState({ kind: saved ? "working" : "download", pct: 0 });
      const { blob, ms } = await whiteBackground(file, (stage, pct) => setState({ kind: stage, pct }));
      const done = new File([blob], `white-${file.name.replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg" });
      const dt = new DataTransfer();
      dt.items.add(done);
      el.files = dt.files;
      setSaved(true);
      setState({ kind: "done", before, after: URL.createObjectURL(blob), secs: Math.round(ms / 100) / 10 });
    } catch (e) {
      console.error(e);
      setState({ kind: "failed" });
    }
  }

  return (
    <div className="field">
      <label>{label}</label>
      <input ref={input} name="photo" type="file" accept="image/*" onChange={onPick} disabled={busy} />
      <label className="row db-check" style={{ margin: "8px 0 0" }}>
        <input type="checkbox" checked={white} onChange={(e) => setWhite(e.target.checked)} style={{ width: "auto" }} disabled={busy} />
        {t("Make background white (like Amazon)")}
      </label>
      {white && saved === false && state.kind === "idle" && (
        <div className="muted">{t("The first time, your phone downloads about {mb} MB once. Use Wi-Fi if you can.", { mb: MODEL_MB })}</div>
      )}
      {state.kind === "download" && <div className="muted">⬇️ {t("Downloading the photo cleaner… {pct}%", { pct: state.pct })}</div>}
      {state.kind === "working" && <div className="muted">✨ {t("Making the background white… please wait")}</div>}
      {state.kind === "failed" && <div className="muted" style={{ color: "#b3261e" }}>{t("Couldn't clean this photo. The original photo will be used.")}</div>}
      {state.kind === "done" && (
        <div className="row" style={{ gap: 8, marginTop: 8, alignItems: "flex-start" }}>
          <figure style={{ margin: 0 }}><img src={state.before} alt="" width={140} height={140} style={{ objectFit: "contain", background: "#eee", borderRadius: 6 }} /><figcaption className="muted">{t("Before")}</figcaption></figure>
          <figure style={{ margin: 0 }}><img src={state.after} alt="" width={140} height={140} style={{ objectFit: "contain", border: "1px solid #ddd", borderRadius: 6 }} /><figcaption className="muted">{t("After")} · {state.secs}s</figcaption></figure>
        </div>
      )}
    </div>
  );
}
