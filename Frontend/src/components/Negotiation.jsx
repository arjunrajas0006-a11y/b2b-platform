import { useState } from 'react';
import { api, getErrorMessage, unwrap } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatDate, titleCase } from '../utils/format.js';

/** Messages between the customer and one supplier about one quotation. */
export default function Negotiation({ rfq, quotation, onSent }) {
  const toast = useToast();
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const canWrite = rfq.side !== 'staff' && ['SUBMITTED', 'UNDER_NEGOTIATION'].includes(quotation.status);
  if (!canWrite && !quotation.messages.length) return null;

  const send = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      onSent(unwrap(await api.post(`/rfqs/${rfq.id}/quotations/${quotation.id}/messages${rfq.supplier_id ? `?business_id=${rfq.supplier_id}` : ''}`, { body })));
      setBody('');
    } catch (error) { toast(getErrorMessage(error), 'error'); }
    finally { setBusy(false); }
  };

  return (
    <section className="panel panel-body">
      <h2>{rfq.side === 'supplier' ? 'Messages with the customer' : `Messages with ${quotation.supplier}`}</h2>
      {quotation.messages.length > 0 && (
        <ol className="message-list">
          {quotation.messages.map((message) => (
            <li key={message.id} className={message.side === rfq.side ? 'own' : ''}>
              <small>{message.side === rfq.side ? 'You' : titleCase(message.side)} · {formatDate(message.created_at)}</small><p>{message.body}</p>
            </li>
          ))}
        </ol>
      )}
      {canWrite && (
        <form className="message-form" onSubmit={send}>
          <label className="visually-hidden" htmlFor={`message-${quotation.id}`}>Message</label>
          <textarea id={`message-${quotation.id}`} rows={2} required maxLength={2000} value={body} disabled={busy} onChange={(event) => setBody(event.target.value)}
            placeholder={rfq.side === 'customer' ? 'Ask for a better price, faster delivery or other terms' : 'Reply to the customer'} />
          <button className="secondary-button" disabled={busy || !body.trim()}>Send</button>
        </form>
      )}
    </section>
  );
}
