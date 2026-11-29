import Link from "next/link";
import { getOwnerShop } from "@/lib/shop";
import { businessType } from "@/lib/businessTypes";
import { deleteProduct, importProducts, saveProduct, toggleStock } from "../actions";
import { availableQty, rupees, stockLabel, type Product, type Variant } from "@/lib/types";

const BLANK_ROWS = 3;

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const { edit } = await searchParams;
  const { supabase, shop } = await getOwnerShop();
  const bt = businessType(shop.business_type);
  const { data } = await supabase.from("products").select("*").eq("shop_id", shop.id).order("category").order("name");
  const products = (data ?? []) as Product[];
  const editing = products.find((p) => p.id === edit);

  const showOptStock = bt.optionsHaveStock || (editing?.variants ?? []).some((v) => v.stock !== null);
  const showOptPrice = bt.optionsHavePrice || (editing?.variants ?? []).some((v) => v.price !== null && v.price !== undefined);
  const rows: (Variant | null)[] = [...(editing?.variants ?? []), ...Array(BLANK_ROWS).fill(null)];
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

      <form action={saveProduct} className="card" key={editing?.id ?? "new"}>
        <h2 style={{ marginTop: 0 }}>{editing ? `Edit ${editing.name}` : `Add a ${word}`}</h2>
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
          <table>
            <thead>
              <tr>
                <th>Name</th>
                {showOptStock && <th>Stock (empty = unlimited)</th>}
                {showOptPrice && <th>Price ₹ (empty = main price)</th>}
                {editing && <th>Photo</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((v, n) => {
                const ex = bt.optionExamples[n - (editing?.variants.length ?? 0)];
                return (
                  <tr key={n}>
                    <td>
                      <input name={`opt_name_${n}`} defaultValue={v?.name ?? ""} placeholder={!v && ex ? `e.g. ${ex.name}` : ""} />
                      <input type="hidden" name={`opt_old_${n}`} value={v?.name ?? ""} />
                    </td>
                    {showOptStock && (
                      <td><input name={`opt_stock_${n}`} type="number" min="0" step="1" defaultValue={v?.stock ?? ""} placeholder={!v && ex?.stock ? ex.stock : ""} /></td>
                    )}
                    {showOptPrice && (
                      <td><input name={`opt_price_${n}`} type="number" min="0" step="0.01" defaultValue={v?.price ?? ""} placeholder={!v && ex?.price ? ex.price : ""} /></td>
                    )}
                    {editing && (
                      <td>
                        <div className="row" style={{ flexWrap: "nowrap" }}>
                          {v?.image_url && <img src={v.image_url} alt="" width={36} height={36} style={{ objectFit: "cover", borderRadius: 6 }} />}
                          <input name={`opt_photo_${n}`} type="file" accept="image/*" style={{ width: "auto" }} />
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="muted" style={{ marginTop: 4 }}>
            Need more rows? Save, then click Edit: {BLANK_ROWS} new empty rows appear each time.
            {!editing && " Photos for each option can be added after saving."}
          </div>
        </div>

        <div className="row">
          <label className="row" style={{ margin: 0 }}><input type="checkbox" name="in_stock" defaultChecked={editing?.in_stock ?? true} style={{ width: "auto" }} /> Selling now</label>
          <span className="spacer" />
          <button>{editing ? "Save changes" : `Add ${word}`}</button>
          {editing && <a href="/dashboard/products">Cancel</a>}
        </div>
      </form>

      {products.length === 0 ? (
        <p className="muted">Nothing here yet. Add a few, or paste a list below.</p>
      ) : (
        <table>
          <thead><tr><th>{bt.itemWord}</th><th>Category</th><th>Price</th><th>{bt.tracksStock || bt.optionsHaveStock ? "Stock" : "Options"}</th><th>Selling</th><th></th></tr></thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td>
                  <div className="row" style={{ flexWrap: "nowrap" }}>
                    {p.image_url ? (
                      <img src={p.image_url} alt="" width={48} height={48} style={{ objectFit: "cover", borderRadius: 6 }} />
                    ) : (
                      <a href={`/dashboard/products?edit=${p.id}`} className="muted" style={{ width: 48, fontSize: 11 }}>+ photo</a>
                    )}
                    <div><b>{p.name}</b><div className="muted">{p.description}</div></div>
                  </div>
                </td>
                <td>{p.category}</td>
                <td>{rupees(p.price)}{p.unit ? <span className="muted"> {p.unit}</span> : null}</td>
                <td>
                  {(p.variants ?? []).length > 0 ? (
                    p.variants.map((v) => (
                      <div key={v.name} className={availableQty(p, v.name) === 0 ? "error" : undefined}>
                        {v.name}
                        {v.price !== null && v.price !== undefined ? ` · ${rupees(v.price)}` : ""}
                        {stockLabel(availableQty(p, v.name)) ? ` · ${stockLabel(availableQty(p, v.name))}` : ""}
                      </div>
                    ))
                  ) : (
                    <span className={availableQty(p) === 0 ? "error" : undefined}>{stockLabel(availableQty(p)) || "unlimited"}</span>
                  )}
                </td>
                <td>
                  <form action={toggleStock}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="in_stock" value={String(!p.in_stock)} />
                    <button className="secondary" title="Turn selling on or off without changing stock">{p.in_stock ? "On" : "Paused"}</button>
                  </form>
                </td>
                <td className="row">
                  <a href={`/dashboard/products?edit=${p.id}`}>Edit</a>
                  <form action={deleteProduct}><input type="hidden" name="id" value={p.id} /><button className="danger">Delete</button></form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <form action={importProducts} className="card" style={{ marginTop: 16 }}>
        <h2 style={{ marginTop: 0 }}>Bulk add</h2>
        <p className="muted">One per line: name, price, category, description</p>
        <textarea name="csv" rows={5} placeholder={bt.sampleBulk} />
        <p><button>Add all</button></p>
      </form>
    </>
  );
}
