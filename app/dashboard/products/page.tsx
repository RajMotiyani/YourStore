import Link from "next/link";
import { getOwnerShop } from "@/lib/shop";
import { businessType } from "@/lib/businessTypes";
import { ColourStudio } from "./colour-studio";
import { AddOptionRow } from "./add-row";
import { BulkPhotos } from "./bulk-photos";
import { adjustShopStock, deleteProduct, importProducts, saveProduct, toggleStock } from "../actions";
import { availableQty, rupees, stockLabel, type Product, type Variant } from "@/lib/types";

const BLANK_ROWS = 3; // empty rows shown at first
const MORE_ROWS = 20; // extra rows that "+ Add another" reveals one by one

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ edit?: string; saved?: string }> }) {
  const { edit, saved } = await searchParams;
  const { supabase, shop } = await getOwnerShop();
  const bt = businessType(shop.business_type);
  const { data } = await supabase.from("products").select("*").eq("shop_id", shop.id).order("category").order("name");
  const products = (data ?? []) as Product[];
  const editing = products.find((p) => p.id === edit);

  const showOptStock = bt.optionsHaveStock || (editing?.variants ?? []).some((v) => v.stock !== null);
  const showOptPrice = bt.optionsHavePrice || (editing?.variants ?? []).some((v) => v.price !== null && v.price !== undefined);
  const rows: (Variant | null)[] = [...(editing?.variants ?? []), ...Array(BLANK_ROWS + MORE_ROWS).fill(null)];
  const shownRows = (editing?.variants.length ?? 0) + BLANK_ROWS;
  const colourShop = /colou?r/i.test(bt.optionsLabel);
  const word = bt.itemWord.toLowerCase();

  return (
    <>
      <h1>Catalogue</h1>
      {!shop.business_type && (
        <div className="notice">
          Tell us what kind of shop you run in <Link href="/dashboard/settings">Settings</Link> and this page will show the
          right fields for it (sizes for cakes, colours for clothes, service types for laundry...).
        </div>
      )}

      {saved && !editing && <div className="card" style={{ borderColor: "var(--brand, #128c7e)" }}>✅ Saved <b>{saved}</b>. It&apos;s on your shop page now. Add the next one below.</div>}
      <details className="card db-add" open={!!editing || products.length === 0} key={editing?.id ?? "new"}>
      <summary>{editing ? `✏️ Edit ${editing.name}` : `➕ Add a ${word}`}</summary>
      <form action={saveProduct}>
        <input type="hidden" name="id" value={editing?.id ?? ""} />
        <div className="grid">
          <div className="field"><label>Name</label><input name="name" required defaultValue={editing?.name} placeholder={bt.namePlaceholder} /></div>
          <div className="field"><label>Price (₹){showOptPrice ? ", or starting price" : ""}</label><input name="price" type="number" step="0.01" min="0" required defaultValue={editing?.price} /></div>
          {bt.usesUnit && (
            <div className="field">
              <label>Unit</label>
              <input name="unit" list="units" defaultValue={editing?.unit} placeholder={bt.unitSuggestions[0]} />
              <datalist id="units">{bt.unitSuggestions.map((u) => <option key={u} value={u} />)}</datalist>
            </div>
          )}
          {bt.tracksStock && (
            <div className="field">
              <label>Stock quantity</label>
              <input name="stock_qty" type="number" min="0" step="1" defaultValue={editing?.stock_qty ?? ""} placeholder="Unlimited" />
              <div className="muted">{bt.stockHint}</div>
            </div>
          )}
          <div className="field"><label>Category</label><input name="category" defaultValue={editing?.category} placeholder={bt.categoryPlaceholder} /></div>
          <div className="field">
            <label>Photo {editing?.image_url ? "(choose a new one to replace)" : "(optional, under 5 MB)"}</label>
            <input name="photo" type="file" accept="image/*" />
          </div>
        </div>
        {editing?.image_url && (
          <div className="row" style={{ marginBottom: 12 }}>
            <img src={editing.image_url} alt="" width={64} height={64} style={{ objectFit: "cover", borderRadius: 6 }} />
            <label className="row" style={{ margin: 0 }}><input type="checkbox" name="remove_photo" style={{ width: "auto" }} /> Remove photo</label>
          </div>
        )}
        <div className="field"><label>Description</label><textarea name="description" defaultValue={editing?.description} placeholder={bt.descriptionPlaceholder} /></div>

        <div className="field">
          <label style={{ fontWeight: 600, color: "var(--ink)" }}>{bt.optionsLabel} (optional)</label>
          <div className="muted" style={{ marginBottom: 6 }}>{bt.optionsHelp}</div>
          <div className="db-scroll">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                {showOptStock && <th>Stock (empty = unlimited)</th>}
                {showOptPrice && <th>Price ₹ (empty = main price)</th>}
                <th>Photo</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((v, n) => {
                const ex = bt.optionExamples[n - (editing?.variants.length ?? 0)];
                return (
                  <tr key={n} hidden={n >= shownRows} data-more={n >= shownRows ? "" : undefined}>
                    <td>
                      <input name={`opt_name_${n}`} style={{ minWidth: 120 }} defaultValue={v?.name ?? ""} placeholder={!v && ex ? `e.g. ${ex.name}` : ""} />
                      <input type="hidden" name={`opt_old_${n}`} value={v?.name ?? ""} />
                    </td>
                    {showOptStock && (
                      <td><input name={`opt_stock_${n}`} type="number" min="0" step="1" defaultValue={v?.stock ?? ""} placeholder={!v && ex?.stock ? ex.stock : ""} /></td>
                    )}
                    {showOptPrice && (
                      <td><input name={`opt_price_${n}`} type="number" min="0" step="0.01" defaultValue={v?.price ?? ""} placeholder={!v && ex?.price ? ex.price : ""} /></td>
                    )}
                    {(
                      <td>
                        <div className="row" style={{ flexWrap: "nowrap" }}>
                          {v?.image_url && (
                            <a href={v.image_url} target="_blank" rel="noreferrer" title="Open the full photo">
                              <img src={v.image_url} alt="" width={36} height={36} style={{ objectFit: "cover", borderRadius: 6 }} />
                            </a>
                          )}
                          <input name={`opt_photo_${n}`} type="file" accept="image/*" style={{ width: "auto" }} />
                          <input type="hidden" name={`opt_preview_${n}`} defaultValue="" />
                          <input type="file" name={`opt_swatch_${n}`} accept="image/*" hidden />
                          {v?.preview && <span className="muted" style={{ fontSize: 12, whiteSpace: "nowrap" }} title="Made with Make colour photos">🎨 made from main photo</span>}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
          <AddOptionRow label={colourShop ? "+ Add another colour / size" : "+ Add another row"} />
          {colourShop && <ColourStudio mainImage={editing?.image_url || undefined} />}
        </div>

        <div className="row">
          <label className="row" style={{ margin: 0 }}><input type="checkbox" name="in_stock" defaultChecked={editing?.in_stock ?? true} style={{ width: "auto" }} /> Selling now</label>
          <span className="spacer" />
          <button>{editing ? "Save changes" : `Add ${word}`}</button>
          {editing && <a href="/dashboard/products">Cancel</a>}
        </div>
      </form>
      </details>

      {products.length === 0 ? (
        <p className="muted">Nothing here yet. Add a few, or paste a list below.</p>
      ) : (
        <>
          <h2>{products.length} {products.length === 1 ? word : bt.itemWord.toLowerCase() + "s"}</h2>
          <div className="db-plist">
            {products.map((p) => {
              const total = availableQty(p);
              return (
                <div key={p.id} className={`db-prod${p.in_stock ? "" : " off"}`}>
                  <a className="db-prod-img" href={`/dashboard/products?edit=${p.id}`}>
                    {p.image_url ? <img src={p.image_url} alt="" /> : <span>+ photo</span>}
                  </a>
                  <div style={{ minWidth: 0 }}>
                    <div className="db-prod-name">{p.name}</div>
                    <div className="db-prod-meta">
                      <b style={{ color: "var(--ink)" }}>{rupees(p.price)}</b>
                      {p.unit ? ` ${p.unit}` : ""}
                      {p.category ? ` · ${p.category}` : ""}
                      {(p.variants ?? []).length === 0 && (
                        <span className={total === 0 ? "error" : undefined}> · {stockLabel(total) || "unlimited"}</span>
                      )}
                    </div>
                    {(p.variants ?? []).length > 0 && (
                      <div className="db-prod-opts">
                        {p.variants.map((v) => {
                          const q = availableQty(p, v.name);
                          return (
                            <span key={v.name} className={`db-opt${q === 0 ? " out" : q !== null && q <= 2 ? " low" : ""}`}>
                              {v.name}
                              {v.price !== null && v.price !== undefined ? ` ${rupees(v.price)}` : ""}
                              {q !== null && q > 0 ? ` · ${q}` : ""}
                            </span>
                          );
                        })}
                      </div>
                    )}
                    {(() => {
                      // Only things with a counted stock can be sold at the counter.
                      const counted = (p.variants ?? []).length
                        ? p.variants.filter((v) => v.stock !== null && v.stock !== undefined).map((v) => ({ key: v.name, label: v.name, q: Math.max(0, v.stock ?? 0) }))
                        : p.stock_qty !== null && p.stock_qty !== undefined
                          ? [{ key: "", label: "Stock", q: Math.max(0, p.stock_qty) }]
                          : [];
                      if (!counted.length) return null;
                      return (
                        <details className="db-sold">
                          <summary>🛒 Sold in shop</summary>
                          {counted.map((c) => (
                            <div key={c.key} className="db-sold-row">
                              <span>{c.label}: <b>{c.q}</b> left</span>
                              <form action={adjustShopStock}>
                                <input type="hidden" name="id" value={p.id} />
                                <input type="hidden" name="variant" value={c.key} />
                                <input type="hidden" name="delta" value="+1" />
                                <button className="secondary" title="Got one back (return or new stock)">+1</button>
                              </form>
                              <form action={adjustShopStock}>
                                <input type="hidden" name="id" value={p.id} />
                                <input type="hidden" name="variant" value={c.key} />
                                <input type="hidden" name="delta" value="-1" />
                                <button disabled={c.q === 0} title="Sold one at the counter">−1 Sold</button>
                              </form>
                            </div>
                          ))}
                        </details>
                      );
                    })()}
                    <div className="db-prod-actions">
                      <form action={toggleStock}>
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="in_stock" value={String(!p.in_stock)} />
                        <button className="secondary" title="Turn selling on or off without changing stock">
                          {p.in_stock ? "🟢 Selling" : "⏸ Paused"}
                        </button>
                      </form>
                      <a className="btn" href={`/dashboard/products?edit=${p.id}`}>Edit</a>
                      <details className="db-del">
                        <summary>Delete</summary>
                        <form action={deleteProduct}>
                          <input type="hidden" name="id" value={p.id} />
                          <button className="danger">Yes, delete</button>
                        </form>
                      </details>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <BulkPhotos word={word} shopKind={shop.business_type || "general"} categories={[...new Set(products.map((p) => p.category).filter(Boolean))]} />
      <form action={importProducts} className="card" style={{ marginTop: 16 }}>
        <h2 style={{ marginTop: 0 }}>Bulk add by typing</h2>
        <p className="muted">One per line: name, price, category, description</p>
        <textarea name="csv" rows={5} placeholder={bt.sampleBulk} />
        <p><button>Add all</button></p>
      </form>
    </>
  );
}
