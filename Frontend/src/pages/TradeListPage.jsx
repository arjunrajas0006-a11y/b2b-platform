import { Plus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import DataTable from '../components/DataTable.jsx';
import ErrorNotice from '../components/ErrorNotice.jsx';
import Pagination from '../components/Pagination.jsx';
import { hasPermission } from '../config/navigation.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { titleCase } from '../utils/format.js';

const statuses = {
  rfqs: ['DRAFT', 'OPEN', 'SENT_TO_SUPPLIERS', 'QUOTATIONS_RECEIVED', 'CLOSED', 'EXPIRED', 'CANCELLED'],
  orders: ['SENT', 'SUPPLIER_CONFIRMED', 'IN_FULFILMENT', 'DISPATCHED', 'DELIVERED', 'CLOSED', 'CANCELLED'],
};

const copy = {
  rfqs: {
    buy: ['Quote requests', 'Ask verified suppliers for prices, then compare their offers.', 'No quote requests yet'],
    sell: ['Enquiries', 'Requests from customers for products you list.', 'No enquiries yet. List your products so requests can reach you.'],
    staff: ['Quote requests', 'Requests with status Open have no matching supplier. Open them to invite one.', 'No quote requests yet'],
  },
  orders: {
    buy: ['Orders', 'Purchase orders you placed by accepting a quotation.', 'No orders yet'],
    sell: ['Orders', 'Purchase orders from customers who accepted your quotation.', 'No orders yet'],
    staff: ['Orders', 'Every purchase order on the platform.', 'No orders yet'],
  },
};

const partyLabel = { buy: 'Supplier', sell: 'Customer', staff: 'Customer' };

function columnsFor(type, side) {
  if (type === 'orders') {
    return [
      { key: 'number', label: 'Number' }, { key: 'summary', label: 'Products' }, { key: 'party', label: partyLabel[side] },
      { key: 'total', label: 'Total', type: 'money' }, { key: 'expected_on', label: 'Expected', type: 'day' }, { key: 'status', label: 'Status', type: 'status' },
    ];
  }
  return [
    { key: 'number', label: 'Number' }, { key: 'summary', label: 'Products' },
    { key: 'party', label: side === 'sell' ? 'Received by' : 'Business' }, { key: 'place', label: 'Deliver to' },
    { key: 'closes_on', label: 'Quote by', type: 'day' }, { key: 'status', label: 'Status', type: 'status' },
    side === 'sell' ? { key: 'quotation_status', label: 'Your quotation', type: 'status' } : { key: 'quotation_count', label: 'Quotations' },
  ];
}

/** Quote requests or orders, for customers, suppliers and staff. */
export default function TradeListPage({ type }) {
  const { user } = useAuth();
  const side = hasPermission(user, 'trade.buy') ? 'buy' : hasPermission(user, 'trade.sell') ? 'sell' : 'staff';
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(params);
  const { data, meta, loading, error, reload } = useLoad(`/${type}`, filters);
  const [title, description, emptyText] = copy[type][side];
  const update = (changes) => setParams(Object.fromEntries(Object.entries({ ...filters, page: '', ...changes }).filter(([, value]) => value)));
  const linkTo = (row) => (type === 'orders' ? `/orders/${row.id}` : `/rfqs/${row.rfq_id}${row.business_id ? `?business_id=${row.business_id}` : ''}`);

  return (
    <div className="page-stack">
      <div className="page-title-row">
        <div><h1>{title}</h1><p>{description}</p></div>
        {type === 'rfqs' && side === 'buy' && <Link className="primary-button" to="/rfqs/new"><Plus size={17} /> Request a quote</Link>}
      </div>
      <ErrorNotice message={error} onRetry={reload} />
      <section className="panel">
        <div className="table-toolbar">
          <select aria-label="Status" value={filters.status || ''} onChange={(event) => update({ status: event.target.value })}>
            <option value="">All statuses</option>
            {statuses[type].filter((status) => status !== 'DRAFT' || side === 'buy').map((status) => <option key={status} value={status}>{titleCase(status)}</option>)}
          </select>
        </div>
        <DataTable rows={data} columns={columnsFor(type, side)} loading={loading} emptyText={filters.status ? 'Nothing with this status' : emptyText}
          actions={(row) => <Link className="table-link" to={linkTo(row)} aria-label={`Open ${row.number}`}>Open</Link>} />
        <Pagination meta={meta} onPage={(page) => update({ page: String(page) })} />
      </section>
    </div>
  );
}
