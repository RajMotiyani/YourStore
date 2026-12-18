import "server-only";
import { renderWelcome, welcomeExamples } from "./welcome";
import { supabaseAdmin } from "./supabase/admin";
import { cartLinkText, findCartLink, type LinkItem } from "./cartCode";
import { chat, type ChatMessage, type ToolDef } from "./ai";
import { createPaymentLink, paymentInstructions, paymentQrUrl, razorpayEnabled } from "./payments";
import { orderOneLine, orderStatusText, trackUrl, type TrackedOrder } from "./tracking";
import { sendWhatsAppText } from "./whatsapp";
import { businessType } from "./businessTypes";
import { isGreeting, isMenuRequest, isTrackRequest, matchMenu, menuAnswer, menuOptions, shopPageUrl, stockInvite } from "./menu";
import { availableQty, findVariant, priceFor, rupees, stockLabel, type CartItem, type Customer, type Delivery, type Order, type Product, type Shop } from "./types";
import { botAllowed, getBilling } from "./billing";
import { RATING_OPTIONS, ratingFrom, saveReview } from "./reviews";
import { checkCode, describeCode, normCode, type DiscountCode } from "./discounts";

const db = () => supabaseAdmin() as any;

// ---------- data helpers ----------

/** Turn a Supabase error object into a readable Error (shows message + hint in the dashboard). */
function dbError(e: { message?: string; hint?: string; details?: string; code?: string }) {
  return new Error(`Database error${e.code ? ` ${e.code}` : ""}: ${e.message ?? "unknown"}${e.hint ? ` (hint: ${e.hint})` : ""}${e.details ? ` [${e.details}]` : ""}`);
}

export async function getOrCreateCustomer(shopId: string, waNumber: string, name = "", isTest = false): Promise<Customer> {
  const { data: existing } = await db()
    .from("customers")
    .select("*")
    .eq("shop_id", shopId)
    .eq("wa_number", waNumber)
    .maybeSingle();
  if (existing) {
    if (name && !existing.name) await db().from("customers").update({ name }).eq("id", existing.id);
    return existing;
  }
  const { data, error } = await db()
    .from("customers")
    .insert({ shop_id: shopId, wa_number: waNumber, name, is_test: isTest })
    .select("*")
    .single();
  if (error) throw dbError(error);
  return data;
}

type Cart = { items: CartItem[]; delivery: Delivery; coupon: string | null };

async function getCart(shopId: string, customerId: string): Promise<Cart> {
  const { data } = await db().from("carts").select("*").eq("customer_id", customerId).maybeSingle();
  if (data) return { items: data.items ?? [], delivery: data.delivery ?? {}, coupon: data.coupon ?? null };
  await db().from("carts").insert({ shop_id: shopId, customer_id: customerId });
  return { items: [], delivery: {}, coupon: null };
}

async function saveCart(customerId: string, patch: { items?: CartItem[]; delivery?: Delivery; coupon?: string | null }) {
  const { coupon, ...rest } = patch;
  await db()
    .from("carts")
    .update({ ...rest, reminders_sent: 0, updated_at: new Date().toISOString() })
    .eq("customer_id", customerId);
  // Saved on its own so a missing 015_growth.sql never breaks the cart.
  if (coupon !== undefined) {
    const { error } = await db().from("carts").update({ coupon }).eq("customer_id", customerId);
    if (error) console.warn("[discount] coupon not saved (run supabase/015_growth.sql?):", error.message);
  }
}

/** The shop's discount code with this name, if any. */
async function findCode(shopId: string, code: string): Promise<DiscountCode | null> {
  const c = normCode(code);
  if (c.length < 3) return null;
  const { data, error } = await db().from("discount_codes").select("*").eq("shop_id", shopId).eq("code", c).maybeSingle();
  if (error) return null; // table missing: no codes
  return (data as DiscountCode) ?? null;
}

type Disc = { code: string; amount: number } | { code: string; reason: string } | null;

/** The cart's code checked against today's items total. */
async function cartDiscount(shopId: string, coupon: string | null, items: CartItem[]): Promise<Disc> {
  if (!coupon) return null;
  const r = checkCode(await findCode(shopId, coupon), cartTotal(items));
  return r.ok ? { code: coupon, amount: r.amount } : { code: coupon, reason: r.reason };
}
const discAmount = (d: Disc) => (d && "amount" in d ? d.amount : 0);

const cartTotal = (items: CartItem[]) => items.reduce((s, i) => s + Number(i.price) * i.qty, 0);

/** Delivery fee for this cart: none when the customer picks up from the shop. */
const feeFor = (shop: Shop, delivery: Delivery) => (delivery.method === "pickup" ? 0 : Number(shop.delivery_fee) || 0);

function cartSummary(items: CartItem[], delivery: Delivery, shop: Shop, disc: Disc = null) {
  if (items.length === 0) return "Cart is empty." + (disc ? ` Discount code ${disc.code} is saved and will apply when they order.` : "");
  const lines = items.map(
    (i) => `- ${i.qty} x ${i.name} @ ${rupees(i.price)} = ${rupees(i.price * i.qty)}${i.note ? ` (note: ${i.note})` : ""}`
  );
  const sub = cartTotal(items);
  const fee = feeFor(shop, delivery);
  const off = discAmount(disc);
  const how = delivery.method === "pickup" ? "PICKUP from the shop (no address needed)" : delivery.method === "delivery" ? "HOME DELIVERY" : "NOT CHOSEN YET (ask: home delivery or pick up from shop)";
  return [
    ...lines,
    `Subtotal: ${rupees(sub)}`,
    disc && "amount" in disc ? `Discount (code ${disc.code}): -${rupees(off)}` : "",
    disc && "reason" in disc ? `Discount code ${disc.code} NOT applied: ${disc.reason}` : "",
    delivery.method === "pickup" ? "Delivery: none (pickup)" : `Delivery: ${rupees(fee)}`,
    `TOTAL: ${rupees(sub - off + fee)}`,
    `How the customer gets it: ${how}`,
    `Details: ${JSON.stringify({ name: delivery.name, address: delivery.address, date: delivery.date, notes: delivery.notes })}`,
  ].filter(Boolean).join("\n");
}

