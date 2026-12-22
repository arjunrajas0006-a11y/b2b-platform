import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { groupPath } from '../config/materials.js';
import { useAuth } from '../context/AuthContext.jsx';
import MaterialPhoto from './MaterialPhoto.jsx';
import Reveal from './effects/Reveal.jsx';

/** Product groups as cards. Search results carry their own category; otherwise pass the one they belong to. */
export function MaterialGrid({ groups, category: shared }) {
  return (
    <ul className="material-grid">
      {groups.map((group, index) => {
        const category = shared || group.category;
        return (
          <Reveal as="li" key={`${category.slug}-${group.name}`} delay={(index % 3) * 0.1}>
            <div className="card-photo">
              <MaterialPhoto name={group.name} />
              <span className="card-cue" aria-hidden="true">View products <ArrowRight size={16} /></span>
            </div>
            <div className="card-copy">
              <h3><Link className="card-link" to={groupPath(category, group)}>{group.name}</Link></h3>
              <p>{group.items.join(', ')}</p>
              {!shared && <Link className="card-category" to={`/materials/${category.slug}`}>{category.name}</Link>}
            </div>
          </Reveal>
        );
      })}
    </ul>
  );
}

export function FaqList({ items }) {
  return (
    <div className="faq-list">
      {items.map((item) => (
        <details key={item.question}><summary>{item.question}</summary><p>{item.answer}</p></details>
      ))}
    </div>
  );
}

/** Closing call to action. Hidden for people who already have an account. */
export function RegisterBand() {
  const { user } = useAuth();
  if (user) return null;
  return (
    <section className="public-section register-band">
      <div><h2>Get your business verified</h2><p>Create an account, add your business and upload its documents.</p></div>
      <div className="band-actions">
        <Link className="primary-button" to="/register?role=customer">Register to buy</Link>
        <Link className="secondary-button" to="/register?role=supplier">Register to supply</Link>
      </div>
    </section>
  );
}
