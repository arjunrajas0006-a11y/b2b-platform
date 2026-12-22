import { useState } from 'react';
import { Check } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { api, getErrorMessage, unwrap } from '../api/client.js';
import { BusinessHistory } from '../components/BusinessSummary.jsx';
import ErrorNotice from '../components/ErrorNotice.jsx';
import Modal from '../components/Modal.jsx';
import OrderDocuments from '../components/OrderDocuments.jsx';
import ReportTools from '../components/ReportTools.jsx';
import ResourceForm from '../components/ResourceForm.jsx';
import Spinner from '../components/Spinner.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { orderActions } from '../config/resources.js';
import { useToast } from '../context/ToastContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { orderReport } from '../utils/reports.js';
import { dayFromNow, formatDate, formatDay, formatMoney, formatQuantity } from '../utils/format.js';
import SplitTitle from '../components/effects/SplitTitle.jsx';

const steps = [
  ['SENT', 'Order placed'], ['SUPPLIER_CONFIRMED', 'Confirmed'], ['IN_FULFILMENT', 'Preparing'],
  ['DISPATCHED', 'Dispatched'], ['DELIVERED', 'Delivered'], ['CLOSED', 'Paid and closed'],
];

/** What the viewer should do or wait for. */
const guidance = {
  customer: {
    SENT: 'The supplier must confirm this order.', SUPPLIER_CONFIRMED: 'The supplier accepted your order and will prepare the goods.',
    IN_FULFILMENT: 'The supplier is preparing your goods.', DISPATCHED: 'Your goods are on the way. Confirm the delivery once you have checked them.',
    DELIVERED: 'Delivered. The order closes when it is invoiced and fully paid.',
  },
  supplier: {
    SENT: 'Confirm that you can supply this order, or decline it.', SUPPLIER_CONFIRMED: 'Start preparing the goods.',
    IN_FULFILMENT: 'Dispatch the goods when they are ready.', DISPATCHED: 'Keep the customer informed until the goods arrive.',
    DELIVERED: 'Delivered. The order closes when it is invoiced and fully paid.',
  },
  staff: {},
};

