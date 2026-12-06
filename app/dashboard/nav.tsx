"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const I = {
  orders: "M3 7h18M5 7l1.5 12.5A2 2 0 0 0 8.5 21h7a2 2 0 0 0 2-1.5L19 7M9 7V5a3 3 0 0 1 6 0v2",
  catalogue: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  chats: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z",
  test: "M12 3v3M5 9h14v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM9 13h.01M15 13h.01M9.5 17h5",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  shop: "M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6",
};

export function Icon({ d, size = 22 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

const LINKS = [
  { href: "/dashboard", label: "Orders", icon: I.orders, tour: "orders" },
  { href: "/dashboard/products", label: "Catalogue", icon: I.catalogue, tour: "catalogue" },
  { href: "/dashboard/chats", label: "Chats", icon: I.chats, tour: "chats" },
  { href: "/dashboard/test-chat", label: "Test bot", icon: I.test, tour: "test" },
  { href: "/dashboard/settings", label: "Settings", icon: I.settings, tour: "settings" },
];

function useActive() {
  const path = usePathname();
  return (href: string) => (href === "/dashboard" ? path === href : path.startsWith(href));
}

/** Left menu on a computer. */
export function SideNav({ shopName, shopUrl, logout }: { shopName: string; shopUrl: string; logout: () => Promise<void> }) {
  const active = useActive();
  return (
    <aside className="db-side">
      <div className="db-logo">
        <span className="db-avatar">{shopName.slice(0, 1).toUpperCase()}</span>
        <b>{shopName}</b>
      </div>
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} data-tour={l.tour} className={`db-side-link${active(l.href) ? " on" : ""}`}>
          <Icon d={l.icon} size={20} /> {l.label}
        </Link>
      ))}
      <a className="db-side-link" href={shopUrl} target="_blank" rel="noreferrer" data-tour="shop">
        <Icon d={I.shop} size={20} /> Shop page ↗
      </a>
      <span className="spacer" />
      <form action={logout}>
        <button className="db-ghost" style={{ width: "100%" }}>Log out</button>
      </form>
    </aside>
  );
}

/** Top bar + bottom tabs on a phone. */
export function MobileNav({ shopName, shopUrl }: { shopName: string; shopUrl: string }) {
  const active = useActive();
  return (
    <>
      <header className="db-top">
        <span className="db-avatar">{shopName.slice(0, 1).toUpperCase()}</span>
        <b className="db-top-name">{shopName}</b>
        <a className="db-top-btn" href={shopUrl} target="_blank" rel="noreferrer" data-tour="shop">
          <Icon d={I.shop} size={18} /> Shop page
        </a>
      </header>
      <nav className="db-tabs">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} data-tour={l.tour} className={active(l.href) ? "on" : undefined}>
            <Icon d={l.icon} />
            <span>{l.label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
