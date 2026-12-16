// DukaanBot's own subscription: a 30-day free trial, then ₹99 a month.
// Rows live in shop_billing (see supabase/012_billing.sql). Owners can read theirs; only the server writes.

export const GRACE_DAYS = 3;
const DAY = 86_400_000;

export type BillingRow = { shop_id: string; trial_ends_at: string; paid_until: string | null; note?: string };

export type Billing = {
  /** trial: free days left. active: paid. grace: just ran out, bot still answers. expired: bot is paused. */
  status: "trial" | "active" | "grace" | "expired";
  /** The date the current period ends (trial end or paid-until). */
  endsAt: Date | null;
  /** Whole days until endsAt (negative once past). */
  daysLeft: number;
  /** Days of grace left before the bot pauses (only for "grace"). */
  graceLeft: number;
};

/** No row (migration not run yet, or a lookup failed) counts as an open trial, so a hiccup never silences a shop. */
export function billingStatus(row: BillingRow | null | undefined, now = Date.now()): Billing {
  if (!row) return { status: "trial", endsAt: null, daysLeft: 30, graceLeft: GRACE_DAYS };
  const trial = new Date(row.trial_ends_at);
  const paid = row.paid_until ? new Date(row.paid_until) : null;
  const end = paid && paid > trial ? paid : trial;
  const daysLeft = Math.ceil((end.getTime() - now) / DAY);
  const graceLeft = Math.max(0, Math.ceil((end.getTime() + GRACE_DAYS * DAY - now) / DAY));
  const isPaid = !!paid && paid > trial;
  if (end.getTime() > now) return { status: isPaid ? "active" : "trial", endsAt: end, daysLeft, graceLeft };
  if (graceLeft > 0) return { status: "grace", endsAt: end, daysLeft, graceLeft };
  return { status: "expired", endsAt: end, daysLeft, graceLeft: 0 };
}

/** Bot answers customers unless the plan has fully run out. */
export const botAllowed = (b: Billing) => b.status !== "expired";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function getBilling(supabase: any, shopId: string): Promise<Billing> {
  try {
    const { data, error } = await supabase.from("shop_billing").select("*").eq("shop_id", shopId).maybeSingle();
    if (error) return billingStatus(null);
    return billingStatus(data);
  } catch {
    return billingStatus(null);
  }
}

export const fmtDate = (d: Date | null) =>
  d ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) : "";