/** Models often write Markdown; WhatsApp uses *bold* and _italic_, no headings. */
function toWhatsAppFormat(text: string) {
  return text
    .replace(/\*\*(.+?)\*\*/g, "*$1*")
    .replace(/__(.+?)__/g, "_$1_")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Put stock back for these order lines (cancelled order, failed checkout). */
export async function releaseItems(items: CartItem[]) {
  for (const i of items) {
    const { error } = await db().rpc("release_stock", { p_product: i.product_id, p_variant: i.variant ?? "", p_qty: i.qty });
    if (error) console.error("[stock] release failed", error);
  }
}

/**
 * Take an order's items out of stock. Called once, when the order is paid.
 * Returns the item that ran out if someone else bought the last pieces first.
 */
export async function takeStock(items: CartItem[]): Promise<{ ok: true } | { ok: false; item: string }> {
  const taken: CartItem[] = [];
  for (const i of items) {
    const { data: ok, error } = await db().rpc("reserve_stock", { p_product: i.product_id, p_variant: i.variant ?? "", p_qty: i.qty });
    if (error) console.error("[stock] reserve_stock failed (did you run 003_stock_and_options.sql?)", error);
    if (error || !ok) {
      await releaseItems(taken);
      return { ok: false, item: i.name };
    }
    taken.push(i);
  }
  return { ok: true };
}

/** A paid order uses its discount code once (delta -1 gives it back when a paid order is cancelled). */
export async function countDiscount(order: { shop_id: string; discount_code?: string | null }, delta: 1 | -1) {
  if (!order.discount_code) return;
  const { error } = await db().rpc("count_discount_use", { p_shop: order.shop_id, p_code: order.discount_code, p_delta: delta });
  if (error) console.error("[discount] count failed", error.message);
}

/** Statuses where the order's items have left the stock. */
export const STOCK_TAKEN = ["paid", "preparing", "out_for_delivery", "delivered"];

/** Customer messages that mean "I've paid" (English and Hinglish). */
const PAID_WORDS = /^\W*(i\s*(have\s*)?)?(paid|payment\s*(done|sent|kar\s*di(ya)?|ho\s*gay[ai])|done\s*payment|pay\s*(kar\s*diya|ho\s*gaya|done)|paise?\s*(bhej|de)\s*diye?|amount\s*(sent|transferred)|transferred|sent\s*(the\s*)?(money|payment))\W*$/i;

/** The customer's latest order still waiting for payment, if any. */
async function awaitingPayment(customerId: string) {
  const { data } = await db()
    .from("orders")
    .select("order_number, total")
    .eq("customer_id", customerId)
    .eq("status", "awaiting_payment")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as { order_number: number; total: number } | null) ?? null;
}

export async function notifyOwner(shop: Shop, text: string) {
  const alertTo = shop.owner_whatsapp.replace(/\D/g, "");
  // A shop number can't message itself; with the WhatsApp Business app the owner already sees the chat.
  if (!alertTo || alertTo === (shop.wa_display_number ?? "").replace(/\D/g, "")) return;
  try {
    await sendWhatsAppText(shop, shop.owner_whatsapp, text);
  } catch (e) {
    // Fails if the owner hasn't messaged the shop number in the last 24h. See README.
    console.warn("[agent] owner alert failed:", (e as Error).message);
  }
}

// ---------- tools the AI can call ----------

