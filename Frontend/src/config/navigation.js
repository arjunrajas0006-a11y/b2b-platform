import {
  Boxes, Building2, ClipboardCheck, FileText, IndianRupee, LayoutDashboard, Package, ScrollText, ShieldCheck, Truck, Users,
} from 'lucide-react';

export const navigation = [
  { label: 'Dashboard', path: '/customer', icon: LayoutDashboard, role: 'customer' },
  { label: 'Dashboard', path: '/supplier', icon: LayoutDashboard, role: 'supplier' },
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
  { label: 'Quote requests', path: '/rfqs', icon: FileText, permission: ['trade.buy', 'trade.view_all'] },
  { label: 'Enquiries', path: '/rfqs', icon: FileText, permission: 'trade.sell' },
  { label: 'Orders', path: '/orders', icon: Truck, permission: ['trade.buy', 'trade.sell', 'trade.view_all'] },
  { label: 'Products & stock', path: '/listings', icon: Boxes, permission: 'trade.sell' },
  { label: 'Add business', path: '/businesses/new', icon: Building2, permission: 'businesses.own' },
  { label: 'Payments', path: '/manage/payments', icon: IndianRupee, permission: 'payments.confirm' },
  { label: 'Catalogue', path: '/manage/products', icon: Package, permission: 'catalogue.manage' },
  { label: 'Verifications', path: '/manage/verifications', icon: ClipboardCheck, permission: 'businesses.view_all' },
  { label: 'Users', path: '/manage/users', icon: Users, permission: 'users.view' },
  { label: 'Roles & permissions', path: '/manage/roles', icon: ShieldCheck, permission: 'users.view' },
  { label: 'Audit log', path: '/manage/audit-logs', icon: ScrollText, permission: 'audit.view' },
];

/** `permission` may be a list, of which one is enough. */
export function hasPermission(user, permission) {
  return [permission].flat().some((code) => user?.permissions?.includes(code));
}

export function canSee(item, user) {
  if (item.role && !user?.roles?.includes(item.role)) return false;
  return !item.permission || hasPermission(user, item.permission);
}

export function homePath(user) {
  if (hasPermission(user, 'dashboard.view')) return '/dashboard';
  if (user?.roles?.includes('customer')) return '/customer';
  if (user?.roles?.includes('supplier')) return '/supplier';
  return '/profile';
}

export function portalName(user) {
  if (user?.roles?.includes('customer')) return 'Customer portal';
  if (user?.roles?.includes('supplier')) return 'Supplier portal';
  return 'Admin portal';
}
