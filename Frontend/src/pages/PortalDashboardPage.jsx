import { ArrowRight, Check, Plus, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import DataTable from '../components/DataTable.jsx';
import ErrorNotice from '../components/ErrorNotice.jsx';
import ReportTools from '../components/ReportTools.jsx';
import Spinner from '../components/Spinner.jsx';
import StatCards from '../components/StatCards.jsx';
import StatusPill from '../components/StatusPill.jsx';
import TradeActions from '../components/TradeActions.jsx';
import { portalCards, setupSteps } from '../config/portal.js';
import { tradeColumns } from '../config/trade.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useAction } from '../hooks/useAction.js';
import { useLoad } from '../hooks/useLoad.js';
import SplitTitle from '../components/effects/SplitTitle.jsx';

const nextStep = {
  DRAFT: (b) => (b.missing_documents.length ? 'Upload the required documents, then submit for verification.' : 'Ready to submit for verification.'),
  SUBMITTED: () => 'Waiting for our team to start the review.',
  UNDER_REVIEW: () => 'Our team is checking your details and documents.',
  NEEDS_INFORMATION: () => 'We need something from you. Open to read the note and resubmit.',
  APPROVED: () => 'Verified. This business can trade.',
  REJECTED: () => 'This business was not approved. Open to read the reason.',
};

export default function PortalDashboardPage({ kind }) {
  const { user } = useAuth();
  const businesses = useLoad('/businesses');
  const figures = useLoad(`/dashboard/${kind}`);
  const rfqs = useLoad('/rfqs', { per_page: 5 });
  const orders = useLoad('/orders', { per_page: 5 });
  const all = [businesses, figures, rfqs, orders];
  const reload = () => Promise.all(all.map((item) => item.reload()));
  const { busy, run } = useAction(reload);
  const mine = (businesses.data || []).filter((business) => business.kind === kind);
  const isBuyer = kind === 'customer';

  return (
    <div className="page-stack">
      <div className="page-title-row">
        <div><SplitTitle>Welcome, {user.name}</SplitTitle><p>{isBuyer ? 'What needs your attention, and your latest requests and orders.' : 'What needs your attention, and your latest enquiries and orders.'}</p></div>
        <div className="decision-actions">
          <ReportTools onRefresh={reload} loading={all.some((item) => item.loading)} />
          <Link className="primary-button" to={isBuyer ? '/rfqs/new' : '/listings'}><Plus size={17} /> {isBuyer ? 'Request a quote' : 'Add products'}</Link>
        </div>
      </div>
      <ErrorNotice message={all.map((item) => item.error).find(Boolean)} onRetry={reload} />
      {businesses.data && figures.data
        ? <SetupGuide steps={setupSteps(kind, mine, figures.data)} />
        : all.some((item) => item.loading) && <Spinner />}
      <StatCards cards={portalCards[kind]} data={figures.data} />
      <Latest title={isBuyer ? 'Latest quote requests' : 'Latest enquiries'} type="rfqs" side={kind} list={rfqs} onChange={reload} />
      <Latest title="Latest orders" type="orders" side={kind} list={orders} onChange={reload} />

      <div className="page-title-row">
        <h2>{isBuyer ? 'My businesses' : 'My companies'}</h2>
        <Link className="secondary-button" to="/businesses/new"><Plus size={17} /> {isBuyer ? 'Add business' : 'Add company'}</Link>
      </div>
      {businesses.data && !mine.length && <p className="muted">None yet. Keep your PAN and GST certificate ready as PDF, JPG or PNG files.</p>}
      <div className="business-grid">
        {mine.map((business) => (
          <article key={business.id} className="panel business-card">
            <StatusPill status={business.status} />
            <h2>{business.legal_name}</h2>
            <p>{business.gstin || business.pan}, {business.city}</p>
            <p>{nextStep[business.status](business)}</p>
            <div className="card-actions">
              <Link className="arrow-link" to={`/businesses/${business.id}`}>Open <ArrowRight size={16} /></Link>
              {business.is_editable && <Link className="arrow-link" to={`/businesses/${business.id}/edit`}>Edit</Link>}
              {business.status === 'DRAFT' && (
                <button className="icon-button danger" disabled={busy} aria-label={`Delete ${business.legal_name}`} title="Delete"
                  onClick={() => run(`Delete ${business.legal_name} and its documents?`, () => api.delete(`/businesses/${business.id}`))}><Trash2 size={16} /></button>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

/** Shown until everything needed for the first trade is done. */
function SetupGuide({ steps }) {
  if (steps.every((step) => step.done)) return null;
  const current = steps.findIndex((step) => !step.done);
  return (
    <section className="panel panel-body">
      <h2>Get started: {steps.filter((step) => step.done).length} of {steps.length} done</h2>
      <ol className="setup-steps">
        {steps.map(({ title, text, done, to, action }, index) => (
          <li key={title} className={done ? 'done' : index === current ? 'current' : ''}>
            <span className="step-mark">{done ? <Check size={15} aria-label="Done" /> : index + 1}</span>
            <div><strong>{title}</strong><p className="muted">{text}</p>{!done && to && <Link className={index === current ? 'primary-button small' : 'secondary-button small'} to={to}>{action}</Link>}</div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Latest({ title, type, side, list, onChange }) {
  if (!list.data?.length) return null;
  return (
    <section className="panel">
      <div className="panel-heading"><h2>{title}</h2><Link className="arrow-link" to={`/${type}`}>See all <ArrowRight size={16} /></Link></div>
      <DataTable rows={list.data} columns={tradeColumns(type, side)} actions={(row) => <TradeActions type={type} side={side} row={row} onChange={onChange} />} />
    </section>
  );
}
