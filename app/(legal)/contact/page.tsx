import type { Metadata } from "next";
import { COMPANY } from "@/lib/company";
import { LegalPage } from "../legal";

export const metadata: Metadata = { title: `Contact us · ${COMPANY.brand}` };

export default function Contact() {
  const c = COMPANY;
  return (
    <LegalPage title="Contact us">
      <p>We&apos;re happy to help shop owners get started, fix a problem or answer a question.</p>
      <div className="lg-cards">
        {c.phone && (
          <a className="lg-card" href={`https://wa.me/${c.phone}`}>
            <span className="lg-ico">💬</span>
            <b>WhatsApp</b>
            <span>+{c.phone}</span>
          </a>
        )}
        {c.email && (
          <a className="lg-card" href={`mailto:${c.email}`}>
            <span className="lg-ico">✉️</span>
            <b>Email</b>
            <span>{c.email}</span>
          </a>
        )}
        <div className="lg-card">
          <span className="lg-ico">📍</span>
          <b>{c.legalName}</b>
          <span>{c.address}</span>
        </div>
        <div className="lg-card">
          <span className="lg-ico">🕙</span>
          <b>Support hours</b>
          <span>Monday to Saturday, 10 AM to 7 PM IST. We reply within one working day.</span>
        </div>
      </div>
      {!c.phone && !c.email && <p className="lg-note">Contact details are being added.</p>}

      <h2>Grievance officer</h2>
      <p>
        {c.grievanceOfficer ? <>{c.grievanceOfficer}<br /></> : null}
        {c.legalName}, {c.address}
        {c.email ? <><br />{c.email}</> : null}
      </p>
    </LegalPage>
  );
}
