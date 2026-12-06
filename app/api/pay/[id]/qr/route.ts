import QRCode from "qrcode";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isUpiId, upiUri } from "@/lib/payments";

export const runtime = "nodejs";

// PNG QR code for one order: scanning it opens any UPI app with the shop's UPI ID
// and the exact amount filled in. WhatsApp fetches this URL to show the image.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const db = supabaseAdmin() as any;
  const { data: order } = await db.from("orders").select("*, shops(*)").eq("id", id).maybeSingle();
  if (!isUpiId(order?.shops?.upi_id)) return new Response("Not found", { status: 404 });

  const png = await QRCode.toBuffer(upiUri(order.shops, order), { width: 512, margin: 2 });
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600" },
  });
}
