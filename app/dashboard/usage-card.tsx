import type { T } from "@/lib/i18n";
import type { Usage } from "@/lib/usage";

/** "WhatsApp messages this month: 640 of 1,000 free" with a bar. */
export function UsageCard({ u, t, compact = false }: { u: Usage; t: T; compact?: boolean }) {
  const over = u.extra > 0;
  const near = !over && u.pct >= 80;
  const colour = over ? "#b3261e" : near ? "#c77700" : "var(--brand, #128c7e)";
  return (
    <div className="card db-usage" style={over || near ? { borderColor: colour } : undefined}>
      <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 4 }}>
        <b>💬 {t("WhatsApp messages this month")}</b>
        <span><b style={{ color: colour }}>{u.sent.toLocaleString("en-IN")}</b> {t("of {n} free", { n: u.free.toLocaleString("en-IN") })}</span>
      </div>
      <div className="db-usage-bar" role="img" aria-label={`${u.pct}%`}><div style={{ width: `${u.pct}%`, background: colour }} /></div>
      {over ? (
        <p className="muted" style={{ margin: 0 }}>{t("{n} over the free limit. Meta charges about ₹{cost} for these (₹0.115 each, plus tax).", { n: u.extra.toLocaleString("en-IN"), cost: u.cost })}</p>
      ) : near ? (
        <p className="muted" style={{ margin: 0 }}>{t("Almost at the free limit. After {n}, Meta charges ₹0.115 per message.", { n: u.free.toLocaleString("en-IN") })}</p>
      ) : !compact ? (
        <p className="muted" style={{ margin: 0 }}>{t("Bot and your replies to customers. Meta gives {n} free each month; after that it charges ₹0.115 per message. Messages from customers are always free.", { n: u.free.toLocaleString("en-IN") })}</p>
      ) : null}
    </div>
  );
}
