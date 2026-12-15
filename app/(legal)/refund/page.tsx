import type { Metadata } from "next";
import { COMPANY } from "@/lib/company";
import { ContactLine, LegalPage } from "../legal";

export const metadata: Metadata = { title: `Refund and Cancellation Policy · ${COMPANY.brand}` };

export default function Refund() {
  const c = COMPANY;
  return (
    <LegalPage title="Refund and Cancellation Policy">
      <p>
        This policy covers the {c.brand} subscription that shop owners pay for ({c.price}). It does not cover purchases that
        customers make from a shop; for those, please contact the shop directly, as each shop sets its own return and refund rules.
      </p>

      <h2>Free trial</h2>
      <p>
        Every new shop gets {c.trialDays} days free. Nothing is charged during the trial, and you can stop at any time without
        paying.
      </p>

      <h2>Cancelling</h2>
      <ul>
        <li>You can cancel your subscription at any time, from your account or by contacting us.</li>
        <li>After you cancel, you will not be charged again. Your shop keeps working until the end of the month you have already paid for.</li>
        <li>Your shop data is kept for 90 days after the plan ends, so you can come back. After that it may be deleted.</li>
      </ul>

      <h2>Refunds</h2>
      <p>Monthly payments are generally not refundable for a month that has started. We will give a full refund if:</p>
      <ul>
        <li>you were charged twice or charged the wrong amount,</li>
        <li>you were charged after cancelling, or</li>
        <li>{c.brand} was unavailable for more than 72 hours in a row in that month because of a problem on our side.</li>
      </ul>
      <p>
        To ask for a refund, contact us within 15 days of the payment at <ContactLine /> with your registered email and the payment
        date. Approved refunds are sent back to the original payment method within 7 working days. Your bank may take a few more
        days to show it.
      </p>

      <h2>Contact</h2>
      <p>
        {c.legalName}, {c.address}. <ContactLine />.
      </p>
    </LegalPage>
  );
}
