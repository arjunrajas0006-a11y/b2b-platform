import { ArrowRight, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import ErrorNotice from '../components/ErrorNotice.jsx';
import Spinner from '../components/Spinner.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { portalSteps } from '../config/portal.js';
import { useLoad } from '../hooks/useLoad.js';

const nextStep = {
  DRAFT: (b) => (b.missing_documents.length ? 'Upload the required documents, then submit for verification.' : 'Ready to submit for verification.'),
  SUBMITTED: () => 'Waiting for our team to start the review.',
  UNDER_REVIEW: () => 'Our team is checking your details and documents.',
  NEEDS_INFORMATION: () => 'We need something from you. Open to read the note and resubmit.',
  APPROVED: () => 'Verified. This business can trade.',
  REJECTED: () => 'This business was not approved. Open to read the reason.',
};

const copy = {
  customer: 'Add each business you buy for. It must be verified before it can request quotations.',
  supplier: 'Add each company you sell for. It must be verified before it can list products.',
};

export default function PortalDashboardPage({ kind }) {
  const { user } = useAuth();
  const { data, loading, error, reload } = useLoad('/businesses');
  const businesses = (data || []).filter((business) => business.kind === kind);
  return (
    <div className="page-stack">
      <div className="page-title-row">
        <div><h1>Welcome, {user.name}</h1><p>{copy[kind]}</p></div>
        <Link className="primary-button" to="/businesses/new"><Plus size={17} /> Add business</Link>
      </div>
      <ErrorNotice message={error} onRetry={reload} />
      {loading && !data && <Spinner />}
      {data && !businesses.length && (
        <section className="panel empty-state"><h2>No business added yet</h2><p>Keep your PAN and GST certificate ready as PDF, JPG or PNG files.</p></section>
      )}
      {businesses.length > 0 && !businesses.some((b) => b.status === 'APPROVED') && <div className="inline-alert warning-alert">You can start trading as soon as one business is verified.</div>}
      {businesses.some((b) => b.status === 'APPROVED') && (
        <section className="portal-steps">
          {portalSteps[kind].map(({ title, text, to, icon: Icon }) => (
            <Link key={to} to={to} className="panel business-card"><Icon size={22} /><h2>{title}</h2><p>{text}</p></Link>
          ))}
        </section>
      )}
      <div className="business-grid">
        {businesses.map((business) => (
          <Link key={business.id} to={`/businesses/${business.id}`} className="panel business-card">
            <StatusPill status={business.status} />
            <h2>{business.legal_name}</h2>
            <p>{business.gstin || business.pan} · {business.city}</p>
            <span className="business-next">{nextStep[business.status](business)}<ArrowRight size={16} /></span>
          </Link>
        ))}
      </div>
    </div>
  );
}
