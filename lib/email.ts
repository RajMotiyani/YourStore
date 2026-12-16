import "server-only";

/** Sends one email through Resend (resend.com). Does nothing when RESEND_API_KEY isn't set. */
export async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || "DukaanBot <hello@dukaanbot.co.in>";
  if (!key || !to) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, html }),
    });
    if (!res.ok) console.warn("[email] not sent:", res.status, (await res.text()).slice(0, 200));
    return res.ok;
  } catch (e) {
    console.warn("[email] not sent:", (e as Error).message);
    return false;
  }
}

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
