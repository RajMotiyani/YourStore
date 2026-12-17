import Link from "next/link";
import { getOwnerShop } from "@/lib/shop";
import { getBilling } from "@/lib/billing";
import { getT } from "@/lib/lang";
import { isAdmin } from "@/lib/admin";
import { logout } from "../login/actions";
import { DashboardShell } from "./shell";
import { PlanBanner } from "./plan/banner";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { supabase, shop } = await getOwnerShop();
  const [{ lang, t }, billing, admin] = await Promise.all([getT(), getBilling(supabase, shop.id), isAdmin()]);
  const test = <Link href="/dashboard/test-chat">{t("Test bot")}</Link>;
  const settings = <Link href="/dashboard/settings">{t("Settings")}</Link>;
  // Split the sentence around the two links so it reads right in either language.
  const parts = t("Add your products, try the bot in {test}, then connect WhatsApp in {settings}.").split(/(\{test\}|\{settings\})/);
  return (
    <DashboardShell shop={shop} logout={logout} lang={lang} admin={admin}>
      <PlanBanner billing={billing} t={t} />
      {!shop.wa_phone_number_id && (
        <div className="notice">
          {t("WhatsApp is not connected yet.")}{" "}
          {parts.map((p, i) => (p === "{test}" ? <span key={i}>{test}</span> : p === "{settings}" ? <span key={i}>{settings}</span> : p))}
        </div>
      )}
      {children}
    </DashboardShell>
  );
}
