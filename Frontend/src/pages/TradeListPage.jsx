import { FileText, Plus, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import EmptyState from '../components/EmptyState.jsx';
import ListPanel from '../components/ListPanel.jsx';
import TradeActions from '../components/TradeActions.jsx';
import { statusTabs, tradeColumns, tradeSide } from '../config/trade.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useList } from '../hooks/useList.js';
import SplitTitle from '../components/effects/SplitTitle.jsx';

const copy = {
  rfqs: {
    customer: ['Quote requests', 'Ask verified suppliers for prices, then compare their offers.',
      { title: 'No quote requests yet', text: 'Say what you need, how much and where. Suppliers answer with their price and delivery time.', to: '/rfqs/new', action: 'Request a quote' }],
    supplier: ['Enquiries', 'Customers send these. Answer each one with a quotation.',
      { title: 'No enquiries yet', text: 'Enquiries come from customers who need a product you list. Add your products so they can reach you.', to: '/listings', action: 'Add products' }],
    staff: ['Quote requests', 'Requests with status Open have no matching supplier. Open them to invite one.', { title: 'No quote requests yet', text: 'Requests from customers appear here.' }],
  },
  orders: {
    customer: ['Orders', 'Purchase orders you placed by accepting a quotation.',
      { title: 'No orders yet', text: 'An order is created when you accept a quotation from a supplier.', to: '/rfqs', action: 'Go to quote requests' }],
    supplier: ['Orders', 'Purchase orders from customers who accepted your quotation.',
      { title: 'No orders yet', text: 'An order is created when a customer accepts your quotation. You then confirm, dispatch and invoice it here.', to: '/rfqs', action: 'Go to enquiries' }],
    staff: ['Orders', 'Every purchase order on the platform.', { title: 'No orders yet', text: 'Orders appear here when a customer accepts a quotation.' }],
  },
};

/** Quote requests or orders, for customers, suppliers and staff. */
export default function TradeListPage({ type }) {
  const { user } = useAuth();
  const side = tradeSide(user);
  const list = useList(`/${type}`);
  const [title, description, empty] = copy[type][side];
  return (
    <div className="page-stack">
      <div className="page-title-row">
        <div><SplitTitle>{title}</SplitTitle><p>{description}</p></div>
        {type === 'rfqs' && side === 'customer' && <Link className="primary-button" to="/rfqs/new"><Plus size={17} /> Request a quote</Link>}
        {side === 'supplier' && <Link className="secondary-button" to="/listings"><Plus size={17} /> Add products</Link>}
      </div>
      <ListPanel list={list} title={title} columns={tradeColumns(type, side)} tabs={statusTabs(type, side)}
        searchLabel={type === 'orders' ? 'Search number, product or company' : 'Search number, product or city'}
        empty={<EmptyState icon={type === 'orders' ? Truck : FileText} {...empty} />}
        actions={(row) => <TradeActions type={type} side={side} row={row} onChange={list.reload} />} />
    </div>
  );
}
