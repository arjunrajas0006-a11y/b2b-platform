import { useState } from 'react';
import { Download, FileText, Trash2 } from 'lucide-react';
import { downloadFile, getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatSize } from '../utils/format.js';

export default function DocumentList({ documents, basePath, onDelete }) {
  const toast = useToast();
  const [busy, setBusy] = useState(null);

  const run = async (id, task) => {
    setBusy(id);
    try { await task(); }
    catch (error) {
      // Failed downloads arrive as a blob, so their JSON message is not readable here.
      toast(error.config?.responseType === 'blob' ? 'The document could not be downloaded.' : getErrorMessage(error), 'error');
    } finally { setBusy(null); }
  };

  if (!documents.length) return <p className="muted">No documents uploaded yet.</p>;
  return (
    <ul className="document-list">
      {documents.map((document) => (
        <li key={document.id}>
          <FileText size={18} />
          <span><strong>{document.type_label}</strong><small>{document.file_name} · {formatSize(document.size)}</small></span>
          <button className="icon-button" disabled={busy === document.id} aria-label={`Download ${document.file_name}`} title="Download"
            onClick={() => run(document.id, () => downloadFile(`${basePath}/${document.id}/download`, document.file_name))}><Download size={16} /></button>
          {onDelete && <button className="icon-button danger" disabled={busy === document.id} aria-label={`Delete ${document.file_name}`} title="Delete"
            onClick={() => window.confirm(`Delete ${document.file_name}?`) && run(document.id, () => onDelete(document))}><Trash2 size={16} /></button>}
        </li>
      ))}
    </ul>
  );
}