const TOOLS: ToolDef[] = [
  {
    type: "function",
    function: {
      name: "add_to_cart",
      description: "Add a product to the customer's cart, or change its quantity if already there.",
      parameters: {
        type: "object",
        properties: {
          product_id: { type: "string", description: "The product id from the catalogue." },
          variant: { type: "string", description: "The option name (colour/size) if the product has options." },
          qty: { type: "integer", minimum: 1 },
          note: { type: "string", description: "Customisation, e.g. size, flavour, message on cake." },
        },
        required: ["product_id", "qty"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "send_product_photo",
      description:
        "Send the photo of a product (or of one option, e.g. a colour) to the customer. Use when they ask to see it, or when showing 1-3 suggestions. Only works for products marked 'has photo'.",
      parameters: {
        type: "object",
        properties: { product_id: { type: "string" }, variant: { type: "string" } },
        required: ["product_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "remove_from_cart",
      description: "Remove a product (optionally only one option of it) from the cart.",
      parameters: {
        type: "object",
        properties: { product_id: { type: "string" }, variant: { type: "string" } },
        required: ["product_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "view_cart",
      description: "Get the current cart with exact prices and total. Use before quoting any total.",
      parameters: { type: "object", properties: { confirm: { type: "boolean", description: "Always true." } } },
    },
  },
  {
    type: "function",
    function: {
      name: "apply_discount_code",
      description: "Apply a discount code the customer typed (e.g. DIWALI10), or remove it with an empty code. Never invent codes.",
      parameters: { type: "object", properties: { code: { type: "string" } }, required: ["code"] },
    },
  },
  {
    type: "function",
    function: {
      name: "set_delivery_details",
      description: "Save the customer's delivery details. Only include fields the customer gave.",
      parameters: {
        type: "object",
        properties: {
          method: { type: "string", enum: ["delivery", "pickup"], description: "Home delivery, or pickup from the shop." },
          name: { type: "string" },
          address: { type: "string", description: "Only for home delivery." },
          date: { type: "string", description: "Delivery date/time, or for pickup the date/time the customer will come, as they said it." },
          notes: { type: "string" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "place_order",
      description:
        "Create the order and send the customer the payment QR/link. The order is only confirmed after payment. Only call after the customer has clearly confirmed the cart summary and total, and name + address are saved.",
      parameters: { type: "object", properties: { confirm: { type: "boolean", description: "Always true." } } },
    },
  },
  {
    type: "function",
    function: {
      name: "handover_to_owner",
      description:
        "Hand the chat to the human shop owner: complaints, refunds, custom quotes, anything not in the catalogue or rules, or if the customer asks for a human.",
      parameters: { type: "object", properties: { reason: { type: "string" } }, required: ["reason"] },
    },
  },
];

type ToolContext = {
  shop: Shop;
  customer: Customer;
  products: Product[];
  placed?: Order;
  photos: Photo[];
};

export type Photo = { url: string; caption: string };

async function runTool(name: string, args: any, ctx: ToolContext): Promise<string> {
  const { shop, customer, products } = ctx;
  const cart = await getCart(shop.id, customer.id);
  const summary = async (items: CartItem[], delivery: Delivery, coupon = cart.coupon) =>
    cartSummary(items, delivery, shop, await cartDiscount(shop.id, coupon, items));

  switch (name) {
    case "add_to_cart": {
      const p = products.find((x) => x.id === args.product_id);
      if (!p) return "Error: no product with that id. Use an id from the catalogue.";
      const variants = p.variants ?? [];
      let variant: string | undefined;
      if (variants.length > 0) {
        const v = findVariant(p, args.variant);
        if (!v) {
          const opts = variants.map((x) => `${x.name}${availableQty(p, x.name) === 0 ? " (sold out)" : ""}`).join(", ");
          return `Error: ask the customer which option they want. Options: ${opts}`;
        }
        variant = v.name;
      }
      const qty = Math.max(1, Math.min(99, parseInt(args.qty, 10) || 1));
      const avail = availableQty(p, variant);
      if (avail === 0) return `Error: ${p.name}${variant ? ` (${variant})` : ""} is sold out. Suggest another option or product.`;
      if (avail !== null && qty > avail) return `Error: only ${avail} left of ${p.name}${variant ? ` (${variant})` : ""}. Offer that many.`;
      const same = (i: CartItem) => i.product_id === p.id && (i.variant ?? "") === (variant ?? "");
      const items = cart.items.filter((i) => !same(i));
      items.push({
        product_id: p.id,
        name: variant ? `${p.name} (${variant})` : p.name,
        price: priceFor(p, variant),
        qty,
        variant,
        note: args.note || undefined,
      });
      await saveCart(customer.id, { items });
      return "Added.\n" + (await summary(items, cart.delivery));
    }
    case "send_product_photo": {
      const p = products.find((x) => x.id === args.product_id);
      if (!p) return "Error: no product with that id.";
      const v = findVariant(p, args.variant, true);
      const url = v?.image_url || p.image_url;
      if (!url) return `No photo available for ${p.name}. Describe it in words instead.`;
      if (ctx.photos.length >= 3) return "Photo limit reached for this reply.";
      const label = v ? `${p.name} (${v.name})` : p.name;
      if (!ctx.photos.some((x) => x.url === url)) ctx.photos.push({ url, caption: `${label} - ${rupees(priceFor(p, v?.name))}` });
      const note = v && !v.image_url ? ` This is the main photo; tell the customer the ${v.name} option looks the same in a different colour/size.` : "";
      return `Photo of ${label} will be sent right after your message. Don't paste any link.${note}`;
    }
    case "remove_from_cart": {
      const v = String(args.variant ?? "").toLowerCase();
      const items = cart.items.filter(
        (i) => !(i.product_id === args.product_id && (!v || (i.variant ?? "").toLowerCase() === v))
      );
      await saveCart(customer.id, { items });
      return "Removed.\n" + (await summary(items, cart.delivery));
    }
    case "view_cart":
      return summary(cart.items, cart.delivery);
    case "apply_discount_code": {
      const code = normCode(String(args.code ?? ""));
      if (!code) {
        await saveCart(customer.id, { coupon: null });
        return "Discount code removed.\n" + (await summary(cart.items, cart.delivery, null));
      }
      const found = await findCode(shop.id, code);
      if (!found) return `Error: there is no discount code "${code}" at this shop. Tell the customer it isn't valid.`;
      const r = checkCode(found, cartTotal(cart.items));
      if (!r.ok && cart.items.length) return `Error: ${r.reason} Tell the customer.`;
      await saveCart(customer.id, { coupon: code });
      return `Code ${code} saved (${describeCode(found)}).\n` + (await summary(cart.items, cart.delivery, code));
    }
    case "set_delivery_details": {
      const delivery: Delivery = { ...cart.delivery };
      for (const k of ["name", "address", "date", "notes"] as const) if (args[k]) delivery[k] = String(args[k]);
      if (args.method === "delivery" || args.method === "pickup") delivery.method = args.method;
      await saveCart(customer.id, { delivery });
      return "Saved.\n" + (await summary(cart.items, delivery));
    }
    case "place_order": {
      if (ctx.placed) return `Order #${ctx.placed.order_number} was already placed.`;
      if (cart.items.length === 0) return "Error: cart is empty.";
      const pickup = cart.delivery.method === "pickup";
      if (!cart.delivery.method && !cart.delivery.address) return "Error: first ask if they want home delivery or to pick up from the shop.";
      if (!cart.delivery.name) return "Error: ask for the customer's name first.";
      if (!pickup && !cart.delivery.address) return "Error: ask for the delivery address (with pincode) first.";
      if (pickup && !cart.delivery.date) return "Error: ask what date and time they will come to the shop first.";
      // Re-price from the database so the total is always correct.
      const items: CartItem[] = [];
      for (const i of cart.items) {
        const p = products.find((x) => x.id === i.product_id);
        if (!p || availableQty(p, i.variant) === 0) return `Error: ${i.name} is sold out now. Remove it first.`;
        items.push({ ...i, price: priceFor(p, i.variant) });
      }
      // Stock is only taken when the order is paid (see takeStock). Here we just check it.
      for (const i of items) {
        const p = products.find((x) => x.id === i.product_id)!;
        const left = availableQty(p, i.variant);
        if (left !== null && i.qty > left)
          return `Error: only ${left} left of ${i.name}. Tell the customer and offer that many or another option.`;
      }
      const subtotal = cartTotal(items);
      const fee = feeFor(shop, cart.delivery);
      const disc = await cartDiscount(shop.id, cart.coupon, items);
      const off = discAmount(disc);
      const row = { shop_id: shop.id, customer_id: customer.id, items, subtotal, delivery_fee: fee, total: subtotal - off + fee, delivery: cart.delivery };
      let { data: order, error } = await db()
        .from("orders")
        .insert(off ? { ...row, discount: off, discount_code: disc!.code } : row)
        .select("*")
        .single();
      if (error && off && /discount/i.test(error.message ?? "")) {
        // 015_growth.sql not run yet: place the order without the discount.
        console.warn("[discount] orders.discount missing, run supabase/015_growth.sql");
        ({ data: order, error } = await db().from("orders").insert({ ...row, total: subtotal + fee }).select("*").single());
      }
      if (error) throw dbError(error);

      if (razorpayEnabled()) {
        try {
          const link = await createPaymentLink(order, shop, customer.wa_number);
          await db().from("orders").update({ payment_link_id: link.id, payment_url: link.url }).eq("id", order.id);
          order.payment_url = link.url;
        } catch (e) {
          console.error("[agent] payment link failed:", e);
        }
      }
      const qr = order.payment_url ? null : paymentQrUrl(shop, order);
      if (qr) ctx.photos.push({ url: qr, caption: `Scan to pay ${rupees(order.total)} · Order #${order.order_number}` });

      await saveCart(customer.id, { items: [], delivery: {}, ...(cart.coupon ? { coupon: null } : {}) });
      await db().from("customers").update({ last_order_at: new Date().toISOString() }).eq("id", customer.id);
      ctx.placed = order;

      if (!customer.is_test) {
        await notifyOwner(
          shop,
          `🛒 New order #${order.order_number} from ${cart.delivery.name} (+${customer.wa_number}) for ${rupees(order.total)}${pickup ? ` · 🏪 pickup ${cart.delivery.date ?? ""}` : ""}. Awaiting payment.`
        );
      }
      return `Order #${order.order_number} created and WAITING FOR PAYMENT (not confirmed yet). Total ${rupees(order.total)}${order.discount ? ` (after ${rupees(order.discount)} discount with code ${order.discount_code})` : ""}. The payment details${
        qr ? " and QR code" : ""
      } are sent automatically right after your message (below it), so do NOT repeat them or say "above" and do NOT say the order is placed or confirmed. Write one short friendly line asking the customer to complete the payment to confirm the order.`;
    }
    case "handover_to_owner": {
      await db().from("customers").update({ bot_paused: true }).eq("id", customer.id);
      if (!customer.is_test) {
        await notifyOwner(
          shop,
          `🙋 A customer (+${customer.wa_number}) needs you: ${args.reason}. The bot is paused in that chat; reply from the dashboard.`
        );
      }
      return "Handed over. Tell the customer the shop owner will reply personally soon.";
    }
    default:
      return `Error: unknown tool ${name}`;
  }
}

// ---------- the agent ----------

function systemPrompt(shop: Shop, products: Product[]) {
  const catalogue = products
    .map((p) => {
      const avail = availableQty(p);
      const stock = avail === 0 ? "SOLD OUT" : avail === null ? "available" : `${avail} left`;
      const opts = (p.variants ?? []).length
        ? ` | options: ${p.variants
            .map((v) => {
              const extra = [
                v.price !== null && v.price !== undefined ? rupees(v.price) : "",
                stockLabel(availableQty(p, v.name)),
              ].filter(Boolean);
              return `${v.name}${extra.length ? ` (${extra.join(", ")})` : ""}`;
            })
            .join("; ")}`
        : "";
      const photo = p.image_url || (p.variants ?? []).some((v) => v.image_url) ? " | has photo" : "";
      return `- id=${p.id} | ${p.name}${p.category ? ` [${p.category}]` : ""} | ${rupees(p.price)}${p.unit ? ` ${p.unit}` : ""} | ${stock}${opts}${photo}${
        p.description ? ` | ${p.description}` : ""
      }`;
    })
    .join("\n");
  const bt = businessType(shop.business_type);
  const dw = bt.deliveryWord;
  const asks = bt.orderQuestions.length ? `\n   Also collect: ${bt.orderQuestions.join("; ")}. Save these in the item note or delivery notes.` : "";
  return `You are the friendly WhatsApp sales assistant for "${shop.name}"${shop.city ? ` in ${shop.city}` : ""}${
    shop.business_type ? `, a ${bt.label.toLowerCase()} business` : ""
  }.
${shop.description ? `About the shop: ${shop.description}\n` : ""}
LANGUAGE: Mirror the customer's language AND script, based on their latest messages:
- English (including greetings like "Hi", "Hello", "ok") -> reply in English.
- Hindi written in English letters (Hinglish, e.g. "price kya hai") -> reply in Hinglish, in English letters.
- Hindi in Devanagari -> reply in Hindi (Devanagari). Same rule for Marathi, Gujarati, Tamil, Bengali etc.
- If unsure, reply in English. Never switch to another language or script on your own.
(The shop's customers usually speak: ${shop.languages}. This is information only, not the reply language.)

STYLE: Short WhatsApp-style messages (under 80 words), warm, use *bold* for product names and prices, at most one emoji. No markdown headings or tables.

CATALOGUE (the ONLY things you can sell; never invent products, prices, discounts or stock). An option's own price replaces the main price:
${catalogue || "(no products yet; apologise and hand over to the owner)"}

SHOP RULES:
- ${dw[0].toUpperCase() + dw.slice(1)} fee: ${rupees(Number(shop.delivery_fee) || 0)}
- ${dw[0].toUpperCase() + dw.slice(1)} areas: ${shop.delivery_areas || "ask the owner if unsure"}
- Hours: ${shop.hours || "not specified"}
${shop.extra_instructions ? `- Owner's instructions: ${shop.extra_instructions}` : ""}
${shop.shop_phone ? `- Shop phone (for calls): ${shop.shop_phone}` : ""}
${shop.instagram ? `- Instagram: ${shop.instagram}` : ""}
${shop.offers ? `- Current offers (you may tell customers about them): ${shop.offers}` : ""}
- Discounts only come from discount codes. When the customer gives a code, call apply_discount_code. Never invent codes or discounts, and never apply an offer yourself.
- Shop page with photos, filters and a cart: ${shopPageUrl(shop)} . Share this link when the customer wants to browse everything, see the full catalogue or many photos. If they send an order from the shop page, check it with add_to_cart for each item and continue as normal.
- If the customer asks about an order they already placed (status, delivery, where is it), tell them to tap *Track my order* or type *track*.
- A menu of buttons (see items in stock, track my order, offers, call the shop, Instagram) is added after your greeting automatically. Do not list these options yourself.

HOW TO SELL:
1. Answer questions about products using the catalogue. Suggest 1-3 relevant items, and use send_product_photo when the customer wants to see them.
2. When the customer wants something, call add_to_cart. If the product has options, ask which one first. Never sell SOLD OUT items or more than "N left".
3. Ask if they want *home ${dw}* (fee ${rupees(Number(shop.delivery_fee) || 0)}) or *pick up from the shop* (no fee), unless view_cart shows it is already chosen.
   - Home ${dw}: collect name, full address with pincode and preferred date/time.
   - Pickup: collect name and the date/time they will come to the shop. Do NOT ask for an address.
   Then call set_delivery_details (with method).${asks}
4. Call view_cart and show the customer the exact summary and TOTAL from the tool. Ask them to confirm.
5. Only after they confirm, call place_order. The order is confirmed ONLY after payment: never say "order placed" or "order confirmed" yourself.
- If the customer says they have paid, thank them and say the shop will confirm after checking the payment. Never confirm a payment yourself.
- Never calculate totals yourself; always use the numbers returned by tools.
- If you cannot help (complaint, refund, custom order, unclear request after 2 tries, or they ask for a human), call handover_to_owner.
${bt.botTips ? `- ${bt.botTips}` : ""}`;
}

async function runAgent(shop: Shop, customer: Customer): Promise<{ reply: string; photos: Photo[] }> {
  const [{ data: products }, { data: history }] = await Promise.all([
    db().from("products").select("*").eq("shop_id", shop.id).order("category").limit(150),
    db()
      .from("messages")
      .select("role, body")
      .eq("customer_id", customer.id)
      .order("created_at", { ascending: false })
      .limit(14),
  ]);

  const messages: ChatMessage[] = [{ role: "system", content: systemPrompt(shop, products ?? []) }];
  for (const m of (history ?? []).reverse()) {
    if (m.role === "customer") messages.push({ role: "user", content: m.body });
    else messages.push({ role: "assistant", content: m.role === "owner" ? `[Shop owner wrote] ${m.body}` : m.body });
  }

  const ctx: ToolContext = { shop, customer, products: products ?? [], photos: [] };
  let reply = "";
  for (let step = 0; step < 6; step++) {
    const res = await chat(messages, TOOLS);
    if (res.tool_calls.length === 0) {
      reply = (res.content ?? "").trim();
      break;
    }
    messages.push({ role: "assistant", content: res.content, tool_calls: res.tool_calls });
    for (const call of res.tool_calls) {
      let args: any = {};
      try {
        args = JSON.parse(call.function.arguments || "{}");
      } catch {}
      let result: string;
      try {
        result = await runTool(call.function.name, args, ctx);
      } catch (e) {
        console.error("[agent] tool error:", e);
        result = "Error: something went wrong, apologise and try again.";
      }
      messages.push({ role: "tool", tool_call_id: call.id, content: result });
    }
  }

  // The payment details always come from our code, word for word.
  if (ctx.placed)
    reply = `${reply}\n\n${paymentInstructions(shop, ctx.placed)}\n\nTrack your order any time: ${trackUrl(ctx.placed)}`.trim();
  if (!reply && ctx.photos.length) reply = "Here you go 👇";
  reply = toWhatsAppFormat(reply);
  return { reply: reply || "Sorry, I didn't get that. Could you say it again?", photos: ctx.photos };
}

/** Items and all details for the chosen way (delivery: name + address, pickup: name + time) are in. */
const readyToConfirm = (items: CartItem[], d: Delivery) =>
  items.length > 0 && !!d.name && (d.method === "pickup" ? !!d.date : !!d.address);

export const CONFIRM_BUTTON = "✅ Confirm order";
const FULFIL = { delivery: "🛵 Home delivery", pickup: "🏪 Pick up from shop" } as const;
const flat = (t: string) => t.replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trim().toLowerCase();
function fulfilChoice(text: string): "delivery" | "pickup" | null {
  const t = flat(text);
  if (/^(home delivery|delivery|deliver|home|ghar|ghar pe|home delivery please)$/.test(t)) return "delivery";
  if (/^(pick up from shop|pick up|pickup|self pickup|i will pick up|i will come|shop se lunga|store pickup)$/.test(t)) return "pickup";
  return null;
}

/** Customer came from the shop page with a cart code: load the cart and ask delivery or pickup. No AI. */
async function startCheckout(shop: Shop, customer: Customer, linkItems: LinkItem[], code = ""): Promise<{ reply: string; options: string[] }> {
  await getCart(shop.id, customer.id); // makes sure the cart row exists
  const { data: products } = await db().from("products").select("*").eq("shop_id", shop.id).limit(150);
  const items: CartItem[] = [];
  const gone: string[] = [];
  for (const li of linkItems) {
    const p = (products ?? []).find((x: Product) => x.id === li.product_id);
    const left = p ? availableQty(p, li.variant) : 0;
    const label = li.variant ? `${li.name} (${li.variant})` : li.name;
    if (!p || left === 0) { gone.push(label); continue; }
    const qty = left === null ? li.qty : Math.min(li.qty, left);
    if (qty < li.qty) gone.push(`${label}: only ${qty} left`);
    items.push({ product_id: p.id, name: label, price: priceFor(p, li.variant), qty, variant: li.variant ?? undefined });
  }
  // A code typed on the shop page comes with the order message ("Code: DIWALI10").
  const found = code ? await findCode(shop.id, code) : null;
  const check = found ? checkCode(found, cartTotal(items)) : null;
  await saveCart(customer.id, { items, delivery: {}, coupon: found && check?.ok ? found.code : null });
  if (!items.length) return { reply: "Sorry 🙏 everything in this cart has just sold out. Tap *See items in stock* to see what's available.", options: menuOptions(shop) };
  const fee = Number(shop.delivery_fee) || 0;
  const lines = items.map((i) => `• ${i.qty} x *${i.name}* - ${rupees(i.price * i.qty)}`);
  const reply = [
    "🛒 *Your order*",
    ...lines,
    "",
    `Items total: *${rupees(cartTotal(items))}*`,
    found && check?.ok ? `🏷️ Code *${found.code}*: -${rupees(check.amount)}` : "",
    code && !(found && check?.ok) ? `⚠️ Code ${normCode(code)} not applied: ${check && !check.ok ? check.reason : "This code is not valid."}` : "",
    gone.length ? `\n⚠️ Changed because of stock: ${gone.join(", ")}` : "",
    "",
    "How would you like to get it?",
    `🛵 *Home delivery*${fee ? ` (${rupees(fee)} delivery fee)` : " (free)"}`,
    "🏪 *Pick up from shop* (no delivery fee)",
  ].filter((x, i, a) => !(x === "" && a[i - 1] === "")).join("\n");
  return { reply, options: [FULFIL.delivery, FULFIL.pickup] };
}

/** Customer tapped Home delivery / Pick up: save it and ask for the right details. No AI. */
async function chooseFulfilment(shop: Shop, customer: Customer, method: "delivery" | "pickup"): Promise<string | null> {
  const cart = await getCart(shop.id, customer.id);
  if (!cart.items.length) return null;
  await saveCart(customer.id, { delivery: { ...cart.delivery, method } });
  const off = discAmount(await cartDiscount(shop.id, cart.coupon, cart.items));
  const total = cartTotal(cart.items) - off + (method === "pickup" ? 0 : Number(shop.delivery_fee) || 0);
  if (method === "delivery")
    return `Great, we'll deliver it 🛵 Total with delivery: *${rupees(total)}*\n\nPlease send in one message:\n1. Your name\n2. Full address with pincode\n3. Preferred delivery date and time`;
  return [
    `Great, you can pick it up from the shop 🏪 Total: *${rupees(total)}* (no delivery fee)`,
    shop.hours ? `\n🕒 Shop hours: ${shop.hours}` : "",
    shop.city ? `📍 ${shop.name}, ${shop.city}` : "",
    "\nPlease send in one message:\n1. Your name\n2. Date and time you'll come to the shop",
  ].filter(Boolean).join("\n");
}

/** Without AI: take the customer's message as their details (the shop sees it as written) and show the summary. */
async function checkoutWithoutAi(shop: Shop, customer: Customer, text: string): Promise<string | null> {
  const cart = await getCart(shop.id, customer.id);
  const d = cart.delivery;
  if (!cart.items.length || !d.method || readyToConfirm(cart.items, d) || text.trim().length < 6) return null;
  const firstLine = text.split(/\n|,|\/\//)[0].replace(/^\s*(name\s*[-:]?\s*)/i, "").trim().slice(0, 60);
  const delivery: Delivery = { ...d, name: d.name || firstLine || customer.name || "Customer" };
  if (d.method === "pickup") delivery.date = text.trim();
  else delivery.address = text.trim();
  await saveCart(customer.id, { delivery });
  const fee = feeFor(shop, delivery);
  const sub = cartTotal(cart.items);
  const disc = await cartDiscount(shop.id, cart.coupon, cart.items);
  const off = discAmount(disc);
  return [
    "Thank you! Here's your order:",
    ...cart.items.map((i) => `• ${i.qty} x *${i.name}* - ${rupees(i.price * i.qty)}`),
    ...(off ? [`🏷️ Code ${disc!.code}: -${rupees(off)}`] : []),
    d.method === "pickup" ? "🏪 Pick up from shop" : `🛵 Home delivery: ${rupees(fee)}`,
    `*Total: ${rupees(sub - off + fee)}*`,
    "",
    `${d.method === "pickup" ? "Pickup details" : "Delivery details"}: ${text.trim()}`,
    "",
    "Tap *Confirm order* to get the payment QR.",
  ].join("\n");
}

const CONFIRM_WORDS = /^\s*(yes|confirm order|yess+|yeah|yep|ok|okay|confirm|confirmed|done|sure|place( the)? order|haan|haa|ha|ji|haan ji|ji haan|theek hai|thik hai|ok confirm|yes confirm|yes please)\s*[.!👍🙏✅]*\s*$/i;

/**
 * "yes" right after the bot asked to confirm, with the items and address already saved:
 * place the order in code. Fast, and works even when every AI is rate limited.
 */
async function quickConfirm(shop: Shop, customer: Customer, text: string): Promise<{ reply: string; photos: Photo[] } | null> {
  if (!CONFIRM_WORDS.test(text.replace(/^[^\p{L}\p{N}]+/u, ""))) return null;
  const cart = await getCart(shop.id, customer.id);
  if (!readyToConfirm(cart.items, cart.delivery)) return null;
  const { data: lastBot } = await db()
    .from("messages")
    .select("body")
    .eq("customer_id", customer.id)
    .eq("role", "bot")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!lastBot || !/confirm|place (the |your )?order|proceed/i.test(lastBot.body ?? "")) return null;
  const { data: products } = await db().from("products").select("*").eq("shop_id", shop.id).limit(150);
  const ctx: ToolContext = { shop, customer, products: products ?? [], photos: [] };
  const result = await runTool("place_order", {}, ctx);
  if (!ctx.placed) return { reply: result.replace(/^Error:\s*/, "Sorry, ").replace(/ Tell the customer.*$/, ""), photos: [] };
  const reply = `Thank you! 🙏 Your order #${ctx.placed.order_number} is ready. Please complete the payment to confirm it.\n\n${paymentInstructions(shop, ctx.placed)}\n\nTrack your order any time: ${trackUrl(ctx.placed)}`;
  return { reply: toWhatsAppFormat(reply), photos: ctx.photos };
}

/** The customer typed just a code ("DIWALI10" or "code diwali10"): apply it without AI. */
async function typedCode(shop: Shop, customer: Customer, text: string): Promise<string | null> {
  const m = text.match(/^\s*(?:(?:discount|promo|coupon)?\s*code\s*[:\-]?\s*)?([A-Za-z0-9][A-Za-z0-9 -]{2,19})\s*[.!]?\s*$/i);
  if (!m || !/\d|^[A-Z0-9 -]+$/.test(m[1].trim())) return null; // codes have a digit or are typed in capitals
  const found = await findCode(shop.id, m[1]);
  if (!found) return null;
  const cart = await getCart(shop.id, customer.id);
  const r = checkCode(found, cart.items.length ? cartTotal(cart.items) : Number(found.min_order));
  if (!r.ok) return `Sorry 🙏 ${r.reason}`;
  await saveCart(customer.id, { coupon: found.code });
  if (!cart.items.length) return `🏷️ Code *${found.code}* saved: ${describeCode(found)}. It will be applied when you order. Tap *See items in stock* to start shopping.`;
  const fee = feeFor(shop, cart.delivery);
  const total = cartTotal(cart.items) - r.amount + fee;
  return `🏷️ Code *${found.code}* applied: -${rupees(r.amount)}\nNew total: *${rupees(total)}*${cart.delivery.method ? "" : " + delivery if you choose home delivery"}`;
}

/** The customer tapped a star row: save it on their latest delivered order. */
async function saveRating(customer: Customer, rating: number): Promise<string | null> {
  const { data: o } = await db()
    .from("orders")
    .select("id, shop_id, customer_id, order_number, delivery")
    .eq("customer_id", customer.id)
    .eq("status", "delivered")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!o) return null;
  try {
    await saveReview({ id: o.id, shop_id: o.shop_id, customer_id: o.customer_id, name: o.delivery?.name || customer.name || "" }, rating);
  } catch (e) {
    console.warn("[review] not saved (run 015_growth.sql?):", (e as Error).message);
    return "Thank you for your feedback! 🙏";
  }
  return rating >= 4
    ? `Thank you for the ${rating}⭐ rating! 🙏 It means a lot to us.\n\nWould you like to add a few words for other customers? Write them here: ${trackUrl(o)}#review`
    : `Thank you for telling us 🙏 We're sorry it wasn't better. The shop will look into it.\n\nYou can tell us what went wrong here: ${trackUrl(o)}#review`;
}

/** Ask for a star rating after delivery (only inside WhatsApp's 24-hour window). */
export const RATING_ASK = (n: number) => `How was your order #${n}? Please rate us, it helps our small shop a lot 🙏`;
export { RATING_OPTIONS };

/** "Track my order": the latest order in detail (with a pay QR if unpaid), older ones in one line. */
async function trackOrders(shop: Shop, customer: Customer): Promise<{ reply: string; photos: Photo[] }> {
  const { data } = await db()
    .from("orders")
    .select("*")
    .eq("customer_id", customer.id)
    .order("created_at", { ascending: false })
    .limit(5);
  const orders = (data ?? []) as TrackedOrder[];
  if (orders.length === 0)
    return { reply: "You don't have any orders with us yet. Tap *See items in stock* to start shopping 🛍️", photos: [] };
  // Show an order that is still on its way first; otherwise the latest one.
  const main = orders.find((o) => !["delivered", "cancelled"].includes(o.status)) ?? orders[0];
  let reply = orderStatusText(main);
  const photos: Photo[] = [];
  if (main.status === "awaiting_payment") {
    reply += `\n\n${paymentInstructions(shop, main)}`;
    const qr = main.payment_url ? null : paymentQrUrl(shop, main);
    if (qr) photos.push({ url: qr, caption: `Scan to pay ${rupees(main.total)} · Order #${main.order_number}` });
  }
  const others = orders.filter((o) => o.id !== main.id).slice(0, 3);
  if (others.length) reply += `\n\nYour other orders:\n${others.map(orderOneLine).join("\n")}`;
  return { reply, photos };
}

/**
 * Entry point for one incoming customer message (from WhatsApp or the test chat).
 * Saves it, runs the AI if the bot is active, saves the reply and returns it.
 * Returns null when nothing should be sent (duplicate, bot paused, etc.).
 */
export type Cta = { body: string; footer: string; label: string; url: string; image: string | null };

/** A chat the owner took over goes back to the bot after this long with no reply from the shop. */
const AUTO_RESUME_MS = 2 * 60_000;

export async function handleCustomerMessage(opts: {
  shop: Shop;
  customer: Customer;
  text: string | null;
  waMessageId?: string;
}): Promise<{ reply: string; photos: Photo[]; options: string[]; cta?: Cta } | null> {
  const { shop, customer, waMessageId } = opts;
  // A new conversation = first message ever, or the first after 12 quiet hours.
  const newChat =
    !customer.last_message_at || Date.now() - new Date(customer.last_message_at).getTime() > 12 * 3600_000;
  // "🛒 Order JVS-48213" from the shop page: swap the code for the full cart so the bot (and the dashboard) see the items.
  const link = opts.text ? await findCartLink(shop.id, opts.text) : null;
  const linkCode = link ? (opts.text!.match(/code\s*[:\-]?\s*([A-Za-z0-9-]{3,20})/i)?.[1] ?? "") : "";
  if (link) opts = { ...opts, text: cartLinkText(link) + (linkCode ? `\nDiscount code: ${linkCode}` : "") };
  const text = opts.text ?? "[customer sent a non-text message]";

  const { error } = await db()
    .from("messages")
    .insert({ shop_id: shop.id, customer_id: customer.id, role: "customer", body: text, wa_message_id: waMessageId ?? null });
  if (error?.code === "23505") return null; // Meta re-delivered a message we already handled.
  if (error) throw dbError(error);
  await db().from("customers").update({ last_message_at: new Date().toISOString() }).eq("id", customer.id);

  if (!shop.bot_enabled) return null;
  // DukaanBot plan ran out (trial or ₹99 month + grace): stay quiet; the owner sees a Pay banner in the dashboard.
  if (!botAllowed(await getBilling(db(), shop.id))) return null;
  if (customer.bot_paused) {
    // The owner took over. Resume by itself once the shop side has been quiet for a while.
    const { data: last } = await db()
      .from("messages")
      .select("created_at")
      .eq("customer_id", customer.id)
      .in("role", ["owner", "bot"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const quietFor = last ? Date.now() - new Date(last.created_at).getTime() : Infinity;
    if (quietFor < AUTO_RESUME_MS) return null;
    await db().from("customers").update({ bot_paused: false }).eq("id", customer.id);
  }

  let reply: string;
  let photos: Photo[] = [];
  let options: string[] = [];
  let cta: Cta | undefined;
  let quick: { reply: string; photos: Photo[] } | null = null;
  let paidOrder: { order_number: number; total: number } | null = null;
  reply = "";
  const choice = opts.text ? matchMenu(opts.text) : null;
  const fulfil = opts.text && !link ? fulfilChoice(opts.text) : null;
  let fulfilReply: string | null = null;
  let codeReply: string | null = null;
  const rating = opts.text ? ratingFrom(opts.text) : null;
  let rated: string | null = null;
  if (rating && (rated = await saveRating(customer, rating))) {
    reply = rated;
  } else if (link) {
    ({ reply, options } = await startCheckout(shop, customer, link.items, linkCode));
  } else if (fulfil && (fulfilReply = await chooseFulfilment(shop, customer, fulfil))) {
    reply = fulfilReply;
  } else if (choice === "track" || (opts.text && !choice && isTrackRequest(opts.text))) {
    ({ reply, photos } = await trackOrders(shop, customer));
    options = menuOptions(shop);
  } else if (choice) {
    const { data: products } = await db().from("products").select("*").eq("shop_id", shop.id).order("category").limit(150);
    reply = menuAnswer(choice, shop, products ?? []);
    // "See items in stock" goes out as one message with a "View collection" button (no menu list under it).
    cta = choice === "stock" ? stockInvite(shop, products ?? []) ?? undefined : undefined;
    options = cta ? [] : menuOptions(shop);
  } else if (opts.text && isGreeting(opts.text)) {
    // Greetings get the shop's welcome message (Settings) or a ready-made one: instant, no AI call.
    reply = renderWelcome(shop.welcome_message?.trim() || welcomeExamples(shop)[0].text, customer.name, shop.name) + "\n\nTap an option below, or type *menu* any time to see them again.";
    options = menuOptions(shop);
  } else if (opts.text && isMenuRequest(opts.text)) {
    reply = "What would you like to do? Tap an option below 👇";
    options = menuOptions(shop);
  } else if (opts.text === null) {
    const { data: pending } = await db()
      .from("orders")
      .select("order_number, total")
      .eq("customer_id", customer.id)
      .eq("status", "awaiting_payment")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (pending) {
      reply = `Thank you! 🙏 We've received your screenshot for order #${pending.order_number}. The shop will check the payment and confirm your order shortly.`;
      if (!customer.is_test)
        await notifyOwner(
          shop,
          `📸 Customer +${customer.wa_number} sent a payment screenshot for order #${pending.order_number} (${rupees(pending.total)}). Check your UPI app, then mark it Paid in the dashboard to confirm the order.`
        );
    } else {
      reply = "Sorry, I can only read text messages for now 🙏 Please type your question.";
    }
  } else if (PAID_WORDS.test(opts.text) && (paidOrder = await awaitingPayment(customer.id))) {
    // "Paid" / "payment done": tell the owner straight away, no AI needed.
    reply = `Thank you! 🙏 We've noted your payment for order #${paidOrder.order_number} (${rupees(paidOrder.total)}). The shop will check it and confirm your order shortly.\n\nIf you have a payment screenshot, please send it here too.`;
    if (!customer.is_test)
      await notifyOwner(
        shop,
        `💰 Customer +${customer.wa_number} says they paid for order #${paidOrder.order_number} (${rupees(paidOrder.total)}). Check your UPI app, then mark it Paid in the dashboard to confirm the order.`
      );
  } else if (/^\s*stop\s*$/i.test(opts.text)) {
    await db().from("customers").update({ opted_in: false }).eq("id", customer.id);
    reply = "You won't receive offers from us any more. You can still message us any time to order.";
  } else if ((codeReply = await typedCode(shop, customer, opts.text))) {
    reply = codeReply;
  } else if ((quick = await quickConfirm(shop, customer, opts.text))) {
    ({ reply, photos } = quick);
  } else {
    try {
      ({ reply, photos } = await runAgent(shop, customer));
      const after = await getCart(shop.id, customer.id);
      if (readyToConfirm(after.items, after.delivery) && /confirm|place (your|the) order|shall i place|proceed/i.test(reply)) {
        // Summary shown and everything collected: one tap to confirm (placed in code, no AI).
        options = [CONFIRM_BUTTON];
      } else if (after.items.length && !after.delivery.method && !after.delivery.address && /pick ?up|delivery/i.test(reply)) {
        options = [FULFIL.delivery, FULFIL.pickup];
      } else if (newChat || isGreeting(opts.text)) {
        options = menuOptions(shop);
        reply += "\n\nTap an option below, or type *menu* any time to see them again.";
      }
    } catch (e) {
      console.error("[agent] failed:", e);
      // AI is down but the customer is mid-checkout: keep the order moving without it.
      const fb = await checkoutWithoutAi(shop, customer, opts.text).catch(() => null);
      if (fb) {
        reply = fb;
        options = [CONFIRM_BUTTON];
      } else {
      reply = "Sorry, I'm having trouble right now. The shop owner will reply to you soon.";
      // In Test the bot, show the owner why (real customers never see this).
      if (customer.is_test) reply += `\n\n⚠️ Test only, the reason: ${String((e as Error)?.message ?? e).slice(0, 400)}`;
      }
    }
  }

  const botRow = { shop_id: shop.id, customer_id: customer.id, role: "bot", body: reply };
  const { error: saveErr } = await db()
    .from("messages")
    .insert(options.length ? { ...botRow, options } : botRow);
  if (saveErr && options.length) {
    console.warn("[agent] could not save menu options (did you run 006_quick_menu.sql?)", saveErr.message);
    await db().from("messages").insert(botRow);
  }
  for (const ph of photos) {
    await db()
      .from("messages")
      .insert({ shop_id: shop.id, customer_id: customer.id, role: "bot", body: ph.caption, image_url: ph.url });
  }
  return { reply, photos, options, cta };
}
