import { useRef, useState } from 'react';
import { api, getErrorMessage, unwrap } from '../api/client.js';
import { MAX_UPLOAD_MB } from '../config/app.js';
import { orderDocumentTypes } from '../config/resources.js';
import { useToast } from '../context/ToastContext.jsx';
import DocumentList from './DocumentList.jsx';

export default function OrderDocuments({ order, onChange }) {
  const toast = useToast();
  const file = useRef(null);
  const [type, setType] = useState(order.side === 'supplier' ? 'invoice' : 'delivery_proof');
  const [busy, setBusy] = useState(false);

  const upload = async (event) => {
    event.preventDefault();
    if (file.current.files[0].size > MAX_UPLOAD_MB * 1024 * 1024) { toast(`The file is too large. The limit is ${MAX_UPLOAD_MB} MB`, 'error'); return; }
    const form = new FormData();
    form.append('type', type);
    form.append('file', file.current.files[0]);
    setBusy(true);
    try {
      onChange(unwrap(await api.post(`/orders/${order.id}/documents`, form, { timeout: 120000 })));
      file.current.value = '';
      toast('Document uploaded');
    } catch (error) { toast(getErrorMessage(error), 'error'); }
    finally { setBusy(false); }
  };

  return (
    <section className="panel panel-body">
      <h2>Documents</h2>
      <DocumentList documents={order.documents} basePath={`/orders/${order.id}/documents`} />
      {order.actions.includes('upload') && (
        <form className="upload-form" onSubmit={upload}>
          <div className="form-field">
            <label htmlFor="order-document-type">Document type</label>
            <select id="order-document-type" value={type} onChange={(event) => setType(event.target.value)} disabled={busy}>
              {orderDocumentTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="order-document-file">File</label>
            <input id="order-document-file" ref={file} type="file" accept=".pdf,.jpg,.jpeg,.png" required disabled={busy} />
            <p className="field-hint">PDF, JPG or PNG, up to {MAX_UPLOAD_MB} MB. Both sides can see it.</p>
          </div>
          <button className="secondary-button" disabled={busy}>{busy ? 'Uploading…' : 'Upload'}</button>
        </form>
      )}
    </section>
  );
}
