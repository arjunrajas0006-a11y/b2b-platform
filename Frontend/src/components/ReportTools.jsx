import { useState } from 'react';
import { FileSpreadsheet, FileText, RefreshCw } from 'lucide-react';
import { getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { downloadExcel, downloadPdf } from '../utils/exporting.js';

/** Refresh, PDF and Excel. `report()` returns what to export, see utils/exporting.js. Without it only Refresh is shown. */
export default function ReportTools({ onRefresh, loading, report, disabled }) {
  const toast = useToast();
  const [busy, setBusy] = useState('');
  const save = async (kind, download) => {
    setBusy(kind);
    try { await download(await report()); }
    catch (error) { toast(error.isAxiosError || !error.message ? getErrorMessage(error) : error.message, 'error'); }
    finally { setBusy(''); }
  };
  return (
    <div className="report-tools">
      {onRefresh && <button type="button" className="secondary-button" onClick={onRefresh} disabled={loading}><RefreshCw size={16} className={loading ? 'spinning' : ''} /> Refresh</button>}
      {report && (
        <>
          <button type="button" className="secondary-button" disabled={Boolean(busy) || disabled} onClick={() => save('pdf', downloadPdf)}><FileText size={16} /> {busy === 'pdf' ? 'Preparing…' : 'PDF'}</button>
          <button type="button" className="secondary-button" disabled={Boolean(busy) || disabled} onClick={() => save('excel', downloadExcel)}><FileSpreadsheet size={16} /> {busy === 'excel' ? 'Preparing…' : 'Excel'}</button>
        </>
      )}
    </div>
  );
}
