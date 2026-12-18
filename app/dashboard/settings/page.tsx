import Link from "next/link";
import { getOwnerShop } from "@/lib/shop";
import { getT } from "@/lib/lang";
import { saveSettings } from "../actions";
import { BUSINESS_TYPE_LIST } from "@/lib/businessTypes";
import { THEME_COLORS, THEME_MODES, brandColor, themeMode } from "@/lib/theme";
import { logout } from "../../login/actions";
import { welcomeExamples } from "@/lib/welcome";
import { WelcomeEditor } from "./welcome";
import { ConnectWhatsApp } from "./connect";
import { signupConfig } from "@/lib/connect";

export default async function SettingsPage() {
  const { shop } = await getOwnerShop();
  const { t } = await getT();
  const signup = signupConfig();
  const graphVersion = process.env.GRAPH_API_VERSION || "v23.0";
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://YOUR-APP.vercel.app").trim().replace(/\/+$/, "");
  return (
    <>
      <div className="row"><h1>{t("Settings")}</h1><span className="spacer" /><Link href="/dashboard/plan" className="db-top-btn">💳 {t("My plan")}</Link></div>
      <form action={saveSettings}>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>{t("🎨 Look and feel")}</h2>
          <p className="muted" style={{ marginTop: 0 }}>{t("Your brand colour is used on this dashboard, your shop page and the order tracking page.")}</p>
          <div className="field">
            <label>{t("Brand colour")}</label>
            <div className="db-swatches">
              {THEME_COLORS.map((c) => (
                <label key={c.color} className="db-swatch" title={c.name}>
                  <input type="radio" name="theme_color" value={c.color} defaultChecked={brandColor(shop) === c.color} />
                  <span style={{ background: c.color }} />
                </label>
              ))}
              {!THEME_COLORS.some((c) => c.color === brandColor(shop)) && (
                <label className="db-swatch" title="Your colour">
                  <input type="radio" name="theme_color" value={brandColor(shop)} defaultChecked />
                  <span style={{ background: brandColor(shop) }} />
                </label>
              )}
            </div>
          </div>
          <div className="field">
            <label>{t("Dashboard mode")}</label>
            <div className="db-modes">
              {THEME_MODES.map((m) => (
                <label key={m.id} className="db-mode">
                  <input type="radio" name="theme_mode" value={m.id} defaultChecked={themeMode(shop) === m.id} />
                  <span>{t(m.label)}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>{t("Shop")}</h2>
          <div className="field">
            <label>{t("What kind of shop is it? (changes the catalogue fields and how the bot sells)")}</label>
            <select name="business_type" defaultValue={shop.business_type ?? ""} required>
              <option value="" disabled>{t("Choose one")}</option>
              {BUSINESS_TYPE_LIST.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
            </select>
          </div>
          <div className="grid">
            <div className="field"><label>{t("Shop name")}</label><input name="name" defaultValue={shop.name} /></div>
            <div className="field"><label>{t("City")}</label><input name="city" defaultValue={shop.city} /></div>
            <div className="field"><label>{t("Languages customers use")}</label><input name="languages" defaultValue={shop.languages} /></div>
            <div className="field"><label>{t("Opening hours")}</label><input name="hours" defaultValue={shop.hours} placeholder="10 AM to 9 PM, closed Monday" /></div>
          </div>
          <div className="field"><label>{t("About the shop (the bot uses this)")}</label><textarea name="description" defaultValue={shop.description} placeholder="Home bakery in Kothrud. 100% eggless. Orders need 24 hours notice." /></div>
          <div className="field"><label>{t("Extra instructions for the bot")}</label><textarea name="extra_instructions" defaultValue={shop.extra_instructions} placeholder="Custom cake designs: hand over to me. Minimum order ₹300." /></div>
        </div>

        <div className="card" id="welcome">
          <h2 style={{ marginTop: 0 }}>{t("👋 Welcome message")}</h2>
          <p className="muted" style={{ marginTop: 0 }}>
            {t("Sent when a customer says Hi, Hello or Namaste, with the menu buttons below it.")}
          </p>
          <WelcomeEditor initial={shop.welcome_message ?? ""} examplesByType={Object.fromEntries(["clothing", "bakery", "grocery", "restaurant", "laundry", "other", ""].map((t) => [t, welcomeExamples({ ...shop, business_type: t })]))} />
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>{t("Customer menu")}</h2>
          <p className="muted">
            When a customer starts a chat (or types <b>menu</b>), the bot shows buttons: See items in stock, Offers, Call the
            shop and Instagram page. A button only appears once you fill in its box below. &quot;See items in stock&quot; links to{" "}
            <a href={`/shop/${shop.id}`} target="_blank" rel="noreferrer">your shop page</a>, where customers see photos, filter and add to cart.
          </p>
          <div className="grid">
            <div className="field"><label>{t("Shop phone number (for the Call button)")}</label><input name="shop_phone" defaultValue={shop.shop_phone ?? ""} placeholder="9876543210" /></div>
            <div className="field">
              <label>Bot&apos;s WhatsApp number (where &quot;Order on WhatsApp&quot; on your shop page goes)</label>
              <input name="wa_display_number" defaultValue={shop.wa_display_number ?? ""} placeholder="Filled in automatically" readOnly={!!shop.wa_phone_number_id} />
              <div className="muted">
                {shop.wa_phone_number_id
                  ? "Filled in automatically from Meta when you save, so shop page orders reach your bot."
                  : "Connect WhatsApp below and this fills in by itself."}
              </div>
            </div>
            <div className="field"><label>{t("Instagram page")}</label><input name="instagram" defaultValue={shop.instagram ?? ""} placeholder="@yourshop or instagram.com/yourshop" /></div>
          </div>
          <div className="field">
            <label>{t("Current offers (leave empty to hide the Offers button)")}</label>
            <textarea name="offers" defaultValue={shop.offers ?? ""} placeholder={"Diwali sale: 10% off on all suits till 5 Nov\nFree delivery above ₹1,500"} />
          </div>
          <p className="muted">{t("Offers are shown to customers as written. To give a real discount, create a discount code in Discount codes and mention the code here.")}</p>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>{t("Delivery and payment")}</h2>
          <div className="grid">
            <div className="field"><label>{t("Delivery fee (₹)")}</label><input name="delivery_fee" type="number" min="0" step="1" defaultValue={shop.delivery_fee} /></div>
            <div className="field">
              <label>{t("Your UPI ID")}</label>
              <input name="upi_id" defaultValue={shop.upi_id} placeholder="yourname@okicici" pattern="[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,63}" title="Like yourname@okicici or 9876543210@ybl" />
              <div className="muted">{t("Find it in GPay, PhonePe or Paytm under your profile. It always has an @, like 9876543210@ybl.")}</div>
            </div>
            <div className="field">
              <label>{t("Your UPI QR code (optional)")}</label>
              <input name="upi_qr" type="file" accept="image/*" />
            </div>
          </div>
          <p className="muted">
            After a customer confirms an order, the bot sends a QR code to pay. With a UPI ID, it makes a QR with the exact
            amount filled in. If you upload your shop&apos;s own QR (from GPay/PhonePe/Paytm for Business), that one is sent instead.
            The order is confirmed only after payment: automatically with Razorpay, or when you mark it Paid on the Orders page.
          </p>
          {shop.upi_qr_url && (
            <div className="row" style={{ marginBottom: 12 }}>
              <img src={shop.upi_qr_url} alt="Your UPI QR" width={96} height={96} style={{ objectFit: "contain", border: "1px solid var(--line)", borderRadius: 6 }} />
              <label className="row" style={{ margin: 0 }}><input type="checkbox" name="remove_upi_qr" style={{ width: "auto" }} /> Remove and use the generated QR</label>
            </div>
          )}
          <div className="field"><label>{t("Delivery areas")}</label><input name="delivery_areas" defaultValue={shop.delivery_areas} placeholder="Kothrud, Karve Nagar, Warje. Pickup also available." /></div>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>{t("🧾 Bills")}</h2>
          <p className="muted" style={{ marginTop: 0 }}>{t("Every paid order gets a bill with your shop name, the items, discount and total. Customers can open it from their order link.")}</p>
          <div className="grid">
            <div className="field">
              <label>{t("Shop address on the bill")}</label>
              <input name="bill_address" defaultValue={shop.bill_address ?? ""} placeholder="Shop 3, Sarafa Street, Bairagarh, Bhopal 462030" />
            </div>
            <div className="field">
              <label>{t("GST number (optional)")}</label>
              <input name="gstin" defaultValue={shop.gstin ?? ""} placeholder="23ABCDE1234F1Z5" maxLength={15} style={{ textTransform: "uppercase" }} />
              <div className="muted">{t("Only if your shop is registered for GST. It is printed on the bill.")}</div>
            </div>
          </div>
          <label className="row db-check" style={{ margin: 0 }}>
            <input type="checkbox" name="auto_bill" defaultChecked={shop.auto_bill !== false} style={{ width: "auto" }} /> {t("Send the PDF bill on WhatsApp when an order is paid")}
          </label>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>{t("💬 WhatsApp connection")}</h2>
          <p className="muted" style={{ marginTop: 0 }}>
            {shop.wa_phone_number_id
              ? <>The bot is answering on <b>{shop.wa_display_number ? `+${shop.wa_display_number}` : "your number"}</b>.</>
              : <>Use your shop&apos;s current WhatsApp number. You keep the WhatsApp Business app on your phone and still see every chat. The bot replies to customers day and night.</>}
          </p>
          <ConnectWhatsApp appId={signup.appId} configId={signup.configId} version={graphVersion} connectedNumber={shop.wa_phone_number_id ? shop.wa_display_number || "yes" : ""} />
          <ul className="muted" style={{ paddingLeft: 18 }}>
            <li>Your number must be on the <b>WhatsApp Business</b> app (free on Play Store), updated to the latest version.</li>
            <li>When you reply to a customer from your phone, the bot steps back. If you go quiet for 2 minutes, it takes over again.</li>
          </ul>
          <div className="field"><label>Number for order alerts (optional, a different number from the shop&apos;s)</label><input name="owner_whatsapp" defaultValue={shop.owner_whatsapp} placeholder="919876543210" /></div>
          <details style={{ marginBottom: 12 }}>
            <summary className="muted">Advanced: enter Meta details by hand</summary>
            <p className="muted">
              From developers.facebook.com, your app, WhatsApp, API Setup. Webhook URL to paste in Meta: <code>{appUrl}/api/whatsapp/webhook</code>
            </p>
            <div className="grid">
              <div className="field"><label>Phone number ID</label><input name="wa_phone_number_id" defaultValue={shop.wa_phone_number_id ?? ""} /></div>
              <div className="field">
                <label>Access token {shop.wa_access_token ? "(saved; paste a new one to replace)" : ""}</label>
                <input name="wa_access_token" type="password" autoComplete="off" />
              </div>
            </div>
          </details>
          <label className="row" style={{ margin: 0 }}>
            <input type="checkbox" name="bot_enabled" defaultChecked={shop.bot_enabled} style={{ width: "auto" }} /> {t("Bot is on (untick to pause it for all chats)")}
          </label>
        </div>
        <div className="db-savebar"><button>{t("Save settings")}</button></div>
      </form>
      <form action={logout} style={{ marginTop: 24 }}>
        <button className="secondary" style={{ width: "100%" }}>{t("Log out")}</button>
      </form>
    </>
  );
}
