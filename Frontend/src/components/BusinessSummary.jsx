import { formatDate, titleCase } from '../utils/format.js';
import StatusPill from './StatusPill.jsx';

export function businessFacts(business) {
  const address = [business.address_line1, business.address_line2, business.city, business.state, business.pincode];
  return [
    ['Account type', titleCase(business.kind)], ['Trade name', business.trade_name], ['Business type', business.business_type],
    ['PAN', business.pan], ['GSTIN', business.gstin || 'Not registered'], ['Registration number', business.registration_number],
    ['Email', business.contact_email], ['Mobile', business.contact_mobile], ['Address', address.filter(Boolean).join(', ')],
  ];
}

export function BusinessFacts({ business }) {
  return (
    <section className="panel panel-body">
      <h2>Business details</h2>
      <dl className="facts">{businessFacts(business).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}</dl>
    </section>
  );
}

export function BusinessHistory({ events }) {
  if (!events.length) return null;
  return (
    <section className="panel panel-body">
      <h2>History</h2>
      <ol className="timeline">
        {[...events].reverse().map((event) => (
          <li key={event.id}>
            <StatusPill status={event.to_status} />
            <span className="timeline-meta">{formatDate(event.created_at)}{event.actor_name && ` · ${event.actor_name}`}</span>
            {event.note && <p>{event.note}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}
