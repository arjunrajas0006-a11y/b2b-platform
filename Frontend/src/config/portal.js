import { FileText, IndianRupee, PackageCheck, PackageX, Send, Truck, Wallet } from 'lucide-react';
import { formatMoney } from '../utils/format.js';

/** Cards on the customer and supplier home. Keys come from /dashboard/customer and /dashboard/supplier. */
export const portalCards = {
  customer: [
    { key: 'rfqs_quoted', label: 'Requests with offers to compare', to: '/rfqs?status=QUOTATIONS_RECEIVED', icon: FileText },
    { key: 'rfqs_waiting', label: 'Requests waiting for offers', to: '/rfqs?status=SENT_TO_SUPPLIERS', icon: Send },
    { key: 'orders_active', label: 'Orders in progress', to: '/orders', icon: Truck },
    { key: 'orders_dispatched', label: 'Deliveries on the way', to: '/orders?status=DISPATCHED', icon: PackageCheck },
    { key: 'orders_unsettled', label: 'Delivered, payment open', to: '/orders?status=DELIVERED', icon: IndianRupee },
    { key: 'order_value', label: 'Total ordered', icon: Wallet, format: formatMoney },
  ],
  supplier: [
    { key: 'enquiries_new', label: 'Enquiries to answer', to: '/rfqs', icon: FileText },
    { key: 'quotations_live', label: 'Quotations with customers', to: '/rfqs?status=QUOTATIONS_RECEIVED', icon: Send },
    { key: 'orders_sent', label: 'Orders to confirm', to: '/orders?status=SENT', icon: PackageCheck },
    { key: 'orders_active', label: 'Orders in progress', to: '/orders', icon: Truck },
    { key: 'listings_low', label: 'Products low on stock', to: '/listings', icon: PackageX },
    { key: 'order_value', label: 'Total sold', icon: Wallet, format: formatMoney },
  ],
};

const isWaiting = (b) => ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED'].includes(b.status);

/** The steps before the first trade. Each has done(businesses, figures); the first open one is highlighted. */
export function setupSteps(kind, businesses, figures) {
  const incomplete = businesses.find((b) => ['DRAFT', 'NEEDS_INFORMATION'].includes(b.status));
  const word = kind === 'customer' ? 'business' : 'company';
  const steps = [
    { title: `Add your ${word}`, text: 'Legal name, PAN, GSTIN and address.', done: businesses.length > 0, to: '/businesses/new', action: `Add ${word}` },
    { title: 'Upload documents and submit', text: 'PAN card, and the GST certificate if you have a GSTIN.', done: businesses.some(isWaiting), to: incomplete && `/businesses/${incomplete.id}`, action: 'Upload documents' },
    { title: 'Get verified', text: 'Our team checks your details. You get an email with the result.', done: businesses.some((b) => b.status === 'APPROVED') },
  ];
  return kind === 'customer'
    ? [...steps, { title: 'Request your first quote', text: 'Suppliers answer with price, delivery time and terms.', done: figures.rfqs > figures.rfqs_draft, to: '/rfqs/new', action: 'Request a quote' }]
    : [steps[0], { title: 'List your products', text: 'Price, stock and location. You can do this before you are verified.', done: figures.listings > 0, to: '/listings', action: 'Add products' }, ...steps.slice(1)];
}

