import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, getErrorMessage, unwrap } from '../api/client.js';
import { BusinessHistory } from '../components/BusinessSummary.jsx';
import ErrorNotice from '../components/ErrorNotice.jsx';
import Negotiation from '../components/Negotiation.jsx';
import QuotationForm from '../components/QuotationForm.jsx';
import QuotationTable from '../components/QuotationTable.jsx';
import ReportTools from '../components/ReportTools.jsx';
import Spinner from '../components/Spinner.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { rfqReport } from '../utils/reports.js';
import { formatDay, formatMoney, formatQuantity } from '../utils/format.js';
import SplitTitle from '../components/effects/SplitTitle.jsx';

const waiting = {
  DRAFT: 'This request is a draft. Suppliers cannot see it yet.',
  OPEN: 'No supplier lists these products yet. Our team will invite suitable suppliers.',
  SENT_TO_SUPPLIERS: 'Suppliers have your request. Their quotations will appear here.',
};

export default function RfqDetailPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const business = params.get('business_id');
  const { data: rfq, loading, error, reload, setData } = useLoad(`/rfqs/${id}`, business ? { business_id: business } : undefined);
  const toast = useToast();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  if (error && !rfq) return <ErrorNotice message={error} onRetry={reload} />;
  if (!rfq) return <Spinner />;

  const act = async (path, question, body) => {
    if (question && !window.confirm(question)) return;
    setBusy(true);
    try {
      const response = await api.post(`/rfqs/${id}/${path}${rfq.supplier_id ? `?business_id=${rfq.supplier_id}` : ''}`, body);
      toast(response.data.message);
      const data = unwrap(response);
      if (data.order_id) navigate(`/orders/${data.order_id}`);
      else setData(data);
    } catch (err) { toast(getErrorMessage(err), 'error'); reload(); }
    finally { setBusy(false); }
  };
  const remove = async () => {
    if (!window.confirm(`Delete the draft ${rfq.number}?`)) return;
    try { await api.delete(`/rfqs/${id}`); toast('Draft deleted'); navigate('/rfqs', { replace: true }); }
    catch (err) { toast(getErrorMessage(err), 'error'); }
  };
  const accept = (q) => act(`quotations/${q.id}/accept`, `Place an order with ${q.supplier} for ${formatMoney(q.total)}? The other offers will be declined.`, { revision: q.revision });

  const own = rfq.quotation;
  const ownLive = own && ['SUBMITTED', 'UNDER_NEGOTIATION'].includes(own.status);
  const isActive = ['OPEN', 'SENT_TO_SUPPLIERS', 'QUOTATIONS_RECEIVED'].includes(rfq.status);
  return (
    <div className="page-stack">
      <div className="page-title-row">
        <div><StatusPill status={rfq.status} /><SplitTitle>{rfq.number}</SplitTitle><p>{rfq.business || `Received by ${rfq.supplier}`}</p></div>
        <div className="decision-actions">
          {rfq.order && <Link className="primary-button" to={`/orders/${rfq.order.id}`}>Open {rfq.order.number}</Link>}
          {rfq.can_edit && rfq.is_verified && <button className="primary-button" disabled={busy} onClick={() => act('submit')}>Send to suppliers</button>}
          {rfq.can_edit && <><Link className="secondary-button" to={`/rfqs/${id}/edit`}>Edit</Link><button className="danger-button" disabled={busy} onClick={remove}>Delete</button></>}
          {rfq.side === 'customer' && !rfq.can_edit && <Link className="secondary-button" to={`/rfqs/new?copy=${id}`}>Request again</Link>}
          {rfq.side === 'customer' && isActive && <button className="danger-button" disabled={busy} onClick={() => act('cancel', 'Cancel this request?')}>Cancel request</button>}
          {ownLive && <button className="danger-button" disabled={busy} onClick={() => act('withdraw', 'Withdraw your quotation?')}>Withdraw quotation</button>}
          {rfq.side === 'supplier' && rfq.is_quotable && !ownLive && !rfq.has_declined && <button className="secondary-button" disabled={busy} onClick={() => act('decline')}>Not interested</button>}
        </div>
      </div>

      <ReportTools onRefresh={reload} loading={loading} report={() => rfqReport(rfq)} />
      {rfq.can_edit && !rfq.is_verified && <div className="inline-alert warning-alert">You can send this request after {rfq.business} is verified. <Link to={`/businesses/${rfq.business_id}`}>Open {rfq.business}</Link></div>}

      <section className="panel panel-body">
        <h2>What is needed</h2>
        <div className="table-scroll full-width">
          <table className="data-table">
            <thead><tr><th>Product</th><th>Grade or size</th><th>Quantity</th></tr></thead>
            <tbody>{rfq.items.map((item) => <tr key={item.id}><td>{item.product}</td><td>{item.grade || '—'}</td><td>{formatQuantity(item.quantity, item.unit)}</td></tr>)}</tbody>
          </table>
        </div>
        <dl className="facts">
          <div><dt>Deliver to</dt><dd>{[rfq.delivery_address, rfq.delivery_city, rfq.delivery_state, rfq.delivery_pincode].filter(Boolean).join(', ')}</dd></div>
          <div><dt>Last day for quotations</dt><dd>{formatDay(rfq.closes_on)}</dd></div>
          <div><dt>Goods needed by</dt><dd>{formatDay(rfq.required_by)}</dd></div>
          <div><dt>Preferred payment terms</dt><dd>{rfq.payment_terms_label}</dd></div>
          {rfq.note && <div><dt>Note</dt><dd>{rfq.note}</dd></div>}
        </dl>
      </section>

      {rfq.quotations && (
        <section className="panel">
          <div className="panel-heading"><h2>Quotations</h2><span className="muted">{rfq.quotations.length} received, {rfq.invited_count} {rfq.invited_count === 1 ? 'supplier' : 'suppliers'} asked</span></div>
          {rfq.quotations.length
            ? <QuotationTable rfq={rfq} busy={busy} onAccept={rfq.side === 'customer' && isActive ? accept : undefined} />
            : <div className="table-state">{waiting[rfq.status] || 'No quotations were received.'}</div>}
        </section>
      )}
      {rfq.quotations?.map((quotation) => <Negotiation key={quotation.id} rfq={rfq} quotation={quotation} onSent={setData} />)}
      {rfq.side === 'staff' && <Invites rfq={rfq} onChange={setData} />}

      {rfq.side === 'supplier' && (
        <>
          {own && (
            <section className="panel panel-body">
              <h2>Your quotation</h2>
              <dl className="facts">
                <div><dt>Status</dt><dd><StatusPill status={own.status} /></dd></div>
                <div><dt>Total with GST and freight</dt><dd>{formatMoney(own.total)}</dd></div>
                <div><dt>Revision</dt><dd>{own.revision}</dd></div>
                <div><dt>Valid until</dt><dd>{formatDay(own.valid_until)}</dd></div>
              </dl>
            </section>
          )}
          {own && <Negotiation rfq={rfq} quotation={own} onSent={setData} />}
          {rfq.is_quotable && !['ACCEPTED', 'REJECTED'].includes(own?.status) && (
            <QuotationForm key={own?.revision || 0} rfq={rfq} onSaved={(data) => { setData(data); toast('Quotation sent'); }} />
          )}
          {!rfq.is_quotable && !own && <div className="inline-alert warning-alert">This request is no longer open for quotations.</div>}
        </>
      )}
      <BusinessHistory events={rfq.history} />
    </div>
  );
}

