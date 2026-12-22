import { Link, Navigate, useParams } from 'react-router-dom';
import ErrorNotice from '../components/ErrorNotice.jsx';
import MaterialPhoto from '../components/MaterialPhoto.jsx';
import ProductPhoto from '../components/ProductPhoto.jsx';
import PublicLayout from '../components/PublicLayout.jsx';
import { MaterialGrid, RegisterBand } from '../components/PublicSections.jsx';
import { categories, groupSlug } from '../config/materials.js';
import { hasPermission } from '../config/navigation.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { formatMoney } from '../utils/format.js';
import SplitTitle from '../components/effects/SplitTitle.jsx';

/** /materials/:slug/:group, one product group such as long steel. */
export default function MaterialGroupPage() {
  const { slug, group: groupParam } = useParams();
  const category = categories.find((item) => item.slug === slug);
  const group = category?.groups.find((item) => groupSlug(item) === groupParam);
  const { user } = useAuth();
  const products = useLoad(group ? '/catalogue/products' : null, { category: slug, group: group?.name });
  // Visitors are sent to the login first and come back to the form.
  const canBuy = !user || hasPermission(user, 'trade.buy');
  if (!group) return <Navigate to={category ? `/materials/${slug}` : '/materials'} replace />;

  return (
    <PublicLayout title={group.name}>
      <section className="public-section group-detail">
        <div className="group-photo"><MaterialPhoto name={group.name} eager /></div>
        <div className="group-copy">
          <nav className="breadcrumb" aria-label="Breadcrumb"><Link to="/materials">Materials</Link> / <Link to={`/materials/${slug}`}>{category.name}</Link></nav>
          <SplitTitle>{group.name}</SplitTitle>
          <ul className="chip-list">{(products.data || group.items.map((name) => ({ name }))).map((item) => <li key={item.name}>{item.name}</li>)}</ul>
          <p className="muted">Ask for a quotation and verified suppliers reply with their price, delivery time and terms.</p>
          {canBuy && <Link className="primary-button group-cta" to="/rfqs/new">Request a quote</Link>}
        </div>
      </section>
      <section className="public-section price-section">
        <SplitTitle as="h2" className="section-title">Products and prices</SplitTitle>
        <ErrorNotice message={products.error} onRetry={products.reload} />
        {products.data && (
          <div className="panel table-scroll">
            <table className="data-table">
              <thead><tr><th>Product</th><th>Listed from</th><th>Suppliers</th><th><span className="visually-hidden">Request</span></th></tr></thead>
              <tbody>
                {products.data.map((item) => (
                  <tr key={item.id}>
                    <td><div className="product-cell">{item.image_url && <ProductPhoto url={item.image_url} />}<span>{item.name}{item.specification && <small className="details-cell">{item.specification}</small>}</span></div></td>
                    <td>{item.from_price ? `${formatMoney(item.from_price)} per ${item.unit}` : 'Price on request'}</td>
                    <td>{item.supplier_count || '—'}</td>
                    <td className="row-actions">{canBuy && <Link to={`/rfqs/new?product=${item.id}`} aria-label={`Request a quote for ${item.name}`}>Request a quote</Link>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted material-note">Listed prices are before GST and freight and are only a guide. The supplier's quotation is what counts.</p>
      </section>
      <section className="public-section section-white">
        <SplitTitle as="h2" className="section-title">More in {category.name.toLowerCase()}</SplitTitle>
        <MaterialGrid groups={category.groups.filter((item) => item !== group)} category={category} />
      </section>
      <RegisterBand />
    </PublicLayout>
  );
}
