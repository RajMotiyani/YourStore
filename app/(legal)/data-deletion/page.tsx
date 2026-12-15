import type { Metadata } from "next";
import Link from "next/link";
import { COMPANY } from "@/lib/company";
import { ContactLine, LegalPage } from "../legal";

export const metadata: Metadata = { title: `Delete your data · ${COMPANY.brand}` };

export default function DataDeletion() {
  const c = COMPANY;
  return (
    <LegalPage title="How to delete your data">
      <p>You can ask us to delete your personal data at any time. Here is how.</p>

      <h2>If you are a shop owner</h2>
      <ol>
        <li>Send us a message at <ContactLine /> from your registered email, saying &quot;Please delete my {c.brand} account&quot; and your shop name.</li>
        <li>We confirm the request with you, then delete your account, shop details, products, photos and your customers&apos; chats and orders for your shop.</li>
        <li>Everything is deleted within 30 days. Billing records we must keep for tax law are kept only as long as required.</li>
      </ol>
      <p>
        If you connected WhatsApp, you can also remove {c.brand}&apos;s access from your Meta Business settings (Business settings,
        then Integrations or Connected apps).
      </p>

      <h2>If you are a customer of a shop</h2>
      <ol>
        <li>Reply <b>STOP</b> in the shop&apos;s WhatsApp chat to stop offers right away.</li>
        <li>To delete your chats, orders and address, message us at <ContactLine /> with the WhatsApp number you used and the shop&apos;s name.</li>
        <li>We delete your data within 30 days and confirm when it is done. Order records a shop must keep by law (for example, for tax) may be kept by that shop.</li>
      </ol>

      <h2>If you signed in with Facebook</h2>
      <p>
        When a shop owner connects WhatsApp using &quot;Continue with Facebook&quot;, we only receive what is needed to connect the
        WhatsApp number. To remove it, follow the shop owner steps above, or remove {c.brand} from your Facebook settings under
        Apps and websites.
      </p>

      <p>
        More about how we handle data: <Link href="/privacy">Privacy Policy</Link>.
      </p>
    </LegalPage>
  );
}
