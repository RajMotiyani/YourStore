"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { availableQty, priceFor, rupees, type Product } from "@/lib/types";
import { createCart, sendToTestChat } from "./actions";

export type PublicShop = {
  id: string;
  name: string;
  description: string;
  city: string;
  hours: string;
  delivery_fee: number;
  delivery_areas: string;
  shop_phone: string;
  instagram: string;
  offers: string;
  /** Digits of the WhatsApp number customers message. */
  whatsapp: string;
  connected: boolean;
  optionsLabel: string;
  /** Brand colour, e.g. #128c7e. */
  color?: string;
  /** Sample shop: browsing works, ordering is turned off. */
  demo?: boolean;
  /** Customer reviews (hidden ones left out). */
  rating?: { avg: number; count: number; latest: { rating: number; comment: string; name: string; date: string }[] } | null;
  /** The shop has at least one discount code, so show the code box in the cart. */
  hasCodes?: boolean;
};

const starText = (n: number) => "★★★★★".slice(0, Math.round(n)) + "☆☆☆☆☆".slice(0, 5 - Math.round(n));

type P = Product & { created_at: string };
type Line = { key: string; product_id: string; name: string; variant: string | null; price: number; qty: number; image: string };
type Sort = "new" | "low" | "high" | "name";

const mainImage = (p: P) => p.image_url || (p.variants ?? []).find((v) => v.image_url)?.image_url || "";
const prices = (p: P) => {
  const vs = p.variants ?? [];
  const list = vs.length ? vs.map((v) => priceFor(p, v.name)) : [Number(p.price)];
  return { min: Math.min(...list), max: Math.max(...list) };
};
const inStock = (p: P) => availableQty(p) !== 0;
/** "Red / M" -> ["Red", "M"], so colour and size can be filtered separately. */
const tokens = (name: string) => name.split("/").map((t) => t.trim()).filter(Boolean);
/** "3 colours · S, M, L, XL" or "500 g · 1 kg". */
function optSummary(p: P) {
  const vs = p.variants ?? [];
  const firsts = [...new Set(vs.map((v) => tokens(v.name)[0]))];
  const seconds = [...new Set(vs.map((v) => tokens(v.name)[1]).filter(Boolean))];
  if (!seconds.length) return firsts.join(" · ");
  const sizes = seconds.length === 1 && /free/i.test(seconds[0]) ? seconds[0] : seconds.join(", ");
  return `${firsts.length > 1 ? `${firsts.length} colours` : firsts[0]} · ${sizes}`;
}
const waNumber = (d: string) => (d.length === 10 ? `91${d}` : d);
const igUrl = (v: string) =>
  /^https?:\/\//i.test(v) ? v : `https://instagram.com/${v.replace(/^@/, "").replace(/^(www\.)?instagram\.com\//i, "")}`;