export default function OrderDetailPage() {
  const { id } = useParams();
  const { data: order, loading, error, reload, setData } = useLoad(`/orders/${id}`);
  const toast = useToast();
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  if (error && !order) return <ErrorNotice message={error} onRetry={reload} />;
  if (!order) return <Spinner />;

  const send = async (name, values) => {
    const action = orderActions[name];
    setData(unwrap(await api.post(`/orders/${id}/${action.path || name}`, values)));
    setForm(null);
    toast(action.done);
  };
  const press = async (name) => {
    if (orderActions[name].fields) { setForm(name); return; }
    setBusy(true);
    try { await send(name); }
    catch (err) { toast(getErrorMessage(err), 'error'); reload(); }
    finally { setBusy(false); }
  };

  const reached = steps.findIndex(([status]) => status === order.status);
  const hint = guidance[order.side][order.status];
  const buttons = order.actions.filter((name) => orderActions[name]);
  const { shipment, invoice } = order;
  return (
    <div className="page-stack">
      <div className="page-title-row">
        <div><StatusPill status={order.status} /><SplitTitle>{order.number}</SplitTitle><p>{order.customer} buys from {order.supplier}. <Link to={`/rfqs/${order.rfq_id}${order.side === 'supplier' ? `?business_id=${order.supplier_id}` : ''}`}>Quote request</Link></p></div>
        <ReportTools onRefresh={reload} loading={loading} report={() => orderReport(order)} />
      </div>

      {order.status !== 'CANCELLED' && (
        <section className="panel panel-body">
          <ol className="order-steps">
            {steps.map(([status, label], index) => (
              <li key={status} className={index < reached || order.status === 'CLOSED' ? 'done' : index === reached ? 'current' : ''} aria-current={index === reached ? 'step' : undefined}>
                <span className="step-mark">{index < reached || order.status === 'CLOSED' ? <Check size={15} /> : index + 1}</span>{label}
              </li>
            ))}
          </ol>
          {hint && <p>{hint}</p>}
          {buttons.length > 0 && (
            <div className="decision-actions">
              {buttons.map((name) => {
                const { label, primary, danger } = orderActions[name];
                return <button key={name} className={primary ? 'primary-button' : danger ? 'danger-button' : 'secondary-button'} disabled={busy} onClick={() => press(name)}>{label}</button>;
              })}
            </div>
          )}
        </section>
      )}

      <section className="panel">
        <div className="table-scroll">
          <table className="data-table numbers">
            <thead><tr><th>Product</th><th>Quantity</th><th>Price</th><th>Amount</th><th>GST</th></tr></thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.id}><td>{item.description}</td><td>{formatQuantity(item.quantity, item.unit)}</td><td>{formatMoney(item.price)}</td><td>{formatMoney(item.amount)}</td><td>{formatMoney(item.tax)} ({item.gst_rate}%)</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl className="totals">
          <div><dt>Goods before GST</dt><dd>{formatMoney(order.subtotal)}</dd></div>
          <div><dt>GST</dt><dd>{formatMoney(order.tax)}</dd></div>
          <div><dt>Freight</dt><dd>{formatMoney(order.freight)}</dd></div>
          <div className="grand"><dt>Total</dt><dd>{formatMoney(order.total)}</dd></div>
          <div><dt>Paid and confirmed</dt><dd>{formatMoney(order.paid)}</dd></div>
        </dl>
      </section>

      <div className="detail-grid">
        <div className="page-stack">
          <section className="panel panel-body">
            <h2>Delivery</h2>
            <dl className="facts">
              <div><dt>Deliver to</dt><dd>{order.delivery_address}</dd></div>
              <div><dt>Expected by</dt><dd>{formatDay(order.expected_on)}</dd></div>
              {order.delivered_on && <div><dt>Delivered on</dt><dd>{formatDay(order.delivered_on)}, received by {order.received_by}</dd></div>}
              {shipment && <><div><dt>Transporter</dt><dd>{shipment.carrier}</dd></div><div><dt>Vehicle</dt><dd>{shipment.vehicle_number || '—'}</dd></div><div><dt>Tracking or LR number</dt><dd>{shipment.tracking_number || '—'}</dd></div></>}
            </dl>
            {shipment && (
              <ol className="timeline">
                {[...shipment.history].reverse().map((event) => (
                  <li key={event.id}><StatusPill status={event.to_status} /><span className="timeline-meta">{formatDate(event.created_at)}</span>{event.note && <p>{event.note}</p>}</li>
                ))}
              </ol>
            )}
          </section>
          <section className="panel panel-body">
            <h2>Invoice and payments</h2>
            <dl className="facts">
              <div><dt>Payment terms</dt><dd>{order.payment_terms_label}</dd></div>
              <div><dt>Invoice</dt><dd>{invoice ? `${invoice.number}, ${formatDay(invoice.issued_on)}` : 'Not issued yet'}</dd></div>
              {invoice && <div><dt>Payment due</dt><dd>{formatDay(invoice.due_on)}</dd></div>}
            </dl>
            {order.payments.length > 0 && (
              <div className="table-scroll full-width">
                <table className="data-table">
                  <thead><tr><th>Date</th><th>Amount</th><th>Reference</th><th>Status</th></tr></thead>
                  <tbody>{order.payments.map((p) => <tr key={p.id}><td className="nowrap">{formatDay(p.paid_on)}</td><td className="nowrap">{formatMoney(p.amount)}</td><td>{p.reference}</td><td><StatusPill status={p.status} /></td></tr>)}</tbody>
                </table>
              </div>
            )}
          </section>
          <BusinessHistory events={order.history} />
        </div>
        <div className="page-stack">
          {['customer', 'supplier'].filter((name) => name !== order.side).map((name) => {
            const contact = order.contacts[name];
            return (
              <section key={name} className="panel panel-body">
                <h2>{name === 'customer' ? 'Customer' : 'Supplier'}</h2>
                <dl className="facts">
                  <div><dt>Name</dt><dd>{contact.name}</dd></div><div><dt>GSTIN</dt><dd>{contact.gstin || 'Not registered'}</dd></div>
                  <div><dt>Email</dt><dd><a href={`mailto:${contact.email}`}>{contact.email}</a></dd></div><div><dt>Mobile</dt><dd><a href={`tel:${contact.mobile}`}>{contact.mobile}</a></dd></div>
                </dl>
              </section>
            );
          })}
          <OrderDocuments order={order} onChange={setData} />
        </div>
      </div>

      {form && (
        <Modal title={orderActions[form].label} onClose={() => setForm(null)}>
          <ResourceForm fields={orderActions[form].fields(order, dayFromNow())} onSubmit={(values) => send(form, values)} onCancel={() => setForm(null)} submitLabel={orderActions[form].label} />
        </Modal>
      )}
    </div>
  );
}
