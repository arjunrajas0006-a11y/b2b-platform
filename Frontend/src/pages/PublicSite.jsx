import { useState } from 'react';
import { ArrowRight, BadgeCheck, EyeOff, Scale, Truck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import MaterialPhoto from '../components/MaterialPhoto.jsx';
import PublicLayout from '../components/PublicLayout.jsx';
import { FaqList, MaterialGrid, RegisterBand } from '../components/PublicSections.jsx';
import SearchForm from '../components/SearchForm.jsx';
import { APP_NAME } from '../config/app.js';
import { faqs } from '../config/faqs.js';
import { sides } from '../config/join.js';
import { categories } from '../config/materials.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatMoney } from '../utils/format.js';
import SplitTitle from '../components/effects/SplitTitle.jsx';
import Reveal from '../components/effects/Reveal.jsx';

const popular = ['TMT bars', 'Bulk bitumen', 'Methanol', 'PVC'];

const benefits = [
  { icon: BadgeCheck, title: 'Checked businesses', text: 'We review PAN, GST and company documents before a business can trade.' },
  { icon: Scale, title: 'Offers side by side', text: 'See price, GST, freight, delivery time and payment terms in one table.' },
  { icon: EyeOff, title: 'Private until you order', text: 'Suppliers see what you need, not who you are, until you accept an offer.' },
  { icon: Truck, title: 'Every step on record', text: 'Dispatch, tracking, delivery, invoice and payment stay with the order.' },
];

// A made-up comparison that shows what a customer sees. 10 MT, GST 18%.
const example = [
  { supplier: 'Supplier A', price: 50000, days: 7, terms: 'On delivery', lowest: true },
  { supplier: 'Supplier B', price: 51200, days: 4, terms: 'On delivery' },
  { supplier: 'Supplier C', price: 52300, days: 3, terms: 'Advance' },
];

export default function PublicSite() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [category, setCategory] = useState(categories[0]);
  return (
    <PublicLayout>
      <section className="public-hero home-hero">
        <div>
          <SplitTitle>Industrial materials, from businesses that have been checked.</SplitTitle>
          <p>Every buyer and supplier on {APP_NAME} is reviewed against its PAN, GST and company documents before it can trade.</p>
          <SearchForm label="Search materials" onSearch={(term) => navigate(term ? `/materials?q=${encodeURIComponent(term)}` : '/materials')} />
          <p className="popular">Popular: {popular.map((term) => <Link key={term} to={`/materials?q=${encodeURIComponent(term)}`}>{term}</Link>)}</p>
        </div>
        <ExampleQuotes />
      </section>

      <section className="public-section categories-section">
        <SplitTitle as="h2" className="section-title">What do you need?</SplitTitle>
        <div className="category-tiles">
          {categories.map((item) => (
            <button key={item.slug} type="button" className="category-tile" aria-pressed={item === category} onClick={() => setCategory(item)}>
              <MaterialPhoto name={item.cover} eager /><strong>{item.name}</strong>
            </button>
          ))}
        </div>
        <div className="category-heading">
          <p>{category.summary}</p>
          <Link className="arrow-link" to={`/materials/${category.slug}`}>View all {category.name.toLowerCase()} <ArrowRight size={16} /></Link>
        </div>
        <MaterialGrid key={category.slug} groups={category.groups} category={category} />
      </section>

      <section className="public-section section-steel">
        <SplitTitle as="h2" className="section-title">Why trade here</SplitTitle>
        <ul className="benefits">
          {benefits.map(({ icon: Icon, title, text }, index) => <Reveal as="li" key={title} delay={index * 0.1}><span className="benefit-icon"><Icon size={26} strokeWidth={1.75} aria-hidden="true" /></span><h3>{title}</h3><p>{text}</p></Reveal>)}
        </ul>
      </section>

      <section className="public-section section-white">
        <SplitTitle as="h2" className="section-title">How to join</SplitTitle>
        <div className="public-sides">
          {sides.map((side, index) => (
            <Reveal as="article" key={side.role} from={index ? 'right' : 'left'} className="panel join-card">
              <MaterialPhoto name={side.photo} />
              <div>
                <h3>{side.title}</h3>
                <ol>{side.steps.map((step, index) => <li key={step}><span className="step-mark">{index + 1}</span>{step}</li>)}</ol>
                {!user && <Link className="primary-button" to={`/register?role=${side.role}`}>{side.action}</Link>}
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="public-section split-section">
        <div>
          <SplitTitle as="h2" className="section-title">Common questions</SplitTitle>
          <Link className="arrow-link" to="/contact">All help topics <ArrowRight size={16} /></Link>
        </div>
        <FaqList items={faqs.slice(0, 4)} />
      </section>
      <RegisterBand />
    </PublicLayout>
  );
}

function ExampleQuotes() {
  return (
    <figure className="example-quotes">
      <figcaption><strong>TMT bars Fe 550D, 10 MT</strong><span>Example</span></figcaption>
      <ul>
        {example.map(({ supplier, price, days, terms, lowest }) => (
          <li key={supplier} className={lowest ? 'lowest' : ''}>
            <div><strong>{supplier}</strong><small>{days} days, {terms.toLowerCase()}</small></div>
            <div><strong>{formatMoney(price * 10 * 1.18)}</strong><small>{lowest ? 'Lowest total' : 'with GST'}</small></div>
          </li>
        ))}
      </ul>
      <p>You choose the offer. Accepting it creates the purchase order.</p>
    </figure>
  );
}
