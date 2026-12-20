import { getOwnerShop } from "@/lib/shop";
import type { Product } from "@/lib/types";
import { OrdersView, type OrderRow } from "./orders-view";
import { setupSteps } from "@/lib/onboarding";
import { getLang, getT } from "@/lib/lang";
import { monthUsage } from "@/lib/usage";
import { UsageCard } from "./usage-card";

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; saved?: string; warn?: string; q?: string }> }) {
  const { status, saved, warn, q } = await searchParams;
  const { supabase, shop } = await getOwnerShop();
  const [{ data: orders }, { data: products }, { data: paused }, { count: testChats }] = await Promise.all([
    supabase
      .from("orders")
      .select("*, customers(id, name, wa_number, is_test)")
      .eq("shop_id", shop.id)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("products").select("*").eq("shop_id", shop.id),
    supabase.from("customers").select("id, name, wa_number").eq("shop_id", shop.id).eq("bot_paused", true).eq("is_test", false).limit(20),
    supabase.from("customers").select("id", { count: "exact", head: true }).eq("shop_id", shop.id).eq("is_test", true).not("last_message_at", "is", null),
  ]);
  const lang = await getLang();
  // Warn on the home page only when the shop is near or over Meta's free messages.
  const [usage, { t }] = await Promise.all([monthUsage(supabase, shop.id), getT()]);
  const steps = setupSteps(shop, (products ?? []).length, (testChats ?? 0) > 0);
  return (
    <>
    {usage.pct >= 80 && <UsageCard u={usage} t={t} compact />}
    <OrdersView
      shop={shop}
      lang={lang}
      orders={(orders ?? []) as OrderRow[]}
      products={(products ?? []) as Product[]}
      paused={paused ?? []}
      steps={steps}
      filter={status}
      q={q}
      saved={saved}
      warn={warn}
    />
    </>
  );
}
