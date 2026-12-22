import { Boxes, FilePlus2, FileText, Truck } from 'lucide-react';

/** Shortcuts on the portal home, in the order the work happens. */
export const portalSteps = {
  customer: [
    { title: 'Request a quote', text: 'Say what you need, how much and where.', to: '/rfqs/new', icon: FilePlus2 },
    { title: 'Compare quotations', text: 'Compare price, delivery and terms, negotiate, then accept one.', to: '/rfqs', icon: FileText },
    { title: 'Follow your orders', text: 'Track the goods, confirm delivery and report payments.', to: '/orders', icon: Truck },
  ],
  supplier: [
    { title: 'List products', text: 'Add your prices and stock to receive enquiries.', to: '/listings', icon: Boxes },
    { title: 'Answer enquiries', text: 'Send quotations and negotiate with customers.', to: '/rfqs', icon: FileText },
    { title: 'Fulfil orders', text: 'Confirm, dispatch, invoice and follow the payment.', to: '/orders', icon: Truck },
  ],
};
