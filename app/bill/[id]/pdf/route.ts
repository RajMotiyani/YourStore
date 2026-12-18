import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { billDate, loadBill } from "@/lib/bill";

// The bill as a PDF (sent on WhatsApp as a document, and the "Download PDF" button).
export const dynamic = "force-dynamic";

/** Indian grouping, "Rs." instead of ₹ (the built-in PDF fonts have no ₹ sign). */
const money = (n: number) => "Rs. " + Number(n).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const b = await loadBill((await params).id);
  if (!b) return new Response("Not found", { status: 404 });

  const pdf = await PDFDocument.create();
  pdf.setTitle(`Bill ${b.number} - ${b.shop.name}`);
  pdf.setCreator(b.shop.name);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const charset = new Set(font.getCharacterSet());
  // Letters the built-in font can't draw (e.g. Hindi) become "?" instead of breaking the PDF.
  const safe = (s: string) => [...s.replace(/₹/g, "Rs. ").replace(/[\r\t]/g, " ")].map((c) => (c === "\n" || charset.has(c.codePointAt(0)!) ? c : "?")).join("");

  const W = 595.28, H = 841.89, M = 44;
  let page = pdf.addPage([W, H]);
  let y = H - M;
  const hex = b.shop.color.replace("#", "");
  const brand = rgb(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255);
  const grey = rgb(0.4, 0.4, 0.4);

  const text = (s: string, x: number, size = 10, f: PDFFont = font, color = rgb(0, 0, 0)) => page.drawText(safe(s), { x, y, size, font: f, color });
  const right = (s: string, xRight: number, size = 10, f: PDFFont = font, color = rgb(0, 0, 0)) =>
    page.drawText(safe(s), { x: xRight - f.widthOfTextAtSize(safe(s), size), y, size, font: f, color });
  /** Split text into lines that fit the width. */
  const wrap = (s: string, width: number, size = 10, f: PDFFont = font) => {
    const out: string[] = [];
    for (const para of safe(s).split("\n")) {
      let line = "";
      for (const word of para.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (f.widthOfTextAtSize(next, size) <= width || !line) line = next;
        else { out.push(line); line = word; }
      }
      out.push(line);
    }
    return out;
  };
  const newPageIfNeeded = (need: number) => {
    if (y - need > M) return;
    page = pdf.addPage([W, H]);
    y = H - M;
  };

  page.drawRectangle({ x: 0, y: H - 8, width: W, height: 8, color: brand });
  // Shop (left) and bill details (right)
  text(b.shop.name, M, 18, bold);
  right("BILL", W - M, 18, bold, brand);
  y -= 20;
  const left = [b.shop.address, b.shop.phone && `Phone: ${b.shop.phone}`, b.shop.gstin && `GSTIN: ${b.shop.gstin}`].filter(Boolean) as string[];
  const status = b.cancelled ? "CANCELLED" : b.paid ? "PAID" : "PAYMENT PENDING";
  const rightLines = [`Bill no. ${b.number}`, `Date: ${billDate(b.date)}`, status];
  const leftWrapped = left.flatMap((l) => wrap(l, 300));
  for (let i = 0; i < Math.max(leftWrapped.length, rightLines.length); i++) {
    if (leftWrapped[i]) text(leftWrapped[i], M, 10, font, grey);
    if (rightLines[i]) right(rightLines[i], W - M, 10, i === 2 ? bold : font);
    y -= 14;
  }
  y -= 6;
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.7, color: rgb(0.8, 0.8, 0.8) });
  y -= 18;

  text("Bill to", M, 9, font, grey);
  y -= 14;
  text(b.customer.name, M, 11, bold);
  y -= 14;
  for (const l of [b.customer.phone, ...wrap(b.customer.address, W - 2 * M)].filter(Boolean)) {
    text(l, M, 10);
    y -= 13;
  }
  y -= 10;

  // Items table
  const cols = { n: M + 4, item: M + 26, qty: W - M - 190, rate: W - M - 95, amt: W - M - 4 };
  const header = () => {
    page.drawRectangle({ x: M, y: y - 6, width: W - 2 * M, height: 20, color: rgb(0.95, 0.95, 0.95) });
    text("#", cols.n, 10, bold);
    text("Item", cols.item, 10, bold);
    right("Qty", cols.qty, 10, bold);
    right("Rate", cols.rate, 10, bold);
    right("Amount", cols.amt, 10, bold);
    y -= 22;
  };
  header();
  b.items.forEach((it, i) => {
    const lines = wrap(it.name, cols.qty - cols.item - 40);
    const note = it.note ? wrap(it.note, cols.qty - cols.item - 40, 8) : [];
    newPageIfNeeded(14 * lines.length + 10 * note.length + 10);
    text(String(i + 1), cols.n);
    right(String(it.qty), cols.qty);
    right(money(it.price), cols.rate);
    right(money(it.price * it.qty), cols.amt);
    lines.forEach((l, k) => { text(l, cols.item); if (k < lines.length - 1) y -= 13; });
    for (const l of note) { y -= 11; text(l, cols.item, 8, font, grey); }
    y -= 8;
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.4, color: rgb(0.88, 0.88, 0.88) });
    y -= 14;
  });

  // Totals
  newPageIfNeeded(110);
  const sumX = W - M - 220;
  const row = (label: string, value: string, f: PDFFont = font, size = 10) => { text(label, sumX, size, f); right(value, cols.amt, size, f); y -= 16; };
  row("Items total", money(b.subtotal));
  if (b.discount > 0) row(`Discount${b.discountCode ? ` (${b.discountCode})` : ""}`, `-${money(b.discount)}`);
  if (!b.customer.pickup) row("Delivery", money(b.deliveryFee));
  page.drawLine({ start: { x: sumX, y: y + 10 }, end: { x: W - M, y: y + 10 }, thickness: 1.2 });
  y -= 2;
  row("Total", money(b.total), bold, 13);

  y -= 26;
  newPageIfNeeded(40);
  const thanks = "Thank you for shopping with us!";
  page.drawText(thanks, { x: (W - font.widthOfTextAtSize(thanks, 10)) / 2, y, size: 10, font });
  y -= 14;
  const note = "This is a computer-generated bill and needs no signature.";
  page.drawText(note, { x: (W - font.widthOfTextAtSize(note, 8)) / 2, y, size: 8, font, color: grey });

  const bytes = await pdf.save();
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Bill-${b.number}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
