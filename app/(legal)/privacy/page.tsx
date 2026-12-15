import type { Metadata } from "next";
import Link from "next/link";
import { COMPANY } from "@/lib/company";
import { ContactLine, LegalPage } from "../legal";

export const metadata: Metadata = { title: `Privacy Policy · ${COMPANY.brand}` };

export default function Privacy() {
  const c = COMPANY;
  return (
    <LegalPage title="Privacy Policy">
      <p>
        {c.brand} is run by {c.legalName} ({c.address}). {c.brand} helps small shops sell on WhatsApp: shop owners list their
        products, and an assistant answers their customers, takes orders and shares payment details. This policy explains what
        information we handle, why, and the choices you have. It follows India&apos;s Digital Personal Data Protection Act, 2023
        and the Information Technology Act, 2000.
      </p>

      <h2>Who this covers</h2>
      <ul>
        <li><b>Shop owners</b> who create a {c.brand} account.</li>
        <li><b>Customers</b> who message a shop that uses {c.brand}, open a shop page or place an order.</li>
      </ul>
      <p>
        For customers&apos; orders, the <b>shop</b> decides what to sell and how to deliver; {c.brand} handles the information on
        the shop&apos;s behalf so the order can be taken and delivered.
      </p>

      <h2>What we collect</h2>
      <h3>From shop owners</h3>
      <ul>
        <li>Email address and password (the password is stored only in scrambled, hashed form by our login provider).</li>
        <li>Shop details: name, type, city, opening hours, delivery areas, delivery fee, welcome message and UPI ID or UPI QR code.</li>
        <li>Products: names, prices, photos, colours, sizes and stock.</li>
        <li>WhatsApp Business connection details from Meta (phone number ID, display number and an access token), if you connect WhatsApp.</li>
        <li>An optional phone number for order alerts.</li>
      </ul>
      <h3>From customers</h3>
      <ul>
        <li>WhatsApp number and the name on the WhatsApp profile.</li>
        <li>Messages sent to the shop, and the replies sent back.</li>
        <li>Cart and order details: items, amounts, delivery or pickup choice, delivery address and pickup time.</li>
        <li>Payment screenshots, if the customer sends one to the shop.</li>
      </ul>
      <p>
        We do <b>not</b> collect card or bank details. Customers pay the shop directly with their own UPI app; we only show the
        shop&apos;s UPI ID or QR code.
      </p>
      <h3>Automatically</h3>
      <ul>
        <li>A login cookie so shop owners stay signed in, and a small amount of browser storage for things like the shopping cart and the guided tour. We do not use advertising or tracking cookies.</li>
        <li>Basic server logs (time, page, errors) to keep the service running and fix problems.</li>
      </ul>

      <h2>Why we use it</h2>
      <ul>
        <li>To run the shop&apos;s catalogue, answer customer messages, take orders and send order updates.</li>
        <li>To show shop owners their orders, chats and sales in the dashboard.</li>
        <li>To send order alerts to the shop owner.</li>
        <li>To manage subscriptions and billing for shop owners.</li>
        <li>To keep the service safe, prevent misuse and fix errors.</li>
        <li>To meet legal requirements.</li>
      </ul>
      <p>We do not sell personal data, and we do not use customers&apos; data to advertise to them.</p>

      <h2>Automated replies (AI)</h2>
      <p>
        Replies to customers are written by an AI assistant using the shop&apos;s catalogue and the conversation. To do this, the
        relevant messages and catalogue details are sent to an AI service provider (see below) only to produce the reply. AI can
        make mistakes; the shop owner can see every chat and step in at any time.
      </p>

      <h2>Service providers we share data with</h2>
      <p>We use trusted providers to run {c.brand}. They process data only to provide their service to us:</p>
      <ul>
        <li><b>Meta (WhatsApp Business Platform)</b>: to send and receive WhatsApp messages.</li>
        <li><b>Supabase</b>: database, login and photo storage.</li>
        <li><b>Vercel</b>: website hosting.</li>
        <li><b>Google (Gemini) and Groq</b>: AI services that write replies and suggest product names.</li>
        <li><b>Razorpay</b>: subscription payments from shop owners, once billing starts.</li>
      </ul>
      <p>
        Some of these providers may store data on servers outside India. We may also share information if the law requires it,
        or to protect the rights and safety of our users or the public.
      </p>

      <h2>How long we keep it</h2>
      <ul>
        <li>Shop owner accounts, shop details and products: while the account is open, and up to 90 days after it is deleted (for backups and disputes).</li>
        <li>Customer chats and orders: while the shop uses {c.brand}, so the shop can see its order history; deleted when the shop&apos;s account is deleted or when a customer asks us to (see <Link href="/data-deletion">Data deletion</Link>).</li>
        <li>Billing records: as long as Indian tax law requires.</li>
      </ul>

      <h2>Keeping it safe</h2>
      <p>
        Data is sent over encrypted connections (HTTPS). Each shop can only see its own data. Access tokens and keys are stored
        securely and are never shown in full in the dashboard. No system is perfectly secure, but we work to protect your
        information and will tell affected users and authorities about a serious breach as the law requires.
      </p>

      <h2>Your rights</h2>
      <p>You can ask us to:</p>
      <ul>
        <li>tell you what personal data we hold about you,</li>
        <li>correct or update it,</li>
        <li>delete it (see <Link href="/data-deletion">Data deletion</Link>),</li>
        <li>stop sending you offers: customers can reply <b>STOP</b> to a shop at any time.</li>
      </ul>
      <p>
        Shop owners can edit their shop and products in the dashboard at any time. To use any right, contact us at <ContactLine />.
        We reply within 30 days.
      </p>

      <h2>Children</h2>
      <p>{c.brand} is meant for people aged 18 and over. Shop owner accounts must be created by adults.</p>

      <h2>Grievance officer</h2>
      <p>
        {c.grievanceOfficer ? <>{c.grievanceOfficer}, </> : null}
        {c.legalName}, {c.address}. Contact: <ContactLine />. We acknowledge complaints within 24 hours and aim to resolve them
        within 15 days.
      </p>

      <h2>Changes</h2>
      <p>
        We may update this policy as {c.brand} grows. The date at the top shows the latest version. For important changes we will
        tell shop owners in the dashboard or by email.
      </p>
    </LegalPage>
  );
}
