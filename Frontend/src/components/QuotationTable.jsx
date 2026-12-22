import { formatDay, formatMoney } from '../utils/format.js';
import ProductPhoto from './ProductPhoto.jsx';
import StatusPill from './StatusPill.jsx';

const isLive = (quotation) => ['SUBMITTED', 'UNDER_NEGOTIATION'].includes(quotation.status);

/** Offers side by side. `onAccept` is given only to the customer while the request is open. */
export default function QuotationTable({ rfq, onAccept, busy }) {
  const offers = [...rfq.quotations].sort((a, b) => Number(a.total) - Number(b.total));
  const live = offers.filter(isLive);
  const best = (value) => (live.length > 1 ? Math.min(...live.map(value)) : null);
  const lowest = best((q) => Number(q.total));
  const fastest = best((q) => q.delivery_days);
  const mark = (show, text) => show && <span className="best-mark">{text}</span>;

  const rows = [
    ['Status', (q) => <StatusPill status={q.status} />],
    ...rfq.items.map((item) => [`${[item.product, item.grade].filter(Boolean).join(' ')}, per ${item.unit}`, (q) => {
      const line = q.items.find((l) => l.rfq_item_id === item.id);
      return (
        <div className="product-cell">
          {line.image_url && <a href={line.image_url} target="_blank" rel="noreferrer" aria-label={`Photo from ${q.supplier}`}><ProductPhoto url={line.image_url} /></a>}
          <span>{formatMoney(line.price)} <small className="muted">+ {line.gst_rate}% GST</small></span>
        </div>
      );
    }]),
    ['Goods before GST', (q) => formatMoney(q.subtotal)],
    ['GST', (q) => formatMoney(q.tax)],
    ['Freight', (q) => formatMoney(q.freight)],
    ['Total', (q) => <><strong>{formatMoney(q.total)}</strong> {mark(isLive(q) && Number(q.total) === lowest, 'Lowest')}</>],
    ['Delivery', (q) => <>{q.delivery_days} days {mark(isLive(q) && q.delivery_days === fastest, 'Fastest')}</>],
    ['Payment terms', (q) => q.payment_terms_label],
    ['Valid until', (q) => formatDay(q.valid_until)],
    ['Supplier city', (q) => q.supplier_city],
    ['Note', (q) => q.note || '—'],
  ];
  return (
    <div className="table-scroll">
      <table className="data-table compare-table">
        <thead><tr><th><span className="visually-hidden">Detail</span></th>{offers.map((q) => <th key={q.id} scope="col">{q.supplier}</th>)}</tr></thead>
        <tbody>
          {rows.map(([label, render], index) => <tr key={`${index}-${label}`}><th scope="row">{label}</th>{offers.map((q) => <td key={q.id}>{render(q)}</td>)}</tr>)}
          {onAccept && live.length > 0 && (
            <tr><th scope="row"><span className="visually-hidden">Accept</span></th>{offers.map((q) => (
              <td key={q.id}>{isLive(q) && <button className="primary-button" disabled={busy} onClick={() => onAccept(q)}>Accept offer</button>}</td>
            ))}</tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
