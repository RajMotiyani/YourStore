import { brandStyle, themeMode } from "@/lib/theme";
import { helpLink } from "@/lib/company";
import { MobileNav, SideNav } from "./nav";
import { Tour } from "./tour";
import { LangProvider } from "./lang";
import type { Lang } from "@/lib/i18n";

export function DashboardShell({
  shop,
  logout,
  lang = "en",
  admin = false,
  children,
}: {
  shop: { id: string; name: string; theme_color?: string; theme_mode?: string };
  logout: () => Promise<void>;
  lang?: Lang;
  admin?: boolean;
  children: React.ReactNode;
}) {
  const shopUrl = `/shop/${shop.id}`;
  const help = helpLink(`Hi, I need help with DukaanBot. My shop: ${shop.name}`);
  return (
    <LangProvider lang={lang}>
    <div className="db" data-mode={themeMode(shop)} style={brandStyle(shop)} lang={lang}>
      <SideNav shopName={shop.name} shopUrl={shopUrl} helpUrl={help} logout={logout} admin={admin} />
      <MobileNav shopName={shop.name} shopUrl={shopUrl} helpUrl={help} admin={admin} />
      <main className="db-main">{children}</main>
      <Tour shopId={shop.id} shopName={shop.name} />
    </div>
    </LangProvider>
  );
}
