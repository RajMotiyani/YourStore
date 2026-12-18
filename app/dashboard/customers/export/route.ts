import { getOwnerShop } from "@/lib/shop";
import { customerList } from "@/lib/customers";
import { istDay, toCsv, phoneCell } from "@/lib/reports";

export async function GET() {
  const { supabase, shop } = await getOwnerShop();
  const list = (await customerList(supabase, shop.id)).sort((a, b) => b.spent - a.spent);
  const rows: (string | number)[][] = [
    ["Name", "WhatsApp", "Paid orders", "Total spent", "Last order", "First message", "Offers allowed"],
    ...list.map((c) => [c.name, phoneCell(c.wa_number), c.orders, Math.round(c.spent), c.lastOrder ? istDay(c.lastOrder) : "", istDay(c.created_at), c.opted_in ? "Yes" : "No (typed STOP)"]),
  ];
  return new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="customers-${istDay(new Date())}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
