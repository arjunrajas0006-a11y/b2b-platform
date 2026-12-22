import PublicLayout from '../components/PublicLayout.jsx';
import { RegisterBand } from '../components/PublicSections.jsx';
import { APP_NAME } from '../config/app.js';

const checks = [
  { title: 'Identity', text: 'Every business gives its PAN and uploads the card.' },
  { title: 'Tax registration', text: 'A GSTIN must be valid, match the PAN and come with its certificate.' },
  { title: 'Duplicates', text: 'Reviewers are warned when two businesses use the same GSTIN.' },
  { title: 'A person decides', text: 'Our team reads each submission and records every decision.' },
];
const stages = [
  { state: 'Open now', items: ['Customer and supplier accounts', 'Business profiles and private documents', 'Business verification', 'Product catalogue and supplier prices', 'Quote requests, quotations and negotiation', 'Purchase orders, shipment tracking, invoices and payments'] },
  { state: 'Being built next', items: ['Online payment', 'Partial deliveries', 'Several warehouses'] },
  { state: 'Planned', items: ['Business finance with a licensed partner', 'Tender search'] },
];

export default function AboutPage() {
  return (
    <PublicLayout title="About">
      <section className="page-hero">
        <div>
          <h1>Know who you are dealing with</h1>
          <p>{APP_NAME} connects businesses that buy materials with businesses that supply them, and checks both sides first.</p>
        </div>
      </section>
      <section className="public-section split-section">
        <h2 className="section-title">What we check</h2>
        <dl className="check-list">{checks.map((check) => <div key={check.title}><dt>{check.title}</dt><dd>{check.text}</dd></div>)}</dl>
      </section>
      <section className="public-section section-white">
        <h2 className="section-title">Where the platform is today</h2>
        <div className="stage-grid">
          {stages.map((stage) => <div key={stage.state}><h3>{stage.state}</h3><ul>{stage.items.map((item) => <li key={item}>{item}</li>)}</ul></div>)}
        </div>
      </section>
      <RegisterBand />
    </PublicLayout>
  );
}
