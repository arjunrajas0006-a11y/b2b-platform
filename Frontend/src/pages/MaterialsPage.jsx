import { Link, Navigate, NavLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import MaterialPhoto from '../components/MaterialPhoto.jsx';
import PublicLayout from '../components/PublicLayout.jsx';
import { MaterialGrid, RegisterBand } from '../components/PublicSections.jsx';
import SearchForm from '../components/SearchForm.jsx';
import { categories, searchMaterials } from '../config/materials.js';
import SplitTitle from '../components/effects/SplitTitle.jsx';

/** /materials lists everything or the results of ?q=, /materials/:slug shows one category. */
export default function MaterialsPage() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const term = slug ? '' : (params.get('q') || '').trim();
  const category = categories.find((item) => item.slug === slug);
  if (slug && !category) return <Navigate to="/materials" replace />;

  const results = term ? searchMaterials(term) : [];
  const title = category?.name || (term ? `Results for “${term}”` : 'Materials');
  return (
    <PublicLayout title={title}>
      <section className="page-hero">
        <div>
          {(category || term) && <Link to="/materials">All materials</Link>}
          <SplitTitle>{title}</SplitTitle>
          <p>{category?.summary || 'The materials our buyers and suppliers deal in.'}</p>
        </div>
        {category && <MaterialPhoto name={category.cover} eager />}
      </section>
      <section className="public-section">
        <div className="material-tools">
          <nav className="category-tabs" aria-label="Categories">
            {categories.map((item) => <NavLink key={item.slug} to={`/materials/${item.slug}`}>{item.name}</NavLink>)}
          </nav>
          <SearchForm key={term} label="Search materials" initial={term} onSearch={(value) => navigate(value ? `/materials?q=${encodeURIComponent(value)}` : '/materials')} />
        </div>
        {category && <MaterialGrid groups={category.groups} category={category} />}
        {term && (results.length
          ? <MaterialGrid groups={results} />
          : <div className="panel empty-state"><h2>No materials match “{term}”</h2><p>Try a shorter word, or choose a category above.</p></div>)}
        {!category && !term && categories.map((item) => (
          <div key={item.slug} className="category-block">
            <h2><Link to={`/materials/${item.slug}`}>{item.name}</Link></h2>
            <MaterialGrid groups={item.groups} category={item} />
          </div>
        ))}
        <p className="muted material-note">Open a product group to see listed prices and request a quote.</p>
      </section>
      <RegisterBand />
    </PublicLayout>
  );
}
