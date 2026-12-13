"use client";

import { useEffect, useRef, useState } from "react";
import { toCanvas } from "@/lib/client/recolor";
import { addPhotoProduct, refreshProducts } from "../actions";
import { suggestProduct } from "./fabric-action";

type Row = {
  id: string;
  /** The original photo. Shrunk only when it is uploaded, so hundreds of photos don't fill the phone's memory. */
  file: File;
  thumb: string;
  name: string;
  price: string;
  /** The price was read from a tag in the photo (shown so the owner can check it). */
  priceFromTag: boolean;
  category: string;
  colours: string;
  sizes: string;
  qty: string;
  /** From the file name, used only if the AI can't suggest a name. */
  fileName: string;
  guessing: boolean;
  state?: "saving" | "done" | "error";
  error?: string;
};

const MAX = 500;
/** Photos looked at by AI at the same time (free AI has a per-minute limit). */
const AI_AT_ONCE = 3;
/** Photos uploaded at the same time. */
const UPLOAD_AT_ONCE = 3;
/** Rows drawn at first; more appear with "Show more", so a 500-photo list stays smooth. */
const PAGE = 60;

/** Shrink a phone photo before upload: fast on mobile data, and well under the upload limit. */
async function shrink(file: File, max: number, quality = 0.82) {
  const c = await toCanvas(file, max);
  const blob: Blob = await new Promise((ok) => c.toBlob((b) => ok(b!), "image/jpeg", quality));
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
}

/** File name "maroon_silk_saree.jpg" -> "Maroon silk saree"; camera names like IMG_2031 -> "". */
function nameFromFile(f: File) {
  const base = f.name.replace(/\.\w+$/, "").replace(/[_\-.]+/g, " ").trim();
  if (!base || /^(img|dsc|pxl|image|photo|whatsapp|screenshot|wa)\b|^\d/i.test(base)) return "";
  return base.charAt(0).toUpperCase() + base.slice(1);
}

const priceOk = (p: string) => p.trim() !== "" && !isNaN(Number(p));
const ready = (r: Row) => r.state !== "done" && r.state !== "saving" && !!r.name.trim() && priceOk(r.price);
const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

type Common = { price: string; category: string; sizes: string; qty: string };

