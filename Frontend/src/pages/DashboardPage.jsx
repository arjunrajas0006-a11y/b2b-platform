import {
  Building2, CheckCircle2, ClipboardCheck, Clock, FileText, IndianRupee, PackageCheck, Percent, SearchX, Store, Truck, Users, Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import ErrorNotice from '../components/ErrorNotice.jsx';
import { hasPermission } from '../config/navigation.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { formatMoney } from '../utils/format.js';

const cards = [
  { key: 'pending_verifications', label: 'Pending verifications', icon: ClipboardCheck, to: '/manage/verifications', permission: 'businesses.view_all' },
  { key: 'approved_businesses', label: 'Approved businesses', icon: CheckCircle2, to: '/manage/verifications?status=APPROVED', permission: 'businesses.view_all' },
  { key: 'total_customers', label: 'Customer businesses', icon: Building2, to: '/manage/verifications?kind=customer', permission: 'businesses.view_all' },
  { key: 'total_suppliers', label: 'Supplier businesses', icon: Store, to: '/manage/verifications?kind=supplier', permission: 'businesses.view_all' },
  { key: 'active_users', label: 'Active users', icon: Users, to: '/manage/users', permission: 'users.view' },
];

const percent = (value) => (value === null ? '–' : `${value}%`);
const tradeCards = [
  { key: 'rfqs_without_supplier', label: 'Requests without a supplier', icon: SearchX, to: '/rfqs?status=OPEN' },
  { key: 'payments_pending', label: 'Payments to confirm', icon: IndianRupee, to: '/manage/payments', permission: 'payments.confirm' },
  { key: 'rfqs_active', label: 'Active quote requests', icon: FileText, to: '/rfqs' },
  { key: 'orders_active', label: 'Orders in progress', icon: Truck, to: '/orders' },
  { key: 'orders_awaiting_payment', label: 'Delivered, not closed', icon: PackageCheck, to: '/orders?status=DELIVERED' },
  { key: 'order_value', label: 'Total order value', icon: Wallet, format: formatMoney },
  { key: 'conversion', label: 'Requests that became orders', icon: Percent, format: percent },
  { key: 'on_time', label: 'Delivered on time', icon: Clock, format: percent },
];

export default function DashboardPage() {
  const { user } = useAuth();
  const seesTrade = hasPermission(user, 'trade.view_all');
  const { data, error, reload } = useLoad('/dashboard/summary');
  const trade = useLoad(seesTrade ? '/dashboard/trade' : null);
  return (
    <div className="page-stack">
      <div className="page-title-row"><div><h1>Dashboard</h1></div></div>
      <ErrorNotice message={error || trade.error} onRetry={() => { reload(); trade.reload(); }} />
      {seesTrade && <><h2>Trade</h2><Cards cards={tradeCards} data={trade.data} /></>}
      <h2>Businesses and accounts</h2>
      <Cards cards={cards} data={data} />
      <p className="muted">Business totals include drafts that are not submitted yet.</p>
    </div>
  );
}

function Cards({ cards: list, data }) {
  const { user } = useAuth();
  return (
    <div className="stats-grid">
      {list.map(({ key, label, icon: Icon, to, permission, format = (value) => value.toLocaleString('en-IN') }) => {
        const content = <><Icon size={20} /><span className="stat-value">{data ? format(data[key]) : '–'}</span><span className="stat-label">{label}</span></>;
        return to && (!permission || hasPermission(user, permission))
          ? <Link key={key} to={to} className="panel stat-card">{content}</Link>
          : <div key={key} className="panel stat-card">{content}</div>;
      })}
    </div>
  );
}
