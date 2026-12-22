import PublicLayout from '../components/PublicLayout.jsx';
import { FaqList, RegisterBand } from '../components/PublicSections.jsx';
import { CONTACT } from '../config/app.js';
import { faqs } from '../config/faqs.js';

export default function ContactPage() {
  const { email, phone, address } = CONTACT;
  return (
    <PublicLayout title="Help & contact">
      <section className="page-hero"><div><h1>Help & contact</h1><p>Answers about registering and getting your business verified.</p></div></section>
      {(email || phone || address) && (
        <section className="public-section section-white">
          <h2 className="section-title">Contact us</h2>
          <dl className="facts">
            {email && <div><dt>Email</dt><dd><a href={`mailto:${email}`}>{email}</a></dd></div>}
            {phone && <div><dt>Phone</dt><dd><a href={`tel:${phone.replace(/\s/g, '')}`}>{phone}</a></dd></div>}
            {address && <div><dt>Address</dt><dd>{address}</dd></div>}
          </dl>
        </section>
      )}
      <section className="public-section split-section">
        <h2 className="section-title">Common questions</h2>
        <FaqList items={faqs} />
      </section>
      <RegisterBand />
    </PublicLayout>
  );
}
