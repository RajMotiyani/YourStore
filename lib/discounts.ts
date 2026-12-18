import { rupees } from "./types";

/** A shop's discount code (table discount_codes, 015_growth.sql). */
export type DiscountCode = {
  id: string;
  shop_id: string;
  code: string;
  kind: "percent" | "flat";
  value: number;
  min_order: number;
  max_uses: number | null;
  used_count: number;
  expires_at: string | null;
  active: boolean;
  created_at: string;
};

/** Codes are stored and compared in capitals without spaces: "diwali 10" = "DIWALI10". */
export const normCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);

/** "10% off" / "₹100 off", plus the conditions. */
export function describeCode(c: Pick<DiscountCode, "kind" | "value" | "min_order" | "expires_at">) {
  const off = c.kind === "percent" ? `${Number(c.value)}% off` : `${rupees(c.value)} off`;
  const parts = [off];
  if (Number(c.min_order) > 0) parts.push(`on orders of ${rupees(c.min_order)} or more`);
  if (c.expires_at) parts.push(`till ${new Date(c.expires_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}`);
  return parts.join(" ");
}

/**
 * Check a code against an items total. Returns the rupee discount (never more than the items
 * total, whole rupees) or the reason it can't be used, in words for the customer.
 */
export function checkCode(c: DiscountCode | null | undefined, itemsTotal: number, now = Date.now()): { ok: true; amount: number } | { ok: false; reason: string } {
  if (!c || !c.active) return { ok: false, reason: "This code is not valid." };
  if (c.expires_at && new Date(c.expires_at).getTime() < now) return { ok: false, reason: "This code has expired." };
  if (c.max_uses !== null && c.max_uses !== undefined && c.used_count >= c.max_uses) return { ok: false, reason: "This code has been fully used." };
  if (itemsTotal < Number(c.min_order)) return { ok: false, reason: `This code works on orders of ${rupees(c.min_order)} or more.` };
  const raw = c.kind === "percent" ? (itemsTotal * Number(c.value)) / 100 : Number(c.value);
  const amount = Math.max(0, Math.min(itemsTotal, Math.round(raw)));
  return { ok: true, amount };
}

/** Status of a code for the owner's list. */
export function codeState(c: DiscountCode, now = Date.now()): "active" | "paused" | "expired" | "used up" {
  if (c.expires_at && new Date(c.expires_at).getTime() < now) return "expired";
  if (c.max_uses !== null && c.max_uses !== undefined && c.used_count >= c.max_uses) return "used up";
  return c.active ? "active" : "paused";
}
