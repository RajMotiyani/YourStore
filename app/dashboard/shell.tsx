import { brandStyle, themeMode } from "@/lib/theme";
import { MobileNav, SideNav } from "./nav";
import { Tour } from "./tour";

export function DashboardShell({
  shop,
  logout,
  children,
}: {
  shop: { id: string; name: string; theme_color?: string; theme_mode?: string };
  logout: () => Promise<void>;
  children: React.ReactNode;
}) {
  const shopUrl = `/shop/${shop.id}`;
  return (
    <div className="db" data-mode={themeMode(shop)} style={brandStyle(shop)}>
      <SideNav shopName={shop.name} shopUrl={shopUrl} logout={logout} />
      <MobileNav shopName={shop.name} shopUrl={shopUrl} />
      <main className="db-main">{children}</main>
      <Tour shopId={shop.id} shopName={shop.name} />
    </div>
  );
}