function Invites({ rfq, onChange }) {
  const toast = useToast();
  const { data } = useLoad(rfq.can_invite ? `/rfqs/${rfq.id}/suppliers` : null, { invited: rfq.invites.length });
  const [chosen, setChosen] = useState('');
  const invite = async (event) => {
    event.preventDefault();
    try {
      onChange(unwrap(await api.post(`/rfqs/${rfq.id}/invites`, { business_id: chosen })));
      setChosen('');
      toast('Supplier invited');
    } catch (error) { toast(getErrorMessage(error), 'error'); }
  };
  return (
    <section className="panel panel-body">
      <h2>Suppliers asked</h2>
      {rfq.invites.length ? <ul className="plain-list">{rfq.invites.map((i) => <li key={i.id}>{i.supplier}{i.declined && <span className="muted"> (declined)</span>}</li>)}</ul> : <p className="muted">No supplier yet.</p>}
      {rfq.can_invite && (data?.length ? (
        <form className="message-form" onSubmit={invite}>
          <select aria-label="Supplier to invite" required value={chosen} onChange={(event) => setChosen(event.target.value)}>
            <option value="" disabled>Choose a verified supplier</option>
            {data.map((s) => <option key={s.id} value={s.id}>{s.name}, {s.city}</option>)}
          </select>
          <button className="secondary-button" disabled={!chosen}>Invite</button>
        </form>
      ) : <p className="muted">There is no other verified supplier to invite.</p>)}
    </section>
  );
}
