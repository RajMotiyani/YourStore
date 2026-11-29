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
};

export type Customer = {
  id: string;
  shop_id: string;
  wa_number: string;
  name: string;
  opted_in: boolean;
  bot_paused: boolean;
  is_test: boolean;
};

export type CartItem = {
  product_id: string;
  name: string;
  price: number;
  qty: number;
  note?: string;
};

export type Delivery = {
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
};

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
