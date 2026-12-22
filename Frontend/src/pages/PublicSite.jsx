import { ArrowRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import MaterialPhoto from '../components/MaterialPhoto.jsx';
import PublicLayout from '../components/PublicLayout.jsx';
import { FaqList, MaterialGrid, RegisterBand } from '../components/PublicSections.jsx';
import SearchForm from '../components/SearchForm.jsx';
import { APP_NAME } from '../config/app.js';
import { faqs } from '../config/faqs.js';
import { categories } from '../config/materials.js';
import { useAuth } from '../context/AuthContext.jsx';

const popular = ['TMT bars', 'Bulk bitumen', 'Methanol', 'PVC'];

const sides = [
  {
    role: 'customer', title: 'Buying materials', action: 'Register as a customer',
    steps: ['Create an account and verify your email', 'Add your business and get it verified', 'Request quotations and compare the offers', 'Accept one, then track delivery and payment'],
  },
  {
    role: 'supplier', title: 'Supplying materials', action: 'Register as a supplier',
    steps: ['Create an account and verify your email', 'Add your company and get it verified', 'List your products, prices and stock', 'Answer enquiries and fulfil orders'],
  },
];

export default function PublicSite() {
  const { user } = useAuth();
  const navigate = useNavigate();
  return (
    <PublicLayout>
      <section className="public-hero home-hero">
        <div>
          <h1>Industrial materials, from businesses that have been checked.</h1>
          <p>Every buyer and supplier on {APP_NAME} is reviewed against its PAN, GST and company documents before it can trade.</p>
          <SearchForm label="Search materials" onSearch={(term) => navigate(term ? `/materials?q=${encodeURIComponent(term)}` : '/materials')} />
          <p className="popular">Popular: {popular.map((term) => <Link key={term} to={`/materials?q=${encodeURIComponent(term)}`}>{term}</Link>)}</p>
        </div>
        <div className="hero-tiles">
          {categories.map((category) => (
            <Link key={category.slug} to={`/materials/${category.slug}`} className="hero-tile">
              <span className="card-photo"><MaterialPhoto name={category.cover} eager /></span><strong>{category.name} <ArrowRight size={16} /></strong>
            </Link>
          ))}
        </div>
      </section>

      <section className="public-section">
        <h2 className="section-title">Categories we serve</h2>
        {categories.map((category) => (
          <div key={category.slug} className="category-row">
            <div className="category-intro">
              <h3>{category.name}</h3>
              <p>{category.summary}</p>
              <Link className="arrow-link" to={`/materials/${category.slug}`}>View {category.name.toLowerCase()} <ArrowRight size={16} /></Link>
            </div>
            <MaterialGrid groups={category.groups} category={category} />
          </div>
        ))}
      </section>

      <section className="public-section section-white">
        <h2 className="section-title">How to join</h2>
        <div className="public-sides">
          {sides.map((side) => (
            <article key={side.role} className="panel panel-body">
              <h3>{side.title}</h3>
              <ol>{side.steps.map((step) => <li key={step}>{step}</li>)}</ol>
              {!user && <Link className="secondary-button" to={`/register?role=${side.role}`}>{side.action}</Link>}
            </article>
          ))}
        </div>
      </section>

      <section className="public-section split-section">
        <div>
          <h2 className="section-title">Common questions</h2>
          <Link className="arrow-link" to="/contact">All help topics <ArrowRight size={16} /></Link>
        </div>
        <FaqList items={faqs.slice(0, 4)} />
      </section>
      <RegisterBand />
    </PublicLayout>
  );
}
