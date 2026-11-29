// Adds the sample clothing products (with photos) to YOUR shop, or removes them again.
//   npm run demo:add       add them
//   npm run demo:remove    remove only the products this script added
// If you have more than one shop: npm run demo:add -- --shop "Jai Vaishnow"
// Reads your keys from .env.local. Nothing is sent anywhere except your own Supabase project.
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { DEMO_SHOPS } from "../lib/demo.ts";

const env = {};
for (const line of fs.readFileSync(new URL("../.env.local", import.meta.url), "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing in .env.local");
  process.exit(1);
}
const db = createClient(url, key, {
  auth: { persistSession: false },
  global: {
    fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (headers.get("Authorization") === `Bearer ${key}` && key.startsWith("sb_")) headers.delete("Authorization");
      return fetch(input, { ...init, headers });
    },
  },
});

const remove = process.argv.includes("--remove");
const shopArg = process.argv.includes("--shop") ? process.argv[process.argv.indexOf("--shop") + 1] ?? "" : "";

const { data: shops, error } = await db.from("shops").select("id, name");
if (error) {
  console.error("Could not read shops:", error.message);
  process.exit(1);
}
const matches = shopArg ? shops.filter((s) => s.name.toLowerCase().includes(shopArg.toLowerCase())) : shops;
if (matches.length !== 1) {
  console.error(matches.length === 0 ? "No shop found. Log in to the dashboard once first." : "More than one shop. Pick one with --shop \"name\":");
  for (const s of shops) console.error(`  - ${s.name}`);
  process.exit(1);
}
const shop = matches[0];
const demo = DEMO_SHOPS.find((d) => d.slug === "demo-clothing");
const names = demo.products.map((p) => p.name);

if (remove) {
  const { data, error: e } = await db
    .from("products")
    .delete()
    .eq("shop_id", shop.id)
    .in("name", names)
    .like("image_url", "%/demo/clothing/%")
    .select("name");
  if (e) throw new Error(e.message);
  console.log(`Removed ${data.length} sample products from "${shop.name}".`);
  process.exit(0);
}

const { data: existing } = await db.from("products").select("name").eq("shop_id", shop.id);
const have = new Set((existing ?? []).map((p) => p.name.toLowerCase()));
const rows = demo.products
  .filter((p) => !have.has(p.name.toLowerCase()))
  .map(({ id, created_at, ...p }) => ({ ...p, shop_id: shop.id }));
if (rows.length === 0) {
  console.log(`"${shop.name}" already has the sample products. Nothing to add.`);
  process.exit(0);
}
const { error: insErr } = await db.from("products").insert(rows);
if (insErr) {
  console.error("Could not add products:", insErr.message, insErr.hint ?? "");
  process.exit(1);
}
console.log(`Added ${rows.length} sample products with photos to "${shop.name}":`);
for (const r of rows) console.log(`  - ${r.name} (${r.variants.length} options)`);
console.log("Open the Catalogue page or your shop page to see them. Remove them later with: npm run demo:remove");
