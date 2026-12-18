import { getOwnerShop } from "@/lib/shop";
import { STATUS_LABEL } from "@/lib/types";
import { asRange, istDay, rangeBounds, saleDate, summarise, toCsv, phoneCell, type ReportOrder } from "@/lib/reports";

// Paid orders of the chosen period as a CSV file that opens in Excel.
export async function GET(req: Request) {
  const range = asRange(new URL(req.url).searchParams.get("range") ?? undefined);
  const { supabase, shop } = await getOwnerShop();
  const { from, to } = rangeBounds(range);
  const { data } = await supabase
    .from("orders")
    .select("id, order_number, status, items, subtotal, discount, discount_code, delivery_fee, total, delivery, paid_at, created_at, customer_id, customers(name, wa_number, is_test)")
    .eq("shop_id", shop.id)
    .order("created_at", { ascending: false })
    .limit(5000);
  const r = summarise((data ?? []) as unknown as ReportOrder[], from, to);
  const rows: (string | number)[][] = [
    ["Order no.", "Date", "Customer", "WhatsApp", "Items", "Quantity", "Items total", "Discount", "Discount code", "Delivery fee", "Total", "Status", "Delivery or pickup", "Address"],
    ...r.paid
      .sort((a, b) => saleDate(a).localeCompare(saleDate(b)))
      .map((o) => [
        o.order_number,
        istDay(saleDate(o)),
        o.delivery?.name || o.customers?.name || "",
        o.customers?.wa_number ? phoneCell(o.customers.wa_number) : "",
        (o.items ?? []).map((i) => `${i.qty} x ${i.name}`).join("; "),
        (o.items ?? []).reduce((s, i) => s + i.qty, 0),
        Number(o.subtotal),
        Number(o.discount) || 0,
        o.discount_code ?? "",
        Number(o.delivery_fee),
        Number(o.total),
        STATUS_LABEL[o.status],
        o.delivery?.method === "pickup" ? "Pickup" : "Delivery",
        o.delivery?.method === "pickup" ? "" : o.delivery?.address ?? "",
      ]),
    [],
    ["", "", "", "", "Total", r.items, "", r.discounts, "", "", r.sales],
  ];
  return new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="sales-${range}-${istDay(new Date())}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
