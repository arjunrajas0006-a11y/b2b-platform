import { useRef, useState } from 'react';
import { Edit3, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, getErrorMessage, unwrap } from '../api/client.js';
import { BusinessFacts, BusinessHistory } from '../components/BusinessSummary.jsx';
import DocumentList from '../components/DocumentList.jsx';
import ErrorNotice from '../components/ErrorNotice.jsx';
import ReportTools from '../components/ReportTools.jsx';
import Spinner from '../components/Spinner.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { documentTypes } from '../config/resources.js';
import { MAX_UPLOAD_MB } from '../config/app.js';
import { useToast } from '../context/ToastContext.jsx';
import { useAction } from '../hooks/useAction.js';
import { useLoad } from '../hooks/useLoad.js';
import { businessReport } from '../utils/reports.js';
import SplitTitle from '../components/effects/SplitTitle.jsx';

const labelOf = (type) => documentTypes.find((item) => item.value === type).label;

export default function BusinessDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: business, error, loading, reload, setData } = useLoad(`/businesses/${id}`);
  const toast = useToast();
  const [submitting, setSubmitting] = useState(false);
  const { busy: deleting, run } = useAction(() => navigate('/dashboard'));

  if (error && !business) return <ErrorNotice message={error} onRetry={reload} />;
  if (!business) return <Spinner />;

  const lastNote = business.events.at(-1)?.note;
  const submit = async () => {
    setSubmitting(true);
    try {
      setData(unwrap(await api.post(`/businesses/${id}/submit`)));
      toast('Submitted for verification');
    } catch (err) { toast(getErrorMessage(err), 'error'); }
    finally { setSubmitting(false); }
  };
  const remove = async (document) => {
    await api.delete(`/businesses/${id}/documents/${document.id}`);
    await reload();
  };

  return (
    <div className="page-stack">
      <div className="page-title-row">
        <div><StatusPill status={business.status} /><SplitTitle>{business.legal_name}</SplitTitle></div>
        <div className="decision-actions">
          <ReportTools onRefresh={reload} loading={loading} report={() => businessReport(business)} />
          {business.is_editable && <Link className="secondary-button" to={`/businesses/${id}/edit`}><Edit3 size={16} /> Edit details</Link>}
          {business.status === 'DRAFT' && (
            <button className="danger-button" disabled={deleting} onClick={() => run(`Delete ${business.legal_name} and its documents?`, () => api.delete(`/businesses/${id}`))}><Trash2 size={16} /> Delete</button>
          )}
        </div>
      </div>
      {['NEEDS_INFORMATION', 'REJECTED'].includes(business.status) && lastNote && (
        <div className="inline-alert warning-alert"><strong>Note from the reviewer:</strong> {lastNote}</div>
      )}
      <div className="detail-grid">
        <div className="page-stack">
          <BusinessFacts business={business} />
          <BusinessHistory events={business.events} />
        </div>
        <section className="panel panel-body">
          <h2>Documents</h2>
          <DocumentList documents={business.documents} basePath={`/businesses/${id}/documents`} onDelete={business.is_editable ? remove : undefined} />
          {business.is_editable && (
            <>
              <UploadForm businessId={id} suggested={business.missing_documents[0]} onUploaded={reload} />
              <div className="submit-box">
                {business.missing_documents.length > 0 && <p>Still required: {business.missing_documents.map(labelOf).join(', ')}</p>}
                <button className="primary-button" onClick={submit} disabled={submitting || business.missing_documents.length > 0}>Submit for verification</button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function UploadForm({ businessId, suggested, onUploaded }) {
  const toast = useToast();
  const fileInput = useRef(null);
  const [chosen, setChosen] = useState('');
  const [uploading, setUploading] = useState(false);
  const type = chosen || suggested || 'other';

  const upload = async (event) => {
    event.preventDefault();
    if (fileInput.current.files[0].size > MAX_UPLOAD_MB * 1024 * 1024) { toast(`The file is too large. The limit is ${MAX_UPLOAD_MB} MB`, 'error'); return; }
    const form = new FormData();
    form.append('type', type);
    form.append('file', fileInput.current.files[0]);
    setUploading(true);
    try {
      await api.post(`/businesses/${businessId}/documents`, form, { timeout: 120000 });
      fileInput.current.value = '';
      setChosen('');
      await onUploaded();
      toast('Document uploaded');
    } catch (err) { toast(getErrorMessage(err), 'error'); }
    finally { setUploading(false); }
  };

  return (
    <form className="upload-form" onSubmit={upload}>
      <div className="form-field">
        <label htmlFor="document-type">Document type</label>
        <select id="document-type" value={type} onChange={(event) => setChosen(event.target.value)} disabled={uploading}>
          {documentTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </div>
      <div className="form-field">
        <label htmlFor="document-file">File</label>
        <input id="document-file" ref={fileInput} type="file" accept=".pdf,.jpg,.jpeg,.png" required disabled={uploading} />
        <p className="field-hint">PDF, JPG or PNG, up to {MAX_UPLOAD_MB} MB</p>
      </div>
      <button className="secondary-button" disabled={uploading}>{uploading ? 'Uploading…' : 'Upload'}</button>
    </form>
  );
}
