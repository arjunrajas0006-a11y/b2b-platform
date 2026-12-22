import { Copy, Eye, Pencil, Trash2, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { nextTask, tradeLink } from '../config/trade.js';
import { useAction } from '../hooks/useAction.js';

const ACTIVE = ['OPEN', 'SENT_TO_SUPPLIERS', 'QUOTATIONS_RECEIVED'];

/** The buttons at the end of a quote request or order row. */
export default function TradeActions({ type, side, row, onChange }) {
  const { busy, run } = useAction(onChange);
  const link = tradeLink(type, row);
  const task = nextTask(type, side, row);
  const mine = type === 'rfqs' && side === 'customer';
  const id = row.rfq_id;
  return (
    <span className="row-buttons">
      {task && <Link className="primary-button small" to={link}>{task}</Link>}
      <Link className="icon-button" to={link} aria-label={`View ${row.number}`} title="View"><Eye size={17} /></Link>
      {mine && row.status === 'DRAFT' && (
        <>
          <Link className="icon-button" to={`/rfqs/${id}/edit`} aria-label={`Edit ${row.number}`} title="Edit"><Pencil size={16} /></Link>
          <button className="icon-button danger" disabled={busy} aria-label={`Delete ${row.number}`} title="Delete"
            onClick={() => run(`Delete the draft ${row.number}?`, () => api.delete(`/rfqs/${id}`))}><Trash2 size={16} /></button>
        </>
      )}
      {mine && row.status !== 'DRAFT' && <Link className="icon-button" to={`/rfqs/new?copy=${id}`} aria-label={`Request ${row.number} again`} title="Request again"><Copy size={16} /></Link>}
      {mine && ACTIVE.includes(row.status) && (
        <button className="icon-button danger" disabled={busy} aria-label={`Cancel ${row.number}`} title="Cancel"
          onClick={() => run(`Cancel ${row.number}? Suppliers can no longer answer it.`, () => api.post(`/rfqs/${id}/cancel`))}><XCircle size={17} /></button>
      )}
    </span>
  );
}
