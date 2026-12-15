// The business behind DukaanBot, shown on the Privacy, Terms, Refund and Contact pages.
// Set these in Vercel (Settings → Environment Variables, type "Plain"), exactly as on your Udyam certificate.

const env = (k: string, fallback: string) => (process.env[k] ?? "").trim() || fallback;

export const COMPANY = {
  /** Brand customers see. */
  brand: "DukaanBot",
  /** Legal name, as on Udyam / Shop & Establishment. */
  legalName: env("NEXT_PUBLIC_COMPANY_NAME", "DukaanBot"),
  /** City and state, or full address. */
  address: env("NEXT_PUBLIC_COMPANY_ADDRESS", "Bhopal, Madhya Pradesh, India"),
  email: env("NEXT_PUBLIC_CONTACT_EMAIL", ""),
  /** With country code, digits only, e.g. 919876543210. */
  phone: env("NEXT_PUBLIC_CONTACT_PHONE", "").replace(/\D/g, ""),
  /** Grievance officer under the IT Rules / DPDP Act (usually the owner). */
  grievanceOfficer: env("NEXT_PUBLIC_GRIEVANCE_OFFICER", ""),
  /** Courts for disputes. */
  jurisdiction: env("NEXT_PUBLIC_JURISDICTION", "Bhopal, Madhya Pradesh"),
  price: "₹99 per month",
  trialDays: 30,
  updated: "15 December 2026",
};
