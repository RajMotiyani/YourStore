// The business behind DukaanBot, shown on the Privacy, Terms, Refund and Contact pages.
// Set these in Vercel (Settings → Environment Variables, type "Plain"), exactly as on your Udyam certificate.

const env = (k: string, fallback: string) => (process.env[k] ?? "").trim() || fallback;

/** Digits with country code; a bare 10-digit Indian mobile gets 91 in front. */
function indianPhone(raw: string) {
  const d = raw.replace(/\D/g, "").replace(/^0+/, "");
  return d.length === 10 ? `91${d}` : d;
}

export const COMPANY = {
  /** Brand customers see. */
  brand: "DukaanBot",
  /** Legal name, as on Udyam / Shop & Establishment. */
  legalName: env("NEXT_PUBLIC_COMPANY_NAME", "DukaanBot"),
  /** City and state, or full address. */
  address: env("NEXT_PUBLIC_COMPANY_ADDRESS", "Bhopal, Madhya Pradesh, India"),
  email: env("NEXT_PUBLIC_CONTACT_EMAIL", ""),
  /** With country code, digits only, e.g. 919876543210. */
  phone: indianPhone(env("NEXT_PUBLIC_CONTACT_PHONE", "")),
  /** Grievance officer under the IT Rules / DPDP Act (usually the owner). */
  grievanceOfficer: env("NEXT_PUBLIC_GRIEVANCE_OFFICER", ""),
  /** Courts for disputes. */
  jurisdiction: env("NEXT_PUBLIC_JURISDICTION", "Bhopal, Madhya Pradesh"),
  /** UPI ID that receives the ₹99 subscription (until Razorpay is added). */
  payUpi: env("NEXT_PUBLIC_PAY_UPI", ""),
  price: "₹99 per month",
  priceRupees: 99,
  trialDays: 30,
  updated: "15 December 2026",
};

/** WhatsApp chat link to the DukaanBot team, or "" if no phone is set. */
export function helpLink(text = "Hi, I need help with DukaanBot") {
  return COMPANY.phone ? `https://wa.me/${COMPANY.phone}?text=${encodeURIComponent(text)}` : "";
}
