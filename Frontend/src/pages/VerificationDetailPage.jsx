import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, getErrorMessage, unwrap } from '../api/client.js';
import { BusinessFacts, BusinessHistory } from '../components/BusinessSummary.jsx';
import DocumentList from '../components/DocumentList.jsx';
import ErrorNotice from '../components/ErrorNotice.jsx';
import FormField from '../components/FormField.jsx';
import ReportTools from '../components/ReportTools.jsx';
import Spinner from '../components/Spinner.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { hasPermission } from '../config/navigation.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { titleCase } from '../utils/format.js';
import { businessReport } from '../utils/reports.js';
import SplitTitle from '../components/effects/SplitTitle.jsx';

const noteField = { name: 'note', label: 'Note to the business', type: 'textarea', maxLength: 2000, hint: 'Required when rejecting or requesting information. The business can read it.' };

export default function VerificationDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: business, error, loading, reload, setData } = useLoad(`/manage/verifications/${id}`);
  if (error && !business) return <ErrorNotice message={error} onRetry={reload} />;
  if (!business) return <Spinner />;
  return (
    <div className="page-stack">
      <div className="page-title-row">
        <div><StatusPill status={business.status} /><SplitTitle>{business.legal_name}</SplitTitle></div>
        <div className="decision-actions">
          <ReportTools onRefresh={reload} loading={loading} report={() => businessReport(business)} />
          <Link className="secondary-button" to="/manage/verifications">All verifications</Link>
        </div>
      </div>
      {business.same_gstin.length > 0 && (
        <div className="inline-alert warning-alert">
          <strong>This GSTIN is also used by:</strong>{' '}
          {business.same_gstin.map((other, index) => (
            <span key={other.id}>{index > 0 && ', '}<Link to={`/manage/verifications/${other.id}`}>{other.legal_name}</Link> ({other.kind}, {titleCase(other.status).toLowerCase()})</span>
          ))}
        </div>
      )}
      <div className="detail-grid">
        <div className="page-stack">
          <BusinessFacts business={business} />
          <BusinessHistory events={business.events} />
        </div>
        <div className="page-stack">
          {hasPermission(user, 'verifications.review') && <ReviewPanel key={business.status} business={business} onChange={setData} />}
          <section className="panel panel-body"><h2>Documents</h2><DocumentList documents={business.documents} basePath={`/manage/verifications/${id}/documents`} /></section>
          <section className="panel panel-body">
            <h2>Account holders</h2>
            {business.contacts.map((contact) => <p key={contact.email}><strong>{contact.name}</strong><br />{contact.email}<br />{contact.mobile}</p>)}
          </section>
        </div>
      </div>
    </div>
  );
}

function ReviewPanel({ business, onChange }) {
  const toast = useToast();
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async (path, body) => {
    setBusy(true); setError('');
    try {
      const updated = unwrap(await api.post(`/manage/verifications/${business.id}/${path}`, body));
      toast(`${updated.legal_name}: ${titleCase(updated.status).toLowerCase()}`);
      onChange(updated);
    } catch (err) { setError(getErrorMessage(err)); setBusy(false); }
  };
  const decide = (decision) => {
    if (decision !== 'NEEDS_INFORMATION' && !window.confirm(`${decision === 'APPROVED' ? 'Approve' : 'Reject'} ${business.legal_name}? This cannot be undone.`)) return;
    send('decision', { decision, note });
  };

  if (business.status === 'SUBMITTED') {
    return <section className="panel panel-body"><h2>Review</h2><ErrorNotice message={error} /><p>Start the review before you decide, so the business can see it is being checked.</p><button className="primary-button" onClick={() => send('start')} disabled={busy}>Start review</button></section>;
  }
  if (business.status !== 'UNDER_REVIEW') return null;
  return (
    <section className="panel panel-body">
      <h2>Decision</h2>
      <ErrorNotice message={error} />
      <FormField field={noteField} value={note} onChange={setNote} disabled={busy} />
      <div className="decision-actions">
        <button className="approve-button" onClick={() => decide('APPROVED')} disabled={busy}>Approve</button>
        <button className="secondary-button" onClick={() => decide('NEEDS_INFORMATION')} disabled={busy || !note.trim()}>Request information</button>
        <button className="danger-button" onClick={() => decide('REJECTED')} disabled={busy || !note.trim()}>Reject</button>
      </div>
    </section>
  );
}
