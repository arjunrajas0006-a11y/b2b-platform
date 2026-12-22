import PublicLayout from '../components/PublicLayout.jsx';
import { FaqList, RegisterBand } from '../components/PublicSections.jsx';
import { CONTACT } from '../config/app.js';
import { faqs } from '../config/faqs.js';
import SplitTitle from '../components/effects/SplitTitle.jsx';

export default function ContactPage() {
  const { email, phone, address } = CONTACT;
  return (
    <PublicLayout title="Help & contact">
      <section className="page-hero"><div><SplitTitle>Help & contact</SplitTitle><p>Answers about registering and getting your business verified.</p></div></section>
      {(email || phone || address) && (
        <section className="public-section section-white">
          <SplitTitle as="h2" className="section-title">Contact us</SplitTitle>
          <dl className="facts">
            {email && <div><dt>Email</dt><dd><a href={`mailto:${email}`}>{email}</a></dd></div>}
            {phone && <div><dt>Phone</dt><dd><a href={`tel:${phone.replace(/\s/g, '')}`}>{phone}</a></dd></div>}
            {address && <div><dt>Address</dt><dd>{address}</dd></div>}
          </dl>
        </section>
      )}
      <section className="public-section split-section">
        <SplitTitle as="h2" className="section-title">Common questions</SplitTitle>
        <FaqList items={faqs} />
      </section>
      <RegisterBand />
    </PublicLayout>
  );
}
