"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getOwnerShop } from "@/lib/shop";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { fetchBotNumber, sendWhatsAppText, sendWhatsAppImage, sendWhatsAppMenu, sendOrderUpdate, inServiceWindow, ORDER_UPDATE_TEMPLATE } from "@/lib/whatsapp";

/** Show a yellow note on the Orders page (a thrown error would show a blank error page in production). */
function warnOwner(msg: string): never {
  redirect(`/dashboard?warn=${encodeURIComponent(msg.slice(0, 600))}`);
}

/** Plain-language reason for a failed customer update. */
function templateHint(msg: string) {
  if (/132001|template name does not exist|does not exist in/i.test(msg))
    return `Their last message was over 24 hours ago, so WhatsApp needs the approved "${ORDER_UPDATE_TEMPLATE}" template. Create it in WhatsApp Manager (see README: Order updates after 24 hours).`;
  if (/132000|132012|parameter/i.test(msg))
    return `The "${ORDER_UPDATE_TEMPLATE}" template must have exactly 3 variables: {{1}} order number, {{2}} status, {{3}} tracking link.`;
  if (/131047|re-engagement/i.test(msg)) return "Their last message was over 24 hours ago.";
  return msg.slice(0, 200);
}
import { confirmationText } from "@/lib/payments";
import { isGstin, sendBill } from "@/lib/bill";
import { trackUrl } from "@/lib/tracking";
import { RATING_ASK, RATING_OPTIONS, countDiscount, getOrCreateCustomer, handleCustomerMessage, releaseItems, STOCK_TAKEN, takeStock } from "@/lib/agent";
import { ORDER_STATUSES, STATUS_LABEL, TEST_NUMBER, shipmentLines, type OrderStatus, type Shipment, type Variant } from "@/lib/types";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

// ---------- settings ----------

