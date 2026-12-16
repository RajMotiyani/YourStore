import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { billingStatus, fmtDate, type BillingRow } from "@/lib/billing";
import { esc, sendEmail } from "@/lib/email";
import { COMPANY, helpLink } from "@/lib/company";
import { reportError } from "@/lib/alerts";

export const runtime = "nodejs";

const DAY = 86_400_000;

// Daily: emails shop owners 3 days before their trial or paid month ends (once per period),
// and clears problem logs older than 30 days. Vercel Cron sends "Authorization: Bearer <CRON_SECRET>".
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabaseAdmin() as any;
  const app = (process.env.NEXT_PUBLIC_APP_URL || "https://www.dukaanbot.co.in").replace(/\/+$/, "");
  let sent = 0;
  try {
    const { data: rows, error } = await db.from("shop_billing").select("*, shops(id, name, owner_id)");
    if (error) throw new Error(error.message);
    for (const row of (rows ?? []) as (BillingRow & { reminded_at: string | null; shops: { id: string; name: string; owner_id: string } })[]) {
      const b = billingStatus(row);
      if (!b.endsAt || !row.shops) continue;
      const due = b.status === "grace" || ((b.status === "trial" || b.status === "active") && b.daysLeft <= 3);
      // One reminder per period: skip if we already reminded within 4 days of this end date.
      const already = row.reminded_at && new Date(row.reminded_at).getTime() > b.endsAt.getTime() - 4 * DAY;
      if (!due || already) continue;
      const { data: u } = await db.auth.admin.getUserById(row.shops.owner_id);
      const email = u?.user?.email;
      if (!email) continue;
      const shop = esc(row.shops.name);
      const when = fmtDate(b.endsAt);
      const subject = b.status === "grace" ? `Your DukaanBot plan has ended – ${row.shops.name}` : `Your DukaanBot ${b.status === "trial" ? "free trial" : "plan"} ends on ${when}`;
      const help = helpLink(`Hi, I want to pay for DukaanBot. My shop: ${row.shops.name}`);
      const html =
        `<p>Namaste 🙏</p>` +
        (b.status === "grace"
          ? `<p>The DukaanBot plan for <b>${shop}</b> ended on ${when}. Your bot keeps replying for ${b.graceLeft} more day(s), then it pauses.</p>`
          : `<p>The DukaanBot ${b.status === "trial" ? "free trial" : "plan"} for <b>${shop}</b> ends on <b>${when}</b>.</p>`) +
        `<p>To keep your WhatsApp bot answering customers, pay ₹${COMPANY.priceRupees} for the next month on <a href="${app}/dashboard/plan">My plan</a>.</p>` +
        (help ? `<p>Questions? <a href="${help}">Chat with us on WhatsApp</a>.</p>` : "") +
        `<p>Team DukaanBot</p>`;
      if (await sendEmail(email, subject, html)) {
        await db.from("shop_billing").update({ reminded_at: new Date().toISOString() }).eq("shop_id", row.shop_id);
        sent++;
      }
    }
    await db.from("app_errors").delete().lt("created_at", new Date(Date.now() - 30 * DAY).toISOString());
  } catch (e) {
    await reportError("billing reminders failed", e);
    return NextResponse.json({ ok: false, sent }, { status: 500 });
  }
  return NextResponse.json({ ok: true, sent });
}
