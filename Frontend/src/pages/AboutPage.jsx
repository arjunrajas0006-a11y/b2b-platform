import PublicLayout from '../components/PublicLayout.jsx';
import { RegisterBand } from '../components/PublicSections.jsx';
import { APP_NAME } from '../config/app.js';
import SplitTitle from '../components/effects/SplitTitle.jsx';
import Reveal from '../components/effects/Reveal.jsx';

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
          <SplitTitle>Know who you are dealing with</SplitTitle>
          <p>{APP_NAME} connects businesses that buy materials with businesses that supply them, and checks both sides first.</p>
        </div>
      </section>
      <section className="public-section split-section">
        <SplitTitle as="h2" className="section-title">What we check</SplitTitle>
        <dl className="check-list">{checks.map((check, index) => <Reveal key={check.title} delay={(index % 2) * 0.1}><dt>{check.title}</dt><dd>{check.text}</dd></Reveal>)}</dl>
      </section>
      <section className="public-section section-white">
        <SplitTitle as="h2" className="section-title">Where the platform is today</SplitTitle>
        <div className="stage-grid">
          {stages.map((stage, index) => <Reveal key={stage.state} delay={index * 0.1}><h3>{stage.state}</h3><ul>{stage.items.map((item) => <li key={item}>{item}</li>)}</ul></Reveal>)}
        </div>
      </section>
      <RegisterBand />
    </PublicLayout>
  );
}