export async function saveSettings(form: FormData) {
  const { supabase, shop, user } = await getOwnerShop();
  const digits = (s: string) => s.replace(/\D/g, "");
  const update: Record<string, unknown> = {
    name: str(form, "name") || "My Shop",
    description: str(form, "description"),
    city: str(form, "city"),
    languages: str(form, "languages"),
    upi_id: str(form, "upi_id"),
    delivery_fee: Number(str(form, "delivery_fee")) || 0,
    delivery_areas: str(form, "delivery_areas"),
    hours: str(form, "hours"),
    extra_instructions: str(form, "extra_instructions"),
    owner_whatsapp: digits(str(form, "owner_whatsapp")),
    wa_phone_number_id: str(form, "wa_phone_number_id") || null,
    bot_enabled: form.get("bot_enabled") === "on",
    business_type: str(form, "business_type") || null,
    shop_phone: str(form, "shop_phone"),
    instagram: str(form, "instagram"),
    offers: str(form, "offers"),
  };
  // When connected, the bot's number comes from Meta only (below), never from the form.
  if (!update.wa_phone_number_id) update.wa_display_number = digits(str(form, "wa_display_number"));
  // Only replace the token when a new one is typed (we never show the saved one).
  const qr = form.get("upi_qr");
  if (qr instanceof File && qr.size > 0) update.upi_qr_url = await uploadPhoto(supabase, user.id, qr);
  else if (form.get("remove_upi_qr") === "on") update.upi_qr_url = null;

  const token = str(form, "wa_access_token");
  if (token) update.wa_access_token = token;
  // "Order on WhatsApp" must reach the bot, so use the bot's own number from Meta when connected.
  const botNumber = await fetchBotNumber(update.wa_phone_number_id as string | null, token || shop.wa_access_token);
  if (botNumber) update.wa_display_number = botNumber;
  const { error } = await supabase.from("shops").update(update).eq("id", shop.id);
  if (error) throw new Error(error.message);

  // Theme is saved on its own so a missing 009_theme.sql doesn't block the rest.
  let warn = "";
  const color = str(form, "theme_color").toLowerCase();
  const mode = str(form, "theme_mode");
  if (/^#[0-9a-f]{6}$/.test(color) || ["light", "dark", "auto"].includes(mode)) {
    const theme: Record<string, string> = {};
    if (/^#[0-9a-f]{6}$/.test(color)) theme.theme_color = color;
    if (["light", "dark", "auto"].includes(mode)) theme.theme_mode = mode;
    const { error: themeErr } = await supabase.from("shops").update(theme).eq("id", shop.id);
    if (themeErr) warn = "Your colours weren't saved. Run supabase/009_theme.sql in Supabase (SQL Editor), then save again.";
  }
  if (form.has("gstin")) {
    const gstin = str(form, "gstin").toUpperCase().replace(/\s/g, "");
    if (gstin && !isGstin(gstin)) warn = (warn ? warn + " " : "") + "The GST number doesn't look right (it has 15 letters and numbers, like 23ABCDE1234F1Z5), so it wasn't saved.";
    const bills: Record<string, unknown> = { bill_address: str(form, "bill_address").slice(0, 300), auto_bill: form.get("auto_bill") === "on" };
    if (!gstin || isGstin(gstin)) bills.gstin = gstin;
    const { error: bErr } = await supabase.from("shops").update(bills).eq("id", shop.id);
    if (bErr) warn = (warn ? warn + " " : "") + "Your bill details weren't saved. Run supabase/015_growth.sql in Supabase (SQL Editor), then save again.";
  }
  if (form.has("welcome_message")) {
    const { error: wErr } = await supabase.from("shops").update({ welcome_message: str(form, "welcome_message").slice(0, 1000) }).eq("id", shop.id);
    if (wErr) warn = (warn ? warn + " " : "") + "Your welcome message wasn't saved. Run supabase/010_welcome.sql in Supabase (SQL Editor), then save again.";
  }
  revalidatePath("/", "layout");
  redirect(warn ? `/dashboard?saved=1&warn=${encodeURIComponent(warn)}` : "/dashboard?saved=1");
}

// ---------- products ----------

export async function saveProduct(form: FormData) {
  const { supabase, shop, user } = await getOwnerShop();
  const id = str(form, "id");
  const row = {
    shop_id: shop.id,
    name: str(form, "name"),
    description: str(form, "description"),
    category: str(form, "category"),
    price: Number(str(form, "price")) || 0,
    in_stock: form.get("in_stock") === "on",
    stock_qty: str(form, "stock_qty") === "" ? null : Math.max(0, parseInt(str(form, "stock_qty"), 10) || 0),
    unit: str(form, "unit"),
  } as Record<string, unknown>;
  if (!row.name) throw new Error("Product name is required");

  // Options table: rows opt_name_N / opt_stock_N / opt_price_N / opt_photo_N.
  // opt_old_N carries the row's previous name so its photo survives a rename.
  let oldVariants: Variant[] = [];
  if (id) {
    const { data } = await supabase.from("products").select("variants").eq("id", id).single();
    oldVariants = (data?.variants as Variant[]) ?? [];
  }
  const num = (v: string) => (v === "" || isNaN(Number(v)) ? null : Math.max(0, Number(v)));
  const variants: Variant[] = [];
  for (let n = 0; n < 50; n++) {
    if (!form.has(`opt_name_${n}`)) break;
    const name = str(form, `opt_name_${n}`);
    if (!name || variants.some((v) => v.name.toLowerCase() === name.toLowerCase())) continue;
    const old = oldVariants.find((v) => v.name === (str(form, `opt_old_${n}`) || name));
    let image_url = old?.image_url ?? "";
    let preview = old?.preview ?? false;
    let swatch_url = old?.swatch_url ?? "";
    const vPhoto = form.get(`opt_photo_${n}`);
    if (vPhoto instanceof File && vPhoto.size > 0) {
      image_url = await uploadPhoto(supabase, user.id, vPhoto);
      // A photo from "Make colour photos" is a colour preview; a real photo replaces the preview.
      preview = str(form, `opt_preview_${n}`) === "1";
      if (!preview) swatch_url = "";
    }
    const swatch = form.get(`opt_swatch_${n}`);
    if (swatch instanceof File && swatch.size > 0) swatch_url = await uploadPhoto(supabase, user.id, swatch);
    const stock = num(str(form, `opt_stock_${n}`));
    variants.push({
      name,
      stock: stock === null ? null : Math.floor(stock),
      price: num(str(form, `opt_price_${n}`)),
      image_url,
      ...(preview ? { preview: true } : {}),
      ...(swatch_url ? { swatch_url } : {}),
    });
  }
  row.variants = variants;

  const photo = form.get("photo");
  if (photo instanceof File && photo.size > 0) {
    row.image_url = await uploadPhoto(supabase, user.id, photo);
  } else if (form.get("remove_photo") === "on") {
    row.image_url = "";
  }
  const { error } = id
    ? await supabase.from("products").update(row).eq("id", id)
    : await supabase.from("products").insert(row);
  if (error) throw new Error(error.message);
  revalidatePath("/dashboard/products");
  // Back to the catalogue list (out of edit mode), ready for the next product.
  redirect(`/dashboard/products?saved=${encodeURIComponent(String(row.name))}`);
}

async function uploadPhoto(supabase: Awaited<ReturnType<typeof getOwnerShop>>["supabase"], userId: string, file: File) {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file (JPG or PNG).");
  if (file.size > 5 * 1024 * 1024) throw new Error("Photo is too big. Please use one under 5 MB.");
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  // Uploaded as the logged-in owner into their own folder (see the storage policy
  // in supabase/002_product_photos.sql). The bucket is public so WhatsApp can fetch it.
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const storage = supabase.storage.from("product-images");
  const { error } = await storage.upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(`Photo upload failed: ${error.message}. Did you run supabase/002_product_photos.sql?`);
  return storage.getPublicUrl(path).data.publicUrl;
}

/** "Add many photos": one product per call, so each upload stays small. Returns the new product's name. */
export async function addPhotoProduct(form: FormData) {
  const { supabase, shop, user } = await getOwnerShop();
  const name = str(form, "name");
  const price = Number(str(form, "price"));
  if (!name) throw new Error("Name is missing");
  if (!(price >= 0) || str(form, "price") === "") throw new Error("Price is missing");
  const photo = form.get("photo");
  const image_url = photo instanceof File && photo.size > 0 ? await uploadPhoto(supabase, user.id, photo) : "";
  // "Red, Blue" x "M, L" -> Red - M, Red - L, Blue - M, Blue - L, each with the same quantity.
  const list = (k: string) => [...new Set(str(form, k).split(/[,/]+/).map((x) => x.trim()).filter(Boolean))].slice(0, 20);
  const colours = list("colours"), sizes = list("sizes");
  const qtyText = str(form, "qty");
  const qty = qtyText === "" || isNaN(Number(qtyText)) ? null : Math.max(0, Math.floor(Number(qtyText)));
  const names = colours.length && sizes.length ? colours.flatMap((c) => sizes.map((z) => `${c} - ${z}`)) : [...colours, ...sizes];
  const variants: Variant[] = names.slice(0, 50).map((n) => ({ name: n, stock: qty, price: null, image_url: "" }));
  const { error } = await supabase.from("products").insert({
    shop_id: shop.id,
    name,
    price,
    category: str(form, "category"),
    description: "",
    image_url,
    in_stock: true,
    variants,
    stock_qty: variants.length ? null : qty,
  });
  if (error) throw new Error(error.message);
  return name;
}

/** Called once after a batch, so the list refreshes. */
export async function refreshProducts() {
  revalidatePath("/dashboard/products");
}

export async function toggleStock(form: FormData) {
  const { supabase } = await getOwnerShop();
  await supabase
    .from("products")
    .update({ in_stock: form.get("in_stock") === "true" })
    .eq("id", str(form, "id"));
  revalidatePath("/dashboard/products");
}

/** "Sold in shop": the owner sold one at the counter (−1), or got one back (+1). */
export async function adjustShopStock(form: FormData) {
  const { supabase, shop } = await getOwnerShop();
  const id = str(form, "id");
  const variant = str(form, "variant");
  // Only the owner's own products (RLS also checks this).
  const { data: p } = await supabase.from("products").select("id").eq("id", id).eq("shop_id", shop.id).maybeSingle();
  if (!p) return;
  const admin = supabaseAdmin() as any;
  if (str(form, "delta") === "+1") await admin.rpc("release_stock", { p_product: id, p_variant: variant, p_qty: 1 });
  else await admin.rpc("reserve_stock", { p_product: id, p_variant: variant, p_qty: 1 }); // stops at 0
  revalidatePath("/dashboard/products");
  revalidatePath(`/shop/${shop.id}`);
}

export async function deleteProduct(form: FormData) {
  const { supabase } = await getOwnerShop();
  await supabase.from("products").delete().eq("id", str(form, "id"));
  revalidatePath("/dashboard/products");
}

// ---------- orders ----------

const CUSTOMER_UPDATE: Partial<Record<OrderStatus, string>> = {
  paid: "", // uses confirmationText()
  preparing: "📦 Your order #{n} is being prepared.\nTrack it: {track}",
  out_for_delivery: "🛵 Your order #{n} is out for delivery!\nTrack it: {track}",
  delivered: "🎉 Order #{n} delivered. Hope you love it! Reply anytime to order again.",
  cancelled: "Your order #{n} has been cancelled. Message us if you have any questions.",
};

/** Short one-line status for the WhatsApp template (used when the customer's last message was over 24h ago). */
const STATUS_LINE: Partial<Record<OrderStatus, string>> = {
  paid: "Payment received, your order is confirmed ✅",
  preparing: "Your order is being prepared 📦",
  out_for_delivery: "Your order is out for delivery 🛵",
  delivered: "Your order has been delivered 🎉",
  cancelled: "Your order has been cancelled. Message us if you have any questions",
};

export async function setOrderStatus(form: FormData) {
  const { supabase, shop } = await getOwnerShop();
  const status = str(form, "status") as OrderStatus;
  if (!ORDER_STATUSES.includes(status)) throw new Error("Bad status");
  const { data: before } = await supabase.from("orders").select("*").eq("id", str(form, "id")).single();
  if (!before) throw new Error("Order not found");
  if (before.status === status) return;
  if (before.status === "cancelled") warnOwner("A cancelled order can't be reopened. Ask the customer to order again.");
  if (status === "awaiting_payment" && STOCK_TAKEN.includes(before.status))
    warnOwner("This order is already paid, so it can't go back to Awaiting payment. Cancel it instead if needed.");
  const patch: Record<string, unknown> = { status };
  if (status === "paid") patch.paid_at = new Date().toISOString();
  // Remember when this status was reached (for the tracking timeline).
  const history = [...(Array.isArray(before.status_history) ? before.status_history : []), { status, at: new Date().toISOString() }];
  const update = (p: Record<string, unknown>) =>
    supabase.from("orders").update(p).eq("id", str(form, "id")).select("*, customers(wa_number, is_test, last_message_at)").single();
  const { data: order, error: upErr } = await update("status_history" in before ? { ...patch, status_history: history } : patch);
  if (upErr) warnOwner(upErr.message);

  // Stock goes down when the order is paid, and back up if a paid order is cancelled.
  let stockWarning = "";
  let sendWarning = "";
  if (order && !STOCK_TAKEN.includes(before.status) && STOCK_TAKEN.includes(status)) {
    const r = await takeStock(before.items ?? []);
    if (!r.ok) stockWarning = r.item;
    await countDiscount(before, 1);
  }
  if (order && status === "cancelled" && STOCK_TAKEN.includes(before.status)) {
    await releaseItems(before.items ?? []);
    await countDiscount(before, -1);
  }

  // Pickup orders: "ready for pickup" / "collected" instead of delivery wording.
  const pickup = order?.delivery?.method === "pickup";
  const PICKUP_UPDATE: Partial<Record<OrderStatus, string>> = {
    out_for_delivery: "🏪 Your order #{n} is ready for pickup! Please collect it from the shop.\nTrack it: {track}",
    delivered: "🎉 Order #{n} collected. Thank you for shopping with us! Reply anytime to order again.",
  };
  const template = status === "paid" && order ? confirmationText(order) : (pickup && PICKUP_UPDATE[status]) || CUSTOMER_UPDATE[status];
  if (order && template) {
    const text = template.replace("{n}", String(order.order_number)).replace("{track}", trackUrl(order));
    await supabase.from("messages").insert({ shop_id: shop.id, customer_id: order.customer_id, role: "bot", body: text });
    if (!order.customers?.is_test) {
      try {
        await sendOrderUpdate(shop, order.customers.wa_number, {
          lastMessageAt: order.customers.last_message_at,
          fullText: text,
          orderNumber: order.order_number,
          statusLine: (pickup && status === "out_for_delivery" ? "Your order is ready for pickup at the shop 🏪" : pickup && status === "delivered" ? "Your order has been collected 🎉" : STATUS_LINE[status]) ?? status,
          trackLink: trackUrl(order),
        });
      } catch (e) {
        console.warn("status update not sent:", (e as Error).message);
        sendWarning = templateHint((e as Error).message);
      }
    }
  }
  // After delivery, ask for a rating with tappable stars (the tracking page also has a review form).
  if (order && status === "delivered" && !sendWarning) {
    const ask = RATING_ASK(order.order_number);
    const isTest = order.customers?.is_test;
    if (isTest || inServiceWindow(order.customers?.last_message_at)) {
      let sent = !!isTest;
      if (!isTest) sent = await sendWhatsAppMenu(shop, order.customers.wa_number, ask, RATING_OPTIONS, "⭐ Rate us").then(() => true, (e) => (console.warn("rating ask not sent:", e.message), false));
      if (sent) {
        const { error: oErr } = await supabase.from("messages").insert({ shop_id: shop.id, customer_id: order.customer_id, role: "bot", body: ask, options: RATING_OPTIONS });
        if (oErr) await supabase.from("messages").insert({ shop_id: shop.id, customer_id: order.customer_id, role: "bot", body: ask });
      }
    }
  }
  // The bill goes with the payment confirmation (Settings → Bills can turn this off).
  if (order && status === "paid" && shop.auto_bill !== false && !order.customers?.is_test) {
    await sendBill(shop, order, order.customers).catch((e) => console.warn("bill not sent:", (e as Error).message));
  }
  revalidatePath("/dashboard");
  const warnings: string[] = [];
  if (stockWarning)
    warnings.push(
      `Order #${order?.order_number} is marked ${STATUS_LABEL[status]}, but "${stockWarning}" was already sold out (someone else paid first). Stock was not changed. Contact the customer to offer another option or a refund.`
    );
  if (sendWarning)
    warnings.push(`Order #${order?.order_number} is marked ${STATUS_LABEL[status]}, but the WhatsApp update didn't reach the customer. ${sendWarning}`);
  if (warnings.length) warnOwner(warnings.join(" "));
}

/** Courier details for a shipped order: saves them, moves the order to "out for delivery" and tells the customer. */
export async function saveShipment(form: FormData) {
  const { supabase, shop, user } = await getOwnerShop();
  const id = str(form, "id");
  const { data: before } = await supabase.from("orders").select("*").eq("id", id).eq("shop_id", shop.id).single();
  if (!before) throw new Error("Order not found");
  if (["awaiting_payment", "cancelled"].includes(before.status)) warnOwner("Courier details can be added once the order is paid.");
  const courier = (str(form, "courier_other") || str(form, "courier")).slice(0, 80);
  const awb = str(form, "awb").replace(/\s+/g, " ").slice(0, 60);
  let link = str(form, "link").slice(0, 500);
  if (link && !/^https?:\/\//i.test(link)) link = `https://${link}`;
  if (link) {
    try { new URL(link); } catch { warnOwner("The tracking link doesn't look right. Copy the full link from the courier's website or SMS."); }
  }
  const old: Partial<Shipment> = before.shipment ?? {};
  let receipt_url = form.get("remove_receipt") === "on" ? "" : old.receipt_url ?? "";
  const photo = form.get("receipt");
  if (photo instanceof File && photo.size > 0) receipt_url = await uploadPhoto(supabase, user.id, photo);
  if (!courier && !awb && !link && !receipt_url) warnOwner("Add at least the courier name, the tracking number, a link or the receipt photo.");
  const shipment: Shipment = { courier, awb, link, receipt_url, shipped_at: old.shipped_at || new Date().toISOString() };

  const patch: Record<string, unknown> = { shipment };
  const moving = ["paid", "preparing"].includes(before.status);
  if (moving) {
    patch.status = "out_for_delivery";
    if ("status_history" in before)
      patch.status_history = [...(Array.isArray(before.status_history) ? before.status_history : []), { status: "out_for_delivery", at: new Date().toISOString() }];
  }
  const { data: order, error } = await supabase.from("orders").update(patch).eq("id", id).select("*, customers(wa_number, is_test, last_message_at)").single();
  if (error) warnOwner(error.message.includes("shipment") ? "Run supabase/014_shipment.sql in Supabase first." : error.message);

  const notify = form.get("notify") !== "off";
  let sendWarning = "";
  if (order && notify) {
    const changed = old.awb !== awb || old.courier !== courier || old.link !== link;
    const text = [
      `🚚 Your order #${order.order_number} has been ${changed && old.shipped_at ? "updated with new courier details" : "shipped"}!`,
      ...shipmentLines(shipment),
      receipt_url ? "Courier receipt photo below 👇" : "",
      `Order details: ${trackUrl(order)}`,
    ].filter(Boolean).join("\n");
    await supabase.from("messages").insert({ shop_id: shop.id, customer_id: order.customer_id, role: "bot", body: text });
    if (!order.customers?.is_test) {
      try {
        const how = await sendOrderUpdate(shop, order.customers.wa_number, {
          lastMessageAt: order.customers.last_message_at,
          fullText: text,
          orderNumber: order.order_number,
          statusLine: `Shipped${courier ? ` by ${courier}` : ""}${awb ? `, tracking number ${awb}` : ""} 🚚`,
          trackLink: trackUrl(order),
        });
        if (how === "text" && receipt_url) await sendWhatsAppImage(shop, order.customers.wa_number, receipt_url, `Courier receipt · Order #${order.order_number}`).catch(() => {});
      } catch (e) {
        console.warn("shipment update not sent:", (e as Error).message);
        sendWarning = templateHint((e as Error).message);
      }
    }
  }
  revalidatePath("/dashboard");
  if (sendWarning) warnOwner(`Courier details saved for order #${order?.order_number}, but the WhatsApp message didn't reach the customer. ${sendWarning}`);
}

/** "Send bill" on an order card. */
export async function sendBillNow(form: FormData) {
  const { supabase, shop } = await getOwnerShop();
  const { data: order } = await supabase.from("orders").select("id, order_number, status, customer_id, customers(wa_number, is_test, last_message_at)").eq("id", str(form, "id")).eq("shop_id", shop.id).single();
  if (!order) warnOwner("Order not found.");
  const c = (order as any).customers;
  let how: string;
  try {
    how = await sendBill(shop, order as any, c);
  } catch (e) {
    warnOwner(`The bill for order #${order.order_number} wasn't sent. ${templateHint((e as Error).message)}`);
  }
  await supabase.from("messages").insert({ shop_id: shop.id, customer_id: order.customer_id, role: "bot", body: `🧾 Bill for order #${order.order_number} sent.` });
  revalidatePath("/dashboard");
  if (how === "late")
    warnOwner(`WhatsApp only allows sending files within 24 hours of the customer's last message. The customer can still open the bill from their order tracking link, or you can share it: open the order's "Bill" link and send it yourself.`);
}

// ---------- chats ----------

export async function setBotPaused(form: FormData) {
  const { supabase } = await getOwnerShop();
  const id = str(form, "customer_id");
  await supabase.from("customers").update({ bot_paused: form.get("paused") === "true" }).eq("id", id);
  revalidatePath(`/dashboard/chats/${id}`);
  revalidatePath("/dashboard");
}

export async function ownerReply(form: FormData) {
  const { supabase, shop } = await getOwnerShop();
  const id = str(form, "customer_id");
  const body = str(form, "body");
  if (!body) return;
  const { data: customer } = await supabase.from("customers").select("*").eq("id", id).single();
  if (!customer) throw new Error("Customer not found");
  if (!customer.is_test) {
    try {
      await sendWhatsAppText(shop, customer.wa_number, body);
    } catch (e) {
      const m = (e as Error).message;
      redirect(`/dashboard/chats/${id}?warn=${/131047|re-engagement/i.test(m) ? "window" : encodeURIComponent(m.slice(0, 300))}`);
    }
  }
  await supabase.from("messages").insert({ shop_id: shop.id, customer_id: id, role: "owner", body });
  // Owner stepped in, so the bot stays quiet until they hand it back.
  await supabase.from("customers").update({ bot_paused: true }).eq("id", id);
  revalidatePath(`/dashboard/chats/${id}`);
}

// ---------- test chat (no WhatsApp needed) ----------

export async function sendTestMessage(form: FormData) {
  const { shop } = await getOwnerShop();
  const text = str(form, "text");
  if (!text) return;
  const customer = await getOrCreateCustomer(shop.id, TEST_NUMBER, "Test customer", true);
  await handleCustomerMessage({ shop, customer, text });
  revalidatePath("/dashboard/test-chat");
}

export async function resetTestChat() {
  const { supabase, shop } = await getOwnerShop();
  await supabase.from("customers").delete().eq("shop_id", shop.id).eq("wa_number", TEST_NUMBER);
  revalidatePath("/dashboard/test-chat");
}

/**
 * Delete a customer's number from the shop: their chat, cart and orders go with it.
 * Refused while they have a paid order that is not delivered yet, so a paying
 * customer's order can't vanish by mistake.
 */
export async function deleteCustomer(form: FormData) {
  const { supabase, shop } = await getOwnerShop();
  const id = str(form, "customer_id");
  const { data: customer } = await supabase.from("customers").select("id").eq("id", id).eq("shop_id", shop.id).maybeSingle();
  if (!customer) redirect("/dashboard/chats");
  const { count } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("customer_id", id)
    .in("status", ["paid", "preparing", "out_for_delivery"]);
  if (count) redirect(`/dashboard/chats/${id}?warn=open_orders`);
  const { error } = await supabase.from("customers").delete().eq("id", id).eq("shop_id", shop.id);
  if (error) redirect(`/dashboard/chats/${id}?warn=${encodeURIComponent(error.message.slice(0, 300))}`);
  revalidatePath("/dashboard/chats");
  revalidatePath("/dashboard");
  redirect("/dashboard/chats?deleted=1");
}
