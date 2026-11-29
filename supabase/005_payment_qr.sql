-- Run this once in Supabase > SQL Editor to let shops upload their own UPI QR code.

-- ---------- Shop's own payment QR (optional) ----------
alter table shops add column if not exists upi_qr_url text;
