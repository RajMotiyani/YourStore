export type Shop = {
  id: string;
  owner_id: string;
  name: string;
  description: string;
  city: string;
  languages: string;
  upi_id: string;
  delivery_fee: number;
  delivery_areas: string;
  hours: string;
  extra_instructions: string;
  owner_whatsapp: string;
  wa_phone_number_id: string | null;
  wa_access_token: string | null;
  bot_enabled: boolean;
  business_type: string | null;
  upi_qr_url: string | null;
  shop_phone: string;
  instagram: string;
  offers: string;
  wa_display_number: string;
  theme_color?: string; // after 009_theme.sql
  theme_mode?: string; // "light" | "dark" | "auto"
  welcome_message?: string; // after 010_welcome.sql
  gstin?: string; // after 015_growth.sql
  bill_address?: string;
  auto_bill?: boolean;
};

export type Product = {
  id: string;
  shop_id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  image_url: string;
  in_stock: boolean;
  /** null = unlimited. Ignored when the product has variants. */
  stock_qty: number | null;
  variants: Variant[];
  unit: string;
};

/** A colour/size option. stock null = unlimited. */
export type Variant = {
  name: string;
  stock: number | null;
  price?: number | null;
  image_url?: string;
  /** The photo was made by "Make colour photos" (shown as a colour preview). */
  preview?: boolean;
  /** Close-up of the real fabric, shown next to a colour preview. */
  swatch_url?: string;
};

const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Find an option by name, forgiving spacing and separators ("Pink M", "pink/m" -> "Pink / M"). */
export function findVariant(p: Product, name: string | null | undefined, allowPartial = false): Variant | undefined {
  const want = squash(String(name ?? ""));
  if (!want) return undefined;
  const vs = p.variants ?? [];
  return (
    vs.find((v) => squash(v.name) === want) ??
    // For photos: "Pink" matches "Pink / M".
    (allowPartial ? vs.find((v) => squash(v.name.split("/")[0]) === want) : undefined)
  );
}

/** Price of a product, or of one of its options if that option has its own price. */
export function priceFor(p: Product, variant?: string | null): number {
  const v = variant ? findVariant(p, variant) : undefined;
  return v?.price !== null && v?.price !== undefined ? Number(v.price) : Number(p.price);
}

/** How many can be sold right now: null = unlimited, 0 = sold out. */
export function availableQty(p: Product, variant?: string | null): number | null {
  if (!p.in_stock) return 0;
  const variants = p.variants ?? [];
  if (variants.length > 0) {
    if (!variant) {
      // Product-level view: unlimited if any option is unlimited, else the sum.
      if (variants.some((v) => v.stock === null || v.stock === undefined)) return null;
      return variants.reduce((s, v) => s + Math.max(0, v.stock ?? 0), 0);
    }
    const v = findVariant(p, variant);
    if (!v) return 0;
    return v.stock === null || v.stock === undefined ? null : Math.max(0, v.stock);
  }
  return p.stock_qty === null || p.stock_qty === undefined ? null : Math.max(0, p.stock_qty);
}

export const stockLabel = (n: number | null) => (n === null ? "" : n === 0 ? "sold out" : `${n} left`);

export type Customer = {
  id: string;
  shop_id: string;
  wa_number: string;
  name: string;
  opted_in: boolean;
  bot_paused: boolean;
  is_test: boolean;
  last_message_at?: string | null;
};

export type CartItem = {
  product_id: string;
  name: string;
  price: number;
  qty: number;
  variant?: string;
  note?: string;
};

export type Delivery = {
  /** "delivery" = home delivery, "pickup" = customer collects from the shop. Not set = not asked yet. */
  method?: "delivery" | "pickup";
  name?: string;
  address?: string;
  date?: string;
  notes?: string;
};

export type Order = {
  id: string;
  order_number: number;
  shop_id: string;
  customer_id: string;
  items: CartItem[];
  subtotal: number;
  delivery_fee: number;
  total: number;
  delivery: Delivery;
  status: OrderStatus;
  payment_url: string | null;
  paid_at: string | null;
  created_at: string;
  shipment?: Shipment | null;
  /** Rupees taken off by a discount code (015_growth.sql). */
  discount?: number | null;
  discount_code?: string | null;
};

/** Courier details the shop adds when it ships an order. */
export type Shipment = { courier: string; awb: string; link: string; receipt_url: string; shipped_at: string };

export const COURIERS = ["India Post (Speed Post)", "Delhivery", "Blue Dart", "DTDC", "Shiprocket", "Xpressbees", "Ecom Express", "Shadowfax", "Ekart", "Professional Couriers", "Trackon", "Local delivery person"];

/** Customer-facing lines describing a shipment (no Markdown). */
export function shipmentLines(s: Shipment) {
  return [s.courier && `Courier: ${s.courier}`, s.awb && `Tracking number (AWB): ${s.awb}`, s.link && `Track with courier: ${s.link}`].filter(Boolean) as string[];
}

export const ORDER_STATUSES = [
  "awaiting_payment",
  "paid",
  "preparing",
  "out_for_delivery",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  awaiting_payment: "Awaiting payment",
  paid: "Paid",
  preparing: "Preparing",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const rupees = (n: number) =>
  "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });

/** Fake customer number used by the dashboard test chat. */
export const TEST_NUMBER = "910000000000";

/** Status label that fits the order: pickup orders are "Ready for pickup" / "Collected". */
export function statusLabel(status: OrderStatus, pickup?: boolean) {
  if (pickup && status === "out_for_delivery") return "Ready for pickup";
  if (pickup && status === "delivered") return "Collected";
  return STATUS_LABEL[status];
}
export const isPickup = (o: { delivery?: { method?: string } | null }) => o.delivery?.method === "pickup";
