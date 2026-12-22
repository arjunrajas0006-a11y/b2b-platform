import { titleCase } from '../utils/format.js';
import { hasPermission } from './navigation.js';

/** Which side of a trade the user is on. */
export function tradeSide(user) {
  return hasPermission(user, 'trade.buy') ? 'customer' : hasPermission(user, 'trade.sell') ? 'supplier' : 'staff';
}

const statuses = {
  rfqs: ['DRAFT', 'OPEN', 'SENT_TO_SUPPLIERS', 'QUOTATIONS_RECEIVED', 'CLOSED', 'EXPIRED', 'CANCELLED'],
  orders: ['SENT', 'SUPPLIER_CONFIRMED', 'IN_FULFILMENT', 'DISPATCHED', 'DELIVERED', 'CLOSED', 'CANCELLED'],
};

export function statusTabs(type, side) {
  return statuses[type].filter((status) => side === 'customer' || !['DRAFT'].includes(status)).map((status) => [status, titleCase(status)]);
}

export function tradeColumns(type, side) {
  if (type === 'orders') {
    return [
      { key: 'number', label: 'Number' }, { key: 'summary', label: 'Products' }, { key: 'party', label: side === 'customer' ? 'Supplier' : 'Customer' },
      { key: 'total', label: 'Total', type: 'money' }, { key: 'expected_on', label: 'Expected', type: 'day' }, { key: 'status', label: 'Status', type: 'status' },
    ];
  }
  return [
    { key: 'number', label: 'Number' }, { key: 'summary', label: 'Products' },
    { key: 'party', label: side === 'supplier' ? 'Received by' : 'Business' }, { key: 'place', label: 'Deliver to' },
    { key: 'closes_on', label: 'Quote by', type: 'day' }, { key: 'status', label: 'Status', type: 'status' },
    side === 'supplier' ? { key: 'quotation_status', label: 'Your quotation', type: 'status' } : { key: 'quotation_count', label: 'Quotations' },
  ];
}

export function tradeLink(type, row) {
  return type === 'orders' ? `/orders/${row.id}` : `/rfqs/${row.rfq_id}${row.business_id ? `?business_id=${row.business_id}` : ''}`;
}

const orderTasks = {
  supplier: { SENT: 'Confirm', SUPPLIER_CONFIRMED: 'Prepare', IN_FULFILMENT: 'Dispatch', DISPATCHED: 'Update' },
  customer: { DISPATCHED: 'Confirm delivery' },
};

/** What this user should do next with the row, or undefined. */
export function nextTask(type, side, row) {
  if (type === 'orders') return orderTasks[side]?.[row.status];
  if (side === 'customer' && row.status === 'QUOTATIONS_RECEIVED') return 'Compare offers';
  if (side === 'supplier' && row.is_quotable) {
    if (!row.quotation_status) return 'Send quotation';
    if (['SUBMITTED', 'UNDER_NEGOTIATION'].includes(row.quotation_status)) return 'Edit quotation';
  }
  return undefined;
}
