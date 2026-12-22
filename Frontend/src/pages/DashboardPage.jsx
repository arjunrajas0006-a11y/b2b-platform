import {
  Building2, CheckCircle2, ClipboardCheck, Clock, FileText, IndianRupee, PackageCheck, Percent, SearchX, Store, Truck, Users, Wallet,
} from 'lucide-react';
import ErrorNotice from '../components/ErrorNotice.jsx';
import ReportTools from '../components/ReportTools.jsx';
import StatCards from '../components/StatCards.jsx';
import { hasPermission } from '../config/navigation.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { formatMoney } from '../utils/format.js';
import SplitTitle from '../components/effects/SplitTitle.jsx';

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
  const { data, loading, error, reload } = useLoad('/dashboard/summary');
  const trade = useLoad(seesTrade ? '/dashboard/trade' : null);
  const report = () => {
    const columns = [{ key: 'label', label: 'Figure' }, { key: 'value', label: 'Value' }];
    const rows = (list, figures) => list.map(({ key, label, format = String }) => ({ label, value: format(figures[key]) }));
    return { title: 'Dashboard', tables: [
      ...(trade.data ? [{ heading: 'Trade', columns, rows: rows(tradeCards, trade.data) }] : []),
      { heading: 'Businesses and accounts', columns, rows: rows(cards, data) },
    ] };
  };
  return (
    <div className="page-stack">
      <div className="page-title-row"><div><SplitTitle>Dashboard</SplitTitle></div><ReportTools onRefresh={() => { reload(); trade.reload(); }} loading={loading || trade.loading} report={report} disabled={!data} /></div>
      <ErrorNotice message={error || trade.error} onRetry={() => { reload(); trade.reload(); }} />
      {seesTrade && <><h2>Trade</h2><StatCards cards={tradeCards} data={trade.data} /></>}
      <h2>Businesses and accounts</h2>
      <StatCards cards={cards} data={data} />
      <p className="muted">Business totals include drafts that are not submitted yet.</p>
    </div>
  );
}
