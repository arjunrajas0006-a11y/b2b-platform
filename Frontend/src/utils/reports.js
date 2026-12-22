import { businessFacts } from '../components/BusinessSummary.jsx';
import { formatDay, titleCase } from './format.js';

/** One order as a printable purchase order. */
export function orderReport(order) {
  const party = ({ name, gstin, email, mobile }) => [name, gstin && `GSTIN ${gstin}`, email, mobile].filter(Boolean).join(', ');
  const sum = (label, amount) => ({ label, amount });
  return {
    title: `Purchase order ${order.number}`,
    facts: [
      ['Buyer', party(order.contacts.customer)], ['Supplier', party(order.contacts.supplier)], ['Deliver to', order.delivery_address],
      ['Expected by', formatDay(order.expected_on)], ['Payment terms', order.payment_terms_label],
      ...(order.invoice ? [['Invoice', `${order.invoice.number}, ${formatDay(order.invoice.issued_on)}`]] : []),
      ...(order.delivered_on ? [['Delivered', `${formatDay(order.delivered_on)}, received by ${order.received_by}`]] : []),
    ],
    tables: [
      { heading: 'Products', rows: order.items.map((item) => ({ ...item, gst: `${item.gst_rate}%` })), columns: [
        { key: 'description', label: 'Product' }, { key: 'quantity', label: 'Quantity', type: 'quantity' }, { key: 'price', label: 'Price', type: 'money' },
        { key: 'amount', label: 'Amount', type: 'money' }, { key: 'gst', label: 'GST rate' }, { key: 'tax', label: 'GST', type: 'money' },
      ] },
      { heading: 'Totals', columns: [{ key: 'label', label: 'Total' }, { key: 'amount', label: 'Amount', type: 'money' }], rows: [
        sum('Goods before GST', order.subtotal), sum('GST', order.tax), sum('Freight', order.freight), sum('Order total', order.total), sum('Paid and confirmed', order.paid),
      ] },
      ...(order.payments.length ? [{ heading: 'Payments', rows: order.payments, columns: [
        { key: 'paid_on', label: 'Date', type: 'day' }, { key: 'amount', label: 'Amount', type: 'money' }, { key: 'reference', label: 'Reference' }, { key: 'status', label: 'Status', type: 'status' },
      ] }] : []),
    ],
  };
}

/** A quote request with the offers this user may see. */
export function rfqReport(rfq) {
  const offers = rfq.quotations || (rfq.quotation ? [{ ...rfq.quotation, supplier: rfq.supplier }] : []);
  return {
    title: `Quote request ${rfq.number}`,
    facts: [
      [rfq.business ? 'Business' : 'Received by', rfq.business || rfq.supplier],
      ['Deliver to', [rfq.delivery_address, rfq.delivery_city, rfq.delivery_state, rfq.delivery_pincode].filter(Boolean).join(', ')],
      ['Last day for quotations', formatDay(rfq.closes_on)], ['Goods needed by', formatDay(rfq.required_by)],
      ['Preferred payment terms', rfq.payment_terms_label], ...(rfq.note ? [['Note', rfq.note]] : []),
    ],
    tables: [
      { heading: 'Products', rows: rfq.items, columns: [{ key: 'product', label: 'Product' }, { key: 'grade', label: 'Grade or size' }, { key: 'quantity', label: 'Quantity', type: 'quantity' }] },
      ...(offers.length ? [{ heading: 'Quotations', rows: offers, columns: [
        { key: 'supplier', label: 'Supplier' }, { key: 'subtotal', label: 'Goods', type: 'money' }, { key: 'tax', label: 'GST', type: 'money' }, { key: 'freight', label: 'Freight', type: 'money' },
        { key: 'total', label: 'Total', type: 'money' }, { key: 'delivery_days', label: 'Days' }, { key: 'payment_terms_label', label: 'Payment terms' },
        { key: 'valid_until', label: 'Valid until', type: 'day' }, { key: 'status', label: 'Status', type: 'status' },
      ] }] : []),
    ],
  };
}

/** A business with its documents and the decisions made about it. */
export function businessReport(business) {
  return {
    title: business.legal_name,
    facts: [['Status', titleCase(business.status)], ...businessFacts(business)],
    tables: [
      { heading: 'Documents', rows: business.documents, columns: [{ key: 'type_label', label: 'Type' }, { key: 'file_name', label: 'File' }] },
      { heading: 'History', rows: business.events, columns: [{ key: 'created_at', label: 'Date', type: 'date' }, { key: 'to_status', label: 'Status', type: 'status' }, { key: 'note', label: 'Note' }] },
    ],
  };
}
