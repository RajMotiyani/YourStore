import Link from "next/link";
import { getOwnerShop } from "@/lib/shop";
import { logout } from "../login/actions";
import { DashboardShell } from "./shell";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { shop } = await getOwnerShop();
  return (
    <DashboardShell shop={shop} logout={logout}>
      {!shop.wa_phone_number_id && (
        <div className="notice">
          WhatsApp is not connected yet. Add your products, try the bot in <Link href="/dashboard/test-chat">Test bot</Link>,
          then connect WhatsApp in <Link href="/dashboard/settings">Settings</Link>.
        </div>
      )}
      {children}
    </DashboardShell>
  );
}
