"use client";

import { useRef, useState } from "react";
import { toCanvas } from "@/lib/client/recolor";
import { addPhotoProduct, refreshProducts } from "../actions";
import { suggestProduct } from "./fabric-action";

type Row = {
  id: string;
  file: File;
  thumb: string;
  name: string;
  price: string;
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

const MAX = 30;

/** Shrink a phone photo before upload: fast on mobile data, and well under the upload limit. */
async function shrink(file: File, max: number, quality = 0.82) {
  const c = await toCanvas(file, max);
  const blob: Blob = await new Promise((ok) => c.toBlob((b) => ok(b!), "image/jpeg", quality));
  return { file: new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }), canvas: c };
}

/** File name "maroon_silk_saree.jpg" -> "Maroon silk saree"; camera names like IMG_2031 -> "". */
function nameFromFile(f: File) {
  const base = f.name.replace(/\.\w+$/, "").replace(/[_\-.]+/g, " ").trim();
  if (!base || /^(img|dsc|pxl|image|photo|whatsapp|screenshot|wa)\b|^\d/i.test(base)) return "";
  return base.charAt(0).toUpperCase() + base.slice(1);
}

export function BulkPhotos({ word, shopKind, categories }: { word: string; shopKind: string; categories: string[] }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const patch = (id: string, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));

  async function pick(files: FileList | null) {
    if (!files?.length) return;
    const list = [...files].filter((f) => f.type.startsWith("image/")).slice(0, MAX - rows.length);
    if (files.length > list.length) setStatus(`Only ${MAX} photos at a time. Add the rest after saving these.`);
    const added: Row[] = [];
    for (const f of list) {
      const { file, canvas } = await shrink(f, 1280);
      added.push({
        id: crypto.randomUUID(),
        file,
        thumb: canvas.toDataURL("image/jpeg", 0.6),
        name: "",
        fileName: nameFromFile(f),
        price: "",
        category: "",
        colours: "",
        sizes: "",
        qty: "",
        guessing: true,
      });
    }
    setRows((rs) => [...rs, ...added]);
    if (input.current) input.current.value = "";
    // Free AI suggests a name and category, two photos at a time. The owner can change anything.
    const queue = [...added];
    const worker = async () => {
      for (let r = queue.shift(); r; r = queue.shift()) {
        const row = r;
        try {
          const small = await toCanvas(row.file, 384);
          const g = await suggestProduct(small.toDataURL("image/jpeg", 0.8), shopKind, categories);
          setRows((rs) =>
            rs.map((x) =>
              x.id === row.id
                ? {
                    ...x,
                    guessing: false,
                    name: x.name || g?.name || x.fileName,
                    category: x.category || g?.category || "",
                    colours: x.colours || g?.colour || "",
                  }
                : x,
            ),
          );
        } catch {
          setRows((rs) => rs.map((x) => (x.id === row.id ? { ...x, guessing: false, name: x.name || x.fileName } : x)));
        }
      }
    };
    await Promise.all([worker(), worker()]);
  }

  async function saveAll() {
    const todo = rows.filter((r) => r.state !== "done");
    const missing = todo.filter((r) => !r.name.trim() || r.price.trim() === "" || isNaN(Number(r.price)));
    if (missing.length) {
      setStatus(`Please fill the name and price for ${missing.length === 1 ? "1 photo" : `${missing.length} photos`} (marked in red).`);
      return;
    }
    setBusy(true);
    let ok = 0;
    for (const r of todo) {
      patch(r.id, { state: "saving", error: undefined });
      setStatus(`Adding ${ok + 1} of ${todo.length}…`);
      const fd = new FormData();
      fd.set("name", r.name.trim());
      fd.set("price", r.price.trim());
      fd.set("category", r.category.trim());
      fd.set("colours", r.colours);
      fd.set("sizes", r.sizes);
      fd.set("qty", r.qty.trim());
      fd.set("photo", r.file);
      try {
        await addPhotoProduct(fd);
        patch(r.id, { state: "done" });
        ok++;
      } catch (e) {
        patch(r.id, { state: "error", error: (e as Error).message });
      }
    }
    await refreshProducts();
    setBusy(false);
    const failed = todo.length - ok;
    if (!failed) {
      setRows([]);
      setStatus(`✅ ${ok} ${ok === 1 ? word : word + "s"} added with photos. They're on your shop page now.`);
    } else {
      setRows((rs) => rs.filter((r) => r.state !== "done"));
      setStatus(`${ok} added. ${failed} didn't save, see the message on each one and try again.`);
    }
  }

  const bad = (r: Row) => !busy && status.startsWith("Please") && (!r.name.trim() || r.price.trim() === "" || isNaN(Number(r.price)));

  return (
    <div className="card bp" style={{ marginTop: 16 }}>
      <h2 style={{ marginTop: 0 }}>📷 Add many {word}s from photos</h2>
      <p className="muted">
        Pick up to {MAX} photos at once from your gallery. AI suggests a name, category and colour for each one. You add the price, and if you like, colours, sizes and quantity.
        Separate several with commas. Quantity is for each colour and size; leave it empty for unlimited.
      </p>
      <label className="btn">
        📷 Choose photos
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => pick(e.target.files)} disabled={busy} />
      </label>

      {rows.length > 0 && (
        <div className="bp-list">
          {rows.map((r) => (
            <div key={r.id} className={`bp-row${bad(r) ? " bad" : ""}`}>
              <img src={r.thumb} alt="" className="bp-thumb" />
              <div className="bp-fields">
                <input
                  value={r.name}
                  placeholder={r.guessing ? "AI is suggesting a name…" : "Name"}
                  onChange={(e) => patch(r.id, { name: e.target.value })}
                  aria-label="Name"
                />
                <div className="bp-two">
                  <input
                    value={r.price}
                    inputMode="decimal"
                    placeholder="Price ₹"
                    onChange={(e) => patch(r.id, { price: e.target.value.replace(/[^\d.]/g, "") })}
                    aria-label="Price"
                  />
                  <input
                    value={r.category}
                    placeholder={r.guessing ? "…" : "Category"}
                    onChange={(e) => patch(r.id, { category: e.target.value })}
                    aria-label="Category"
                  />
                </div>
                <div className="bp-three">
                  <input
                    value={r.colours}
                    placeholder="Colours: Red, Blue"
                    onChange={(e) => patch(r.id, { colours: e.target.value })}
                    aria-label="Colours"
                  />
                  <input
                    value={r.sizes}
                    placeholder="Sizes: M, L, XL"
                    onChange={(e) => patch(r.id, { sizes: e.target.value })}
                    aria-label="Sizes"
                  />
                  <input
                    value={r.qty}
                    inputMode="numeric"
                    placeholder={r.colours.trim() || r.sizes.trim() ? "Qty each" : "Qty"}
                    onChange={(e) => patch(r.id, { qty: e.target.value.replace(/\D/g, "") })}
                    aria-label="Quantity"
                  />
                </div>
                {r.state === "saving" && <span className="muted bp-note">Adding…</span>}
                {r.state === "error" && <span className="bp-note warn">{r.error}</span>}
              </div>
              {!busy && (
                <button type="button" className="secondary bp-x" aria-label="Remove" onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}>
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {rows.length > 0 && (
        <p>
          <button type="button" onClick={saveAll} disabled={busy}>
            {busy ? "Adding…" : `Add all ${rows.length}`}
          </button>
        </p>
      )}
      {status && <p className="muted" style={{ marginBottom: 0 }}>{status}</p>}
    </div>
  );
}
