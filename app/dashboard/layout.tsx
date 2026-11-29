import Link from "next/link";
import { getOwnerShop } from "@/lib/shop";
import { logout } from "../login/actions";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { shop } = await getOwnerShop();
  return (
    <>
      <nav className="nav">
        <Link className="brand" href="/dashboard">{shop.name}</Link>
        <Link className="link" href="/dashboard">Orders</Link>
        <Link className="link" href="/dashboard/products">Catalogue</Link>
        <Link className="link" href="/dashboard/chats">Chats</Link>
        <Link className="link" href="/dashboard/test-chat">Test the bot</Link>
        <Link className="link" href="/dashboard/settings">Settings</Link>
        <a className="link" href={`/shop/${shop.id}`} target="_blank" rel="noreferrer">Your shop page ↗</a>
        <span className="spacer" />
        <form action={logout}><button className="secondary">Log out</button></form>
      </nav>
      <main className="wrap">
        {!shop.wa_phone_number_id && (
          <div className="notice">
            WhatsApp is not connected yet. Add your products, try the bot in <Link href="/dashboard/test-chat">Test the bot</Link>,
            then connect WhatsApp in <Link href="/dashboard/settings">Settings</Link>.
          </div>
        )}
        {children}
      </main>
    </>
  );
}