export function BulkPhotos({ word, shopKind, categories }: { word: string; shopKind: string; categories: string[] }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [added, setAdded] = useState(0);
  const [common, setCommon] = useState<Common>({ price: "", category: "", sizes: "", qty: "" });
  const input = useRef<HTMLInputElement>(null);
  // Always-current rows for the background workers.
  const rowsRef = useRef<Row[]>([]);
  rowsRef.current = rows;
  const aiQueue = useRef<{ id: string; tries: number }[]>([]);
  const aiRunning = useRef(0);
  const stopped = useRef(false);
  useEffect(() => () => void (stopped.current = true), []);

  const patch = (id: string, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));

  /** AI suggests name, category, colour and (from a tag) price, a few photos at a time. Busy AI is retried later. */
  function runAi() {
    while (aiRunning.current < AI_AT_ONCE && aiQueue.current.length) {
      aiRunning.current++;
      const job = aiQueue.current.shift()!;
      (async () => {
        const row = rowsRef.current.find((x) => x.id === job.id);
        if (row && row.state !== "done") {
          let g = null;
          try {
            // Big enough to read a price tag, small enough to send quickly.
            const c = await toCanvas(row.file, 768);
            g = await suggestProduct(c.toDataURL("image/jpeg", 0.75), shopKind, categories);
          } catch {
            g = null;
          }
          if (!g && job.tries < 2 && !stopped.current) {
            // Free AI is busy (per-minute limit). Try this photo again a bit later.
            await sleep(15_000 * (job.tries + 1));
            aiQueue.current.push({ id: job.id, tries: job.tries + 1 });
          } else {
            setRows((rs) =>
              rs.map((x) =>
                x.id === job.id
                  ? {
                      ...x,
                      guessing: false,
                      name: x.name || g?.name || x.fileName,
                      category: x.category || g?.category || "",
                      colours: x.colours || g?.colour || "",
                      ...(x.price === "" && g?.price ? { price: String(g.price), priceFromTag: true } : {}),
                    }
                  : x,
              ),
            );
          }
        }
        aiRunning.current--;
        if (!stopped.current) runAi();
      })();
    }
  }

  async function pick(files: FileList | null) {
    if (!files?.length) return;
    const room = MAX - rows.filter((r) => r.state !== "done").length;
    const list = [...files].filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|heic)$/i.test(f.name)).slice(0, Math.max(0, room));
    if (files.length > list.length) setStatus(`Up to ${MAX} photos at a time. Add the rest after these are saved.`);
    else setStatus(`${list.length} photos added. AI is filling in names, and prices from tags it can read. You can start typing prices now.`);
    if (input.current) input.current.value = "";
    const fresh: Row[] = list.map((f) => ({
      id: crypto.randomUUID(),
      file: f,
      thumb: "",
      name: "",
      fileName: nameFromFile(f),
      price: common.price,
      priceFromTag: false,
      category: common.category,
      colours: "",
      sizes: common.sizes,
      qty: common.qty,
      guessing: true,
    }));
    setRows((rs) => [...rs, ...fresh]);
    // Small thumbnails, made one after another so the page stays responsive.
    (async () => {
      for (const r of fresh) {
        if (stopped.current) return;
        try {
          const c = await toCanvas(r.file, 160);
          patch(r.id, { thumb: c.toDataURL("image/jpeg", 0.6) });
        } catch {
          patch(r.id, { thumb: "" });
        }
      }
    })();
    aiQueue.current.push(...fresh.map((r) => ({ id: r.id, tries: 0 })));
    runAi();
  }

  /** Fill one value into every photo that doesn't have it yet. */
  function applyCommon(field: keyof Common) {
    const v = common[field].trim();
    if (!v) return;
    const n = rowsRef.current.filter((r) => r.state !== "done" && r[field].trim() === "").length;
    setRows((rs) =>
      rs.map((r) => (r.state === "done" || r[field].trim() !== "" ? r : { ...r, [field]: v, ...(field === "price" ? { priceFromTag: false } : {}) })),
    );
    setStatus(n ? `Filled ${field === "qty" ? "quantity" : field} for ${n} photo${n === 1 ? "" : "s"} that didn't have one.` : "Every photo already has one.");
  }

  /** Upload every photo that has a name and price, a few at a time, in the background. Others stay for later. */
  async function saveReady() {
    const todo = rowsRef.current.filter(ready);
    const waiting = rowsRef.current.filter((r) => r.state !== "done" && !ready(r)).length;
    if (!todo.length) {
      setStatus(waiting ? `Add a price (and name) first. ${waiting} photo${waiting === 1 ? " needs" : "s need"} one.` : "Nothing to add.");
      return;
    }
    setSaving(true);
    const queue = [...todo];
    let ok = 0, failed = 0;
    const worker = async () => {
      for (let r = queue.shift(); r; r = queue.shift()) {
        patch(r.id, { state: "saving", error: undefined });
        // Use the latest typed values (the owner may still be editing other rows).
        const cur = rowsRef.current.find((x) => x.id === r!.id) ?? r;
        try {
          const fd = new FormData();
          fd.set("name", cur.name.trim());
          fd.set("price", cur.price.trim());
          fd.set("category", cur.category.trim());
          fd.set("colours", cur.colours);
          fd.set("sizes", cur.sizes);
          fd.set("qty", cur.qty.trim());
          fd.set("photo", await shrink(cur.file, 1280));
          await addPhotoProduct(fd);
          patch(cur.id, { state: "done" });
          ok++;
          setAdded((a) => a + 1);
        } catch (e) {
          patch(cur.id, { state: "error", error: (e as Error).message });
          failed++;
        }
        setStatus(`Uploading… ${ok + failed} of ${todo.length} done.`);
      }
    };
    await Promise.all(Array.from({ length: UPLOAD_AT_ONCE }, worker));
    await refreshProducts();
    // Saved photos leave the list, so the ones still needing a price are easy to find.
    setRows((rs) => rs.filter((r) => r.state !== "done"));
    setSaving(false);
    const left = rowsRef.current.filter((r) => r.state !== "done").length;
    setStatus(
      `✅ ${ok} ${ok === 1 ? word : word + "s"} added to your shop.` +
        (failed ? ` ${failed} didn't save, see the message on each one.` : "") +
        (left - failed > 0 ? ` ${left - failed} still need a name or price.` : ""),
    );
  }

  const open = rows.filter((r) => r.state !== "done");
  const readyCount = open.filter(ready).length;
  const guessing = open.filter((r) => r.guessing).length;
  const fromTags = open.filter((r) => r.priceFromTag).length;
  const bad = (r: Row) => !saving && status.startsWith("Add a price") && !ready(r);

  return (
    <div className="card bp" style={{ marginTop: 16 }}>
      <h2 style={{ marginTop: 0 }}>📷 Add many {word}s from photos</h2>
      <p className="muted">
        Pick up to {MAX} photos at once from your gallery or computer. AI suggests a name, category and colour for each one,
        and <b>reads the price if a price tag is visible in the photo</b>. Tip: photograph each piece with its tag showing and you won&apos;t need to type prices.
      </p>
      <label className="btn">
        📷 Choose photos
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => pick(e.target.files)} />
      </label>
      {added > 0 && <span className="muted" style={{ marginLeft: 10 }}>{added} added so far</span>}

      {open.length > 0 && (
        <>
          <div className="bp-common">
            <b>Same for all photos?</b> <span className="muted">Fill once and press Apply. Only empty boxes are filled.</span>
            <div className="bp-common-grid">
              {(
                [
                  ["price", "Price ₹", "decimal"],
                  ["category", "Category", "text"],
                  ["sizes", "Sizes: M, L, XL", "text"],
                  ["qty", "Qty each", "numeric"],
                ] as const
              ).map(([f, ph, mode]) => (
                <div className="bp-apply" key={f}>
                  <input
                    value={common[f]}
                    inputMode={mode}
                    placeholder={ph}
                    aria-label={`${ph} for all photos`}
                    onChange={(e) => {
                      const v = f === "price" ? e.target.value.replace(/[^\d.]/g, "") : f === "qty" ? e.target.value.replace(/\D/g, "") : e.target.value;
                      setCommon((c) => ({ ...c, [f]: v }));
                    }}
                  />
                  <button type="button" className="secondary" onClick={() => applyCommon(f)} disabled={!common[f].trim()}>
                    Apply
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bp-stats">
            <span><b>{open.length}</b> photos</span>
            <span><b>{readyCount}</b> ready</span>
            {guessing > 0 && <span>AI looking at <b>{guessing}</b>…</span>}
            {fromTags > 0 && <span>🏷️ <b>{fromTags}</b> prices read from tags</span>}
          </div>

          <div className="bp-list">
            {open.slice(0, shown).map((r) => (
              <div key={r.id} className={`bp-row${bad(r) ? " bad" : ""}${r.state === "saving" ? " saving" : ""}`}>
                {r.thumb ? <img src={r.thumb} alt="" className="bp-thumb" /> : <div className="bp-thumb bp-thumb-wait" />}
                <div className="bp-fields">
                  <input
                    value={r.name}
                    placeholder={r.guessing ? "AI is suggesting a name…" : "Name"}
                    onChange={(e) => patch(r.id, { name: e.target.value })}
                    aria-label="Name"
                  />
                  <div className="bp-two">
                    <div className="bp-price">
                      <input
                        value={r.price}
                        inputMode="decimal"
                        placeholder={r.guessing ? "Price ₹ (checking tag…)" : "Price ₹"}
                        onChange={(e) => patch(r.id, { price: e.target.value.replace(/[^\d.]/g, ""), priceFromTag: false })}
                        aria-label="Price"
                      />
                      {r.priceFromTag && <span className="bp-tag" title="Read from the price tag in the photo. Please check it.">🏷️ from tag</span>}
                    </div>
                    <input
                      value={r.category}
                      placeholder={r.guessing ? "…" : "Category"}
                      onChange={(e) => patch(r.id, { category: e.target.value })}
                      aria-label="Category"
                    />
                  </div>
                  <div className="bp-three">
                    <input value={r.colours} placeholder="Colours: Red, Blue" onChange={(e) => patch(r.id, { colours: e.target.value })} aria-label="Colours" />
                    <input value={r.sizes} placeholder="Sizes: M, L, XL" onChange={(e) => patch(r.id, { sizes: e.target.value })} aria-label="Sizes" />
                    <input
                      value={r.qty}
                      inputMode="numeric"
                      placeholder={r.colours.trim() || r.sizes.trim() ? "Qty each" : "Qty"}
                      onChange={(e) => patch(r.id, { qty: e.target.value.replace(/\D/g, "") })}
                      aria-label="Quantity"
                    />
                  </div>
                  {r.state === "saving" && <span className="muted bp-note">Uploading…</span>}
                  {r.state === "error" && <span className="bp-note warn">{r.error}</span>}
                </div>
                {r.state !== "saving" && (
                  <button type="button" className="secondary bp-x" aria-label="Remove" onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}>
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>
          {open.length > shown && (
            <p>
              <button type="button" className="secondary" onClick={() => setShown((s) => s + PAGE)}>
                Show {Math.min(PAGE, open.length - shown)} more ({open.length - shown} hidden)
              </button>
            </p>
          )}

          <div className="bp-bar">
            <button type="button" onClick={saveReady} disabled={saving || readyCount === 0}>
              {saving ? "Uploading…" : readyCount === open.length ? `Add all ${readyCount}` : `Add ${readyCount} ready`}
            </button>
            {!saving && readyCount < open.length && (
              <span className="muted">{open.length - readyCount} still need a name or price{guessing > 0 ? " (AI is still filling names)" : ""}. Add the ready ones now and finish the rest after.</span>
            )}
            {!saving && (
              <button type="button" className="secondary" onClick={() => { setRows((rs) => rs.filter((r) => r.state === "saving")); aiQueue.current = []; setStatus(""); }}>
                Clear list
              </button>
            )}
          </div>
        </>
      )}
      {status && <p className="muted" style={{ marginBottom: 0 }}>{status}</p>}
    </div>
  );
}