export function Storefront({ shop, products, initialQuery }: { shop: PublicShop; products: P[]; initialQuery: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [cats, setCats] = useState<string[]>([]);
  const [opts, setOpts] = useState<string[]>([]);
  const [onlyInStock, setOnlyInStock] = useState(true);
  const [minP, setMinP] = useState("");
  const [maxP, setMaxP] = useState("");
  const [sort, setSort] = useState<Sort>("new");
  const [open, setOpen] = useState<P | null>(null);
  const [cart, setCart] = useState<Line[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Keep the cart on this phone between visits.
  const storeKey = `cart:${shop.id}`;
  useEffect(() => {
    try {
      setCart(JSON.parse(localStorage.getItem(storeKey) || "[]"));
    } catch {}
  }, [storeKey]);
  useEffect(() => {
    localStorage.setItem(storeKey, JSON.stringify(cart));
  }, [cart, storeKey]);

  const allCats = useMemo(() => [...new Set(products.map((p) => p.category?.trim()).filter(Boolean))].sort(), [products]);
  // Option filter chips, in two groups when options look like "Colour / Size".
  const optGroups = useMemo(() => {
    const a = new Map<string, string>();
    const b = new Map<string, string>();
    for (const p of products)
      for (const v of p.variants ?? []) {
        const [first, second] = tokens(v.name);
        if (first) a.set(first.toLowerCase(), first);
        if (second) b.set(second.toLowerCase(), second);
      }
    const [la, lb] = shop.optionsLabel.includes("/")
      ? shop.optionsLabel.split("/").map((x) => x.trim().replace(/^./, (c) => c.toUpperCase()))
      : [shop.optionsLabel, "Sizes"];
    return [
      { label: b.size ? la : shop.optionsLabel, items: b.size ? [...a.values()].sort() : [...a.values()] },
      { label: lb, items: [...b.values()] }, // sizes keep their natural order (S, M, L...)
    ].filter((g) => g.items.length > 0);
  }, [products, shop.optionsLabel]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const lo = minP === "" ? -Infinity : Number(minP);
    const hi = maxP === "" ? Infinity : Number(maxP);
    const list = products.filter((p) => {
      if (onlyInStock && !inStock(p)) return false;
      if (cats.length && !cats.includes(p.category?.trim())) return false;
      if (opts.length) {
        const ok = (p.variants ?? []).some(
          (v) =>
            opts.some((o) => tokens(v.name).some((t) => t.toLowerCase() === o.toLowerCase())) &&
            (!onlyInStock || availableQty(p, v.name) !== 0)
        );
        if (!ok) return false;
      }
      const pr = prices(p);
      if (pr.max < lo || pr.min > hi) return false;
      if (q) {
        const hay = `${p.name} ${p.category} ${p.description} ${(p.variants ?? []).map((v) => v.name).join(" ")}`.toLowerCase();
        if (!q.split(/\s+/).every((w) => hay.includes(w))) return false;
      }
      return true;
    });
    const by: Record<Sort, (a: P, b: P) => number> = {
      new: (a, b) => b.created_at.localeCompare(a.created_at),
      low: (a, b) => prices(a).min - prices(b).min,
      high: (a, b) => prices(b).min - prices(a).min,
      name: (a, b) => a.name.localeCompare(b.name),
    };
    // Sold-out items (when shown) always go last.
    return list.sort((a, b) => Number(!inStock(a)) - Number(!inStock(b)) || by[sort](a, b));
  }, [products, query, cats, opts, onlyInStock, minP, maxP, sort]);

  const toggle = (list: string[], set: (v: string[]) => void, v: string) =>
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const activeFilters = cats.length + opts.length + (minP ? 1 : 0) + (maxP ? 1 : 0) + (onlyInStock ? 0 : 1);
  const clearFilters = () => {
    setCats([]);
    setOpts([]);
    setMinP("");
    setMaxP("");
    setOnlyInStock(true);
    setQuery("");
  };

  const count = cart.reduce((s, l) => s + l.qty, 0);
  function addToCart(p: P, variant: string | null, qty: number) {
    const key = `${p.id}:${variant ?? ""}`;
    const max = availableQty(p, variant);
    setCart((c) => {
      const cur = c.find((l) => l.key === key);
      const want = (cur?.qty ?? 0) + qty;
      const q = max === null ? want : Math.min(want, max);
      const v = variant ? (p.variants ?? []).find((x) => x.name === variant) : undefined;
      const line: Line = { key, product_id: p.id, name: p.name, variant, price: priceFor(p, variant), qty: q, image: v?.image_url || mainImage(p) };
      return cur ? c.map((l) => (l.key === key ? line : l)) : [...c, line];
    });
  }
  function setQty(key: string, qty: number) {
    setCart((c) =>
      c.flatMap((l) => {
        if (l.key !== key) return [l];
        if (qty <= 0) return [];
        const p = products.find((x) => x.id === l.product_id);
        const max = p ? availableQty(p, l.variant) : null;
        return [{ ...l, qty: max === null ? qty : Math.min(qty, max) }];
      })
    );
  }

  return (
    <div className="sf" style={shop.color ? ({ "--brand": shop.color, "--brand-tint": `color-mix(in srgb, ${shop.color} 12%, #fff)` } as React.CSSProperties) : undefined}>
      <header className="sf-top">
        <div className="sf-top-in">
          <div className="sf-brand">
            <b>{shop.name}</b>
            {shop.city && <span className="muted"> · {shop.city}</span>}
            {shop.rating && (
              <a href="#reviews" className="sf-rating" aria-label={`Rated ${shop.rating.avg} out of 5 by ${shop.rating.count} customers`}>
                <span className="stars">★</span> {shop.rating.avg.toFixed(1)} <span className="muted">({shop.rating.count})</span>
              </a>
            )}
          </div>
          <input
            className="sf-search"
            type="search"
            placeholder={`Search ${shop.name}`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button className="sf-cartbtn" onClick={() => setCartOpen(true)} aria-label="Cart">
            🛒 Cart{count > 0 && <span className="sf-badge">{count}</span>}
          </button>
        </div>
      </header>

      {shop.offers && (
        <div className="sf-offer">
          🎁 <span style={{ whiteSpace: "pre-wrap" }}>{shop.offers}</span>
        </div>
      )}

      <div className="sf-body">
        <aside className={`sf-filters ${filtersOpen ? "open" : ""}`}>
          <div className="sf-filters-head">
            <b>Filters</b>
            {activeFilters > 0 && (
              <button className="sf-link" onClick={clearFilters}>
                Clear all
              </button>
            )}
            <button className="sf-link sf-only-mobile" onClick={() => setFiltersOpen(false)}>
              Done
            </button>
          </div>

          {allCats.length > 0 && (
            <section>
              <h4>Category</h4>
              {allCats.map((c) => (
                <label key={c} className="sf-check">
                  <input type="checkbox" checked={cats.includes(c)} onChange={() => toggle(cats, setCats, c)} /> {c}
                </label>
              ))}
            </section>
          )}

          {optGroups.map((g) => (
            <section key={g.label}>
              <h4>{g.label}</h4>
              <div className="sf-chips">
                {g.items.map((o) => (
                  <button key={o} className={`sf-chip ${opts.includes(o) ? "on" : ""}`} onClick={() => toggle(opts, setOpts, o)}>
                    {o}
                  </button>
                ))}
              </div>
            </section>
          ))}

          <section>
            <h4>Price (₹)</h4>
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <input inputMode="numeric" placeholder="Min" value={minP} onChange={(e) => setMinP(e.target.value.replace(/\D/g, ""))} />
              <span>to</span>
              <input inputMode="numeric" placeholder="Max" value={maxP} onChange={(e) => setMaxP(e.target.value.replace(/\D/g, ""))} />
            </div>
          </section>

          <section>
            <label className="sf-check">
              <input type="checkbox" checked={onlyInStock} onChange={(e) => setOnlyInStock(e.target.checked)} /> Only show items in stock
            </label>
          </section>
        </aside>

        <main className="sf-main">
          <div className="sf-bar">
            <button className="secondary sf-only-mobile" onClick={() => setFiltersOpen(true)}>
              Filters{activeFilters > 0 ? ` (${activeFilters})` : ""}
            </button>
            <span className="muted">
              {shown.length} {shown.length === 1 ? "item" : "items"}
            </span>
            <span className="spacer" />
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} style={{ width: "auto" }} aria-label="Sort">
              <option value="new">Newest first</option>
              <option value="low">Price: low to high</option>
              <option value="high">Price: high to low</option>
              <option value="name">Name A to Z</option>
            </select>
          </div>

          {shown.length === 0 ? (
            <div className="sf-empty">
              <p>No items match.</p>
              {activeFilters + (query ? 1 : 0) > 0 && <button onClick={clearFilters}>Clear filters</button>}
            </div>
          ) : (
            <div className="sf-grid">
              {shown.map((p) => {
                const img = mainImage(p);
                const pr = prices(p);
                const left = availableQty(p);
                return (
                  <button key={p.id} className="sf-card" onClick={() => setOpen(p)}>
                    <div className="sf-img">
                      {img ? <img src={img} alt={p.name} loading="lazy" /> : <span className="sf-noimg">{p.name.slice(0, 1)}</span>}
                      {left === 0 && <span className="sf-tag sold">Sold out</span>}
                      {left !== null && left > 0 && left <= 3 && <span className="sf-tag">Only {left} left</span>}
                    </div>
                    <div className="sf-info">
                      <div className="sf-name">{p.name}</div>
                      <div className="sf-price">
                        {pr.min !== pr.max ? `From ${rupees(pr.min)}` : rupees(pr.min)}
                        {p.unit && <span className="muted"> {p.unit}</span>}
                      </div>
                      {(p.variants ?? []).length > 0 && (
                        <div className="muted sf-optline">{optSummary(p)}</div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {shop.rating && shop.rating.latest.length > 0 && (
            <section id="reviews" className="sf-reviews">
              <h2>
                <span className="stars">{starText(shop.rating.avg)}</span> {shop.rating.avg.toFixed(1)}{" "}
                <span className="muted">· {shop.rating.count} {shop.rating.count === 1 ? "review" : "reviews"}</span>
              </h2>
              <div className="sf-review-list">
                {shop.rating.latest.map((r, i) => (
                  <figure key={i} className="sf-review">
                    <span className="stars">{starText(r.rating)}</span>
                    <blockquote>{r.comment}</blockquote>
                    <figcaption className="muted">{r.name} · {new Date(r.date).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}</figcaption>
                  </figure>
                ))}
              </div>
            </section>
          )}

          <footer className="sf-foot muted">
            {shop.description && <p>{shop.description}</p>}
            <p>
              {shop.hours && <>Open: {shop.hours} · </>}
              {shop.delivery_areas && <>Delivery: {shop.delivery_areas} · </>}
              Delivery fee {rupees(shop.delivery_fee)}
            </p>
            <p className="row">
              {shop.shop_phone && <a href={`tel:${shop.shop_phone.replace(/[^\d+]/g, "")}`}>📞 Call the shop</a>}
              {shop.instagram && (
                <a href={igUrl(shop.instagram)} target="_blank" rel="noreferrer">
                  📸 Instagram
                </a>
              )}
            </p>
            <a className="sf-made" href="/?ref=shop" target="_blank" rel="noopener">
              <svg width="14" height="16" viewBox="230 230 560 640" aria-hidden="true"><path d="M300 250 H520 A262 262 0 0 1 520 774 H360 L250 850 L300 760 Z M410 370 H520 A142 142 0 0 1 520 654 H410 Z" fill="#ff8a00" fillRule="evenodd" /></svg>
              Made with <b>DukaanBot</b> · Get your shop online free
            </a>
          </footer>
        </main>
      </div>

      {open && <ProductView p={open} label={shop.optionsLabel} onClose={() => setOpen(null)} onAdd={(v, q) => { addToCart(open, v, q); setOpen(null); setCartOpen(true); }} />}
      {cartOpen && <CartView shop={shop} cart={cart} setQty={setQty} onClose={() => setCartOpen(false)} />}
    </div>
  );
}

function ProductView({ p, label, onClose, onAdd }: { p: P; label: string; onClose: () => void; onAdd: (variant: string | null, qty: number) => void }) {
  const variants = p.variants ?? [];
  // "Colour / Size" options are picked in two steps: colour first, then size.
  const two = variants.length > 1 && variants.every((v) => tokens(v.name).length === 2);
  const firsts = two ? [...new Set(variants.map((v) => tokens(v.name)[0]))] : [];
  const seconds = two ? [...new Set(variants.map((v) => tokens(v.name)[1]))] : [];
  const [labelA, labelB] = label.includes("/") ? label.split("/").map((x) => x.trim().replace(/^./, (c) => c.toUpperCase())) : ["Option", "Size"];
  const firstAvail = variants.find((v) => availableQty(p, v.name) !== 0)?.name ?? null;
  const [pickA, setPickA] = useState<string | null>(variants.length === 1 ? firstAvail : null);
  const [pickB, setPickB] = useState<string | null>(seconds.length === 1 ? seconds[0] : null);
  const variant = two
    ? variants.find((v) => tokens(v.name)[0] === pickA && tokens(v.name)[1] === pickB && availableQty(p, v.name) !== 0)?.name ?? null
    : pickA;
  const [qty, setQty] = useState(1);
  const images = [...new Set([p.image_url, ...variants.map((v) => v.image_url ?? "")].filter(Boolean))];
  const [img, setImg] = useState(mainImage(p));
  const max = variants.length && !variant ? availableQty(p) : availableQty(p, variant);
  const soldOut = max === 0;
  const needsChoice = variants.length > 0 && !variant;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="sf-overlay" onClick={onClose}>
      <div className="sf-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={p.name}>
        <button className="sf-close" onClick={onClose} aria-label="Close">
          ✕
        </button>
        <div className="sf-modal-grid">
          <div>
            <div className="sf-big" style={{ position: "relative" }}>
              {img ? <img src={img} alt={p.name} /> : <span className="sf-noimg">{p.name.slice(0, 1)}</span>}
              {(() => {
                // Photos made with "Make colour photos": say so, and show the real fabric.
                const pv = variants.find((v) => v.preview && v.image_url === img);
                return pv ? (
                  <span className="sf-preview" title="This photo shows the colour. The fabric close-up is the real fabric.">
                    {pv.swatch_url && <img src={pv.swatch_url} alt="Real fabric" />}
                    Colour preview{pv.swatch_url ? " · real fabric" : ""}
                  </span>
                ) : null;
              })()}
            </div>
            {images.length > 1 && (
              <div className="sf-thumbs">
                {images.map((u) => (
                  <button key={u} className={u === img ? "on" : ""} onClick={() => setImg(u)}>
                    <img src={u} alt="" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div>
            {p.category && <div className="muted">{p.category}</div>}
            <h2 style={{ margin: "4px 0 8px" }}>{p.name}</h2>
            <div className="sf-price big">
              {rupees(priceFor(p, variant))}
              {p.unit && <span className="muted"> {p.unit}</span>}
            </div>
            {p.description && <p style={{ whiteSpace: "pre-wrap" }}>{p.description}</p>}

            {variants.length > 0 && two && (
              <>
                <h4 style={{ margin: "12px 0 6px" }}>{labelA}</h4>
                <div className="sf-chips">
                  {firsts.map((a) => {
                    const left = variants.filter((v) => tokens(v.name)[0] === a).some((v) => availableQty(p, v.name) !== 0);
                    return (
                      <button
                        key={a}
                        className={`sf-chip ${pickA === a ? "on" : ""}`}
                        disabled={!left}
                        onClick={() => {
                          setPickA(a);
                          setQty(1);
                          const pic = variants.find((v) => tokens(v.name)[0] === a && v.image_url)?.image_url;
                          if (pic) setImg(pic);
                        }}
                      >
                        {a}
                        {!left ? " (sold out)" : ""}
                      </button>
                    );
                  })}
                </div>
                <h4 style={{ margin: "12px 0 6px" }}>{labelB}</h4>
                <div className="sf-chips">
                  {seconds.map((b) => {
                    const v = pickA ? variants.find((x) => tokens(x.name)[0] === pickA && tokens(x.name)[1] === b) : undefined;
                    const n = v ? availableQty(p, v.name) : null;
                    const off = pickA ? !v || n === 0 : !variants.some((x) => tokens(x.name)[1] === b && availableQty(p, x.name) !== 0);
                    return (
                      <button key={b} className={`sf-chip ${pickB === b ? "on" : ""}`} disabled={off} onClick={() => { setPickB(b); setQty(1); }}>
                        {b}
                        {pickA && n !== null && n > 0 && n <= 3 ? ` (${n} left)` : ""}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {variants.length > 0 && !two && (
              <>
                <h4 style={{ margin: "12px 0 6px" }}>{label}</h4>
                <div className="sf-chips">
                  {variants.map((v) => {
                    const n = availableQty(p, v.name);
                    return (
                      <button
                        key={v.name}
                        className={`sf-chip ${variant === v.name ? "on" : ""}`}
                        disabled={n === 0}
                        onClick={() => {
                          setPickA(v.name);
                          setQty(1);
                          if (v.image_url) setImg(v.image_url);
                        }}
                      >
                        {v.name}
                        {n === 0 ? " (sold out)" : n !== null && n <= 3 ? ` (${n} left)` : ""}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {!soldOut && (
              <div className="row" style={{ marginTop: 16 }}>
                <div className="sf-qty">
                  <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Less">
                    −
                  </button>
                  <span>{qty}</span>
                  <button onClick={() => setQty((q) => (max === null ? q + 1 : Math.min(max, q + 1)))} aria-label="More">
                    +
                  </button>
                </div>
                <button disabled={needsChoice} onClick={() => onAdd(variant, qty)} style={{ flex: 1 }}>
                  {needsChoice ? (two ? `Choose ${(pickA ? labelB : labelA).toLowerCase().replace(/s$/, "")}` : `Choose ${label.toLowerCase()} first`) : "Add to cart"}
                </button>
              </div>
            )}
            {soldOut && <p className="error">Sold out right now.</p>}
            {max !== null && max > 0 && max <= 5 && <p className="muted">Only {max} left in stock.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

function CartView({ shop, cart, setQty, onClose }: { shop: PublicShop; cart: Line[]; setQty: (key: string, qty: number) => void; onClose: () => void }) {
  const [sending, startSend] = useTransition();
  const [code, setCode] = useState("");
  const cleanCode = code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
  const subtotal = cart.reduce((s, l) => s + l.price * l.qty, 0);
  const message = [
    "Hi! I'd like to order these from your shop page:",
    "",
    ...cart.map((l) => `${l.qty} x ${l.name}${l.variant ? ` (${l.variant})` : ""} - ${rupees(l.price * l.qty)}`),
    "",
    `Items total: ${rupees(subtotal)}`,
    cleanCode ? `Discount code: ${cleanCode}` : "",
  ].filter((x, i, a) => x !== "" || i < a.length - 1).join("\n");
  const waLink = shop.whatsapp ? `https://wa.me/${waNumber(shop.whatsapp)}?text=${encodeURIComponent(message)}` : "";
  const [opening, setOpening] = useState(false);
  // Save the cart and send a short code ("🛒 Order JVS-48213"): one tap on Send for the customer.
  // If saving fails for any reason, fall back to the full list.
  async function orderOnWhatsApp(e: React.MouseEvent) {
    e.preventDefault();
    if (opening) return;
    setOpening(true);
    let href = waLink;
    try {
      const r = await createCart(shop.id, cart.map((l) => ({ product_id: l.product_id, variant: l.variant, qty: l.qty })));
      if (r) {
        const short = `🛒 Order ${r.code}\n${r.count} ${r.count === 1 ? "item" : "items"} · ${rupees(r.total)}${cleanCode ? `\nCode: ${cleanCode}` : ""}`;
        href = `https://wa.me/${waNumber(shop.whatsapp)}?text=${encodeURIComponent(short)}`;
      }
    } catch {
      // keep the full-list link
    }
    window.location.href = href;
    setTimeout(() => setOpening(false), 3000);
  }

  return (
    <div className="sf-overlay" onClick={onClose}>
      <div className="sf-drawer" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Cart">
        <div className="row" style={{ marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>Your cart</h2>
          <span className="spacer" />
          <button className="sf-close static" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {cart.length === 0 ? (
          <p className="muted">Your cart is empty.</p>
        ) : (
          <>
            {cart.map((l) => (
              <div key={l.key} className="sf-line">
                <div className="sf-line-img">{l.image ? <img src={l.image} alt="" /> : null}</div>
                <div style={{ flex: 1 }}>
                  <div>
                    <b>{l.name}</b>
                    {l.variant && <span className="muted"> · {l.variant}</span>}
                  </div>
                  <div className="muted">{rupees(l.price)} each</div>
                  <div className="sf-qty small">
                    <button onClick={() => setQty(l.key, l.qty - 1)} aria-label="Less">
                      −
                    </button>
                    <span>{l.qty}</span>
                    <button onClick={() => setQty(l.key, l.qty + 1)} aria-label="More">
                      +
                    </button>
                  </div>
                </div>
                <b>{rupees(l.price * l.qty)}</b>
              </div>
            ))}
            <div className="sf-total">
              <div className="row"><span>Items</span><span className="spacer" /><span>{rupees(subtotal)}</span></div>
              <div className="row muted"><span>Delivery</span><span className="spacer" /><span>{rupees(shop.delivery_fee)}</span></div>
              <div className="row"><b>Total</b><span className="spacer" /><b>{rupees(subtotal + shop.delivery_fee)}</b></div>
            </div>
            {shop.hasCodes && !shop.demo && (
              <label className="sf-code">
                <span className="muted">Discount code (optional)</span>
                <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. DIWALI10" maxLength={20} autoComplete="off" style={{ textTransform: "uppercase" }} />
                {cleanCode && <span className="muted">The shop&apos;s assistant checks the code and takes it off your total on WhatsApp.</span>}
              </label>
            )}
            {shop.demo ? (
              <p className="notice">This is a demo shop, so ordering is turned off. In a real shop, this button sends the cart on WhatsApp.</p>
            ) : waLink ? (
              <a className="btn sf-wa" href={waLink} onClick={orderOnWhatsApp} aria-busy={opening}>
                {opening ? "Opening WhatsApp…" : "Order on WhatsApp"}
              </a>
            ) : (
              <p className="muted">This shop hasn&apos;t added its WhatsApp number yet.</p>
            )}
            <p className="muted" style={{ marginTop: 8 }}>
              This opens WhatsApp with your order code ready. Just tap Send, and the shop&apos;s assistant will take your address and payment.
            </p>
            {!shop.connected && !shop.demo && (
              <button
                className="secondary"
                disabled={sending}
                style={{ width: "100%", marginTop: 8 }}
                onClick={() => startSend(() => sendToTestChat(shop.id, message))}
              >
                {sending ? "Sending to Test the bot…" : "Shop owner? Send this order to Test the bot"}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
