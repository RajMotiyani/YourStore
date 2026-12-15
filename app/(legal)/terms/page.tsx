import type { Metadata } from "next";
import Link from "next/link";
import { COMPANY } from "@/lib/company";
import { ContactLine, LegalPage } from "../legal";

export const metadata: Metadata = { title: `Terms of Service · ${COMPANY.brand}` };

export default function Terms() {
  const c = COMPANY;
  return (
    <LegalPage title="Terms of Service">
      <p>
        These terms are an agreement between you and {c.legalName} ({c.address}), which runs {c.brand}. By creating an account
        or using {c.brand}, you agree to them. If you do not agree, please do not use the service.
      </p>

      <h2>1. What {c.brand} does</h2>
      <p>
        {c.brand} gives a shop an online catalogue and a WhatsApp assistant that answers customers, shows products, takes orders
        and shares the shop&apos;s payment details, plus a dashboard to manage orders, stock and chats.
      </p>

      <h2>2. Your account</h2>
      <ul>
        <li>You must be at least 18 and able to enter a contract under Indian law.</li>
        <li>Give correct details and keep your password safe. You are responsible for what happens in your account.</li>
        <li>One account is for one shop, unless we agree otherwise.</li>
      </ul>

      <h2>3. Plans and payment</h2>
      <ul>
        <li>New shops get a free trial of {c.trialDays} days. No payment is taken during the trial.</li>
        <li>After the trial, {c.brand} costs {c.price}, billed in advance each month. Any taxes that apply (such as GST) will be shown before you pay.</li>
        <li>If a payment fails, we may pause the assistant until the plan is paid. Your shop data stays safe.</li>
        <li>We may change the price with at least 30 days&apos; notice. The new price applies from your next billing month.</li>
        <li>Cancellations and refunds are covered by our <Link href="/refund">Refund and Cancellation Policy</Link>.</li>
      </ul>

      <h2>4. Your shop and your customers</h2>
      <ul>
        <li>You are the seller. Sales, prices, delivery, returns, product quality and customer service are between you and your customers. {c.brand} is a tool and is not a party to those sales.</li>
        <li>Customer payments go directly to your UPI account. {c.brand} does not hold or collect money for your sales.</li>
        <li>You must only list products you are allowed to sell, and keep prices and stock accurate.</li>
        <li>You must follow the law, including consumer protection, tax and data protection laws, and the <a href="https://business.whatsapp.com/policy" target="_blank" rel="noreferrer">WhatsApp Business and Commerce Policies</a>.</li>
        <li>Only message customers who have contacted you or agreed to hear from you. Do not send spam.</li>
      </ul>

      <h2>5. Things you must not do</h2>
      <ul>
        <li>Sell illegal, restricted or counterfeit goods, or anything WhatsApp&apos;s Commerce Policy prohibits.</li>
        <li>Upload content you do not have the right to use, or content that is false, offensive or harmful.</li>
        <li>Try to break, overload, copy or reverse-engineer the service, or access other shops&apos; data.</li>
        <li>Resell {c.brand} without our written permission.</li>
      </ul>

      <h2>6. The AI assistant</h2>
      <p>
        Replies to customers are written automatically by AI using your catalogue and settings. AI can make mistakes, such as a
        wrong answer or a misunderstood request. Please check orders in your dashboard before you deliver, and step in on any chat
        when needed. You are responsible for the final terms of every sale.
      </p>

      <h2>7. WhatsApp and other services</h2>
      <p>
        {c.brand} uses the WhatsApp Business Platform from Meta and other providers. Their rules and availability are outside our
        control. If WhatsApp limits or blocks a number, or changes its rules or prices, parts of {c.brand} may stop working until
        the issue is fixed.
      </p>

      <h2>8. Your content</h2>
      <p>
        Your shop details, products and photos stay yours. You allow us to store, show and process them only to run {c.brand} for
        you, including showing them to your customers. Our handling of personal data is described in our{" "}
        <Link href="/privacy">Privacy Policy</Link>.
      </p>

      <h2>9. Availability</h2>
      <p>
        We work to keep {c.brand} running day and night, but we cannot promise it will never be down, slow or have errors,
        especially during maintenance or problems at our providers.
      </p>

      <h2>10. Ending the service</h2>
      <ul>
        <li>You can cancel any time from your account or by contacting us.</li>
        <li>We may suspend or close an account that breaks these terms or the law, or puts other users at risk. Where reasonable, we will warn you first.</li>
        <li>After an account is closed, you can ask us for a copy of your product list within 30 days.</li>
      </ul>

      <h2>11. Limits of our responsibility</h2>
      <p>
        To the extent the law allows, {c.brand} is provided &quot;as is&quot;. We are not responsible for lost sales, lost profits or
        indirect losses, or for disputes between you and your customers. Our total responsibility for any claim is limited to the
        amount you paid us in the 3 months before the claim.
      </p>

      <h2>12. Changes to these terms</h2>
      <p>
        We may update these terms. The date at the top shows the latest version. For important changes we will tell you in the
        dashboard or by email at least 15 days before they apply.
      </p>

      <h2>13. Law and disputes</h2>
      <p>
        These terms are governed by the laws of India. We will first try to solve any dispute by talking. If that fails, the courts
        of {c.jurisdiction} will have jurisdiction.
      </p>

      <h2>14. Contact</h2>
      <p>Questions about these terms: <ContactLine />.</p>
    </LegalPage>
  );
}
