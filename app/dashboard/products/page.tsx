import { getOwnerShop } from "@/lib/shop";
import { deleteProduct, importProducts, saveProduct, toggleStock } from "../actions";
import { rupees, type Product } from "@/lib/types";

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const { edit } = await searchParams;
  const { supabase, shop } = await getOwnerShop();
  const { data } = await supabase.from("products").select("*").eq("shop_id", shop.id).order("category").order("name");
  const products = (data ?? []) as Product[];
  const editing = products.find((p) => p.id === edit);

  return (
    <>
      <h1>Catalogue</h1>
      <form action={saveProduct} className="card" key={editing?.id ?? "new"}>
        <h2 style={{ marginTop: 0 }}>{editing ? `Edit ${editing.name}` : "Add a product"}</h2>
        <input type="hidden" name="id" value={editing?.id ?? ""} />
        <div className="grid">
          <div className="field"><label>Name</label><input name="name" required defaultValue={editing?.name} placeholder="Chocolate truffle cake (1 kg)" /></div>
          <div className="field"><label>Price (₹)</label><input name="price" type="number" step="0.01" min="0" required defaultValue={editing?.price} /></div>
          <div className="field"><label>Category</label><input name="category" defaultValue={editing?.category} placeholder="Cakes" /></div>
          <div className="field"><label>Image URL (optional)</label><input name="image_url" defaultValue={editing?.image_url} /></div>
        </div>
        <div className="field"><label>Description (flavours, sizes, eggless?, how many it serves)</label><textarea name="description" defaultValue={editing?.description} /></div>
        <div className="row">
          <label className="row" style={{ margin: 0 }}><input type="checkbox" name="in_stock" defaultChecked={editing?.in_stock ?? true} style={{ width: "auto" }} /> In stock</label>
          <span className="spacer" />
          <button>{editing ? "Save changes" : "Add product"}</button>
          {editing && <a href="/dashboard/products">Cancel</a>}
        </div>
      </form>

      {products.length === 0 ? (
        <p className="muted">No products yet. Add a few, or paste a list below.</p>
      ) : (
        <table>
          <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th></th></tr></thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td><b>{p.name}</b><div className="muted">{p.description}</div></td>
                <td>{p.category}</td>
                <td>{rupees(p.price)}</td>
                <td>
                  <form action={toggleStock}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="in_stock" value={String(!p.in_stock)} />
                    <button className="secondary">{p.in_stock ? "In stock" : "Out of stock"}</button>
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
        <p className="muted">One product per line: name, price, category, description</p>
        <textarea name="csv" rows={5} placeholder={"Red velvet cake 500g, 650, Cakes, Eggless, serves 4-5\nBrownie box of 6, 420, Brownies, Walnut brownies"} />
        <p><button>Add all</button></p>
      </form>
    </>
  );
}
