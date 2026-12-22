import { categories } from './materials.js';
import { hasPermission } from './navigation.js';

const text = (name, label, extra = {}) => ({ name, label, type: 'text', ...extra });

const ROLE_OPTIONS = [
  { value: 'customer', label: 'Customer' },
  { value: 'supplier', label: 'Supplier' },
  { value: 'operations', label: 'Operations' },
  { value: 'admin', label: 'Admin', privileged: true },
  { value: 'super_admin', label: 'Super admin', privileged: true },
];
const isPrivileged = (row) => ROLE_OPTIONS.some((o) => o.privileged && row.roles.includes(o.value));

/** Pages rendered by ResourcePage: a searchable table, with optional add and edit forms. */
export const resources = {
  users: {
    title: 'Users', singular: 'user', endpoint: '/manage/users',
    description: 'Customer, supplier and staff accounts. Deactivating an account signs it out immediately.',
    managePermission: 'users.manage',
    canEditRow: (row, user) => !isPrivileged(row) || hasPermission(user, 'admins.manage'),
    fields: (user) => [
      text('name', 'Name', { required: true }),
      text('email', 'Email', { type: 'email', required: true, createOnly: true }),
      text('mobile', 'Mobile number', { type: 'tel' }),
      text('password', 'Temporary password', {
        type: 'password', required: true, createOnly: true, minLength: 10, autoComplete: 'new-password',
        hint: 'At least 10 characters. Ask the user to change it after logging in.',
      }),
      {
        name: 'role', label: 'Role', type: 'select', required: true,
        options: ROLE_OPTIONS.filter((option) => !option.privileged || hasPermission(user, 'admins.manage')),
      },
      { name: 'is_active', label: 'Account is active', type: 'checkbox', editOnly: true },
    ],
    columns: [
      { key: 'name', label: 'Name' }, { key: 'email', label: 'Email' }, { key: 'mobile', label: 'Mobile' },
      { key: 'role', label: 'Role', type: 'label' }, { key: 'is_active', label: 'Active', type: 'boolean' },
      { key: 'created_at', label: 'Created', type: 'date' },
    ],
  },
  products: {
    title: 'Catalogue', singular: 'product', endpoint: '/catalogue/manage/products',
    description: 'What customers can request and suppliers can list. Use the same group names as the public site.',
    managePermission: 'catalogue.manage',
    canEditRow: () => true,
    canDelete: true,
    fields: () => [
      { name: 'category', label: 'Category', type: 'select', required: true, options: categories.map((c) => ({ value: c.slug, label: c.name })) },
      text('group_name', 'Group', { required: true, maxLength: 80, placeholder: 'Long steel' }),
      text('name', 'Name', { required: true, maxLength: 120, placeholder: 'TMT bars' }),
      { name: 'unit', label: 'Unit', type: 'select', required: true, options: ['MT', 'KG', 'Litre', 'Piece', 'Pair', 'Metre'].map((v) => ({ value: v, label: v })) },
      { name: 'specification', label: 'Specification', type: 'textarea', maxLength: 2000 },
      { name: 'image_url', label: 'Photo', type: 'photo' },
      { name: 'is_active', label: 'Available on the platform', type: 'checkbox', editOnly: true },
    ],
    columns: [
      { key: 'image_url', label: 'Photo', type: 'photo' }, { key: 'category_name', label: 'Category' }, { key: 'group_name', label: 'Group' }, { key: 'name', label: 'Name' },
      { key: 'unit', label: 'Unit' }, { key: 'is_active', label: 'Active', type: 'boolean' },
    ],
  },
  'audit-logs': {
    title: 'Audit log', singular: 'entry', endpoint: '/manage/audit-logs',
    description: 'Every important change, who made it and from where. Entries cannot be edited.',
    columns: [
      { key: 'created_at', label: 'When', type: 'date' }, { key: 'actor', label: 'Who' },
      { key: 'action', label: 'Action' }, { key: 'entity', label: 'Record' },
      { key: 'details', label: 'Details', type: 'details' }, { key: 'ip_address', label: 'IP address' },
    ],
  },
};

const BUSINESS_TYPES = ['Proprietorship', 'Partnership', 'LLP', 'Private Limited', 'Public Limited', 'Other'];

export const businessFields = [
  text('legal_name', 'Legal name', { required: true, maxLength: 200, hint: 'Exactly as on your PAN or GST certificate' }),
  text('trade_name', 'Trade name', { maxLength: 200 }),
  { name: 'business_type', label: 'Business type', type: 'select', required: true, options: BUSINESS_TYPES.map((v) => ({ value: v, label: v })) },
  text('registration_number', 'Registration number (CIN/LLPIN)', { maxLength: 40 }),
  text('pan', 'PAN', { required: true, maxLength: 10, uppercase: true, placeholder: 'ABCDE1234F' }),
  text('gstin', 'GSTIN', { maxLength: 15, uppercase: true, hint: 'Leave empty if the business is not registered for GST' }),
  text('contact_email', 'Business email', { type: 'email', required: true }),
  text('contact_mobile', 'Business mobile', { type: 'tel', required: true }),
  text('address_line1', 'Address', { required: true, maxLength: 200 }),
  text('address_line2', 'Address line 2', { maxLength: 200 }),
  text('city', 'City', { required: true, maxLength: 100 }),
  text('state', 'State', { required: true, maxLength: 100 }),
  text('pincode', 'PIN code', { required: true, maxLength: 6, inputMode: 'numeric' }),
];

export const documentTypes = [
  { value: 'pan_card', label: 'PAN card' },
  { value: 'gst_certificate', label: 'GST certificate' },
  { value: 'incorporation_certificate', label: 'Incorporation certificate' },
  { value: 'address_proof', label: 'Address proof' },
  { value: 'cancelled_cheque', label: 'Cancelled cheque' },
  { value: 'other', label: 'Other document' },
];

const options = (map) => Object.entries(map).map(([value, label]) => ({ value, label }));

export const paymentTerms = options({
  advance: '100% advance', on_delivery: 'On delivery', net_15: '15 days after invoice', net_30: '30 days after invoice', net_45: '45 days after invoice',
});
export const gstRates = ['0', '3', '5', '12', '18', '28', '40'].map((value) => ({ value, label: `${value}%` }));
export const orderDocumentTypes = options({
  invoice: 'Invoice', lorry_receipt: 'Lorry receipt / e-way bill', test_certificate: 'Test certificate', delivery_proof: 'Proof of delivery',
});

const note = (label) => ({ name: 'note', label, type: 'textarea', required: true, maxLength: 1000 });

/** Buttons on the order page. The backend says which are possible now; `fields` opens a form first. */
export const orderActions = {
  confirm: { label: 'Confirm order', primary: true, done: 'Order confirmed' },
  start: { label: 'Start preparing', primary: true, done: 'Marked as in preparation' },
  dispatch: {
    label: 'Dispatch goods', primary: true, done: 'Goods dispatched',
    fields: () => [
      text('carrier', 'Transporter', { required: true, maxLength: 120 }),
      text('vehicle_number', 'Vehicle number', { maxLength: 20, uppercase: true }),
      text('tracking_number', 'Tracking or LR number', { maxLength: 60 }),
    ],
  },
  track: {
    label: 'Update shipment', primary: true, done: 'Shipment updated',
    fields: () => [
      { name: 'status', label: 'Status', type: 'select', required: true, options: options({ IN_TRANSIT: 'In transit', OUT_FOR_DELIVERY: 'Out for delivery', DELAYED: 'Delayed' }) },
      text('note', 'Location or note', { required: true, maxLength: 300 }),
    ],
  },
  deliver: {
    label: 'Confirm delivery', primary: true, done: 'Delivery confirmed',
    fields: () => [
      text('received_by', 'Received by', { required: true, maxLength: 150 }),
      text('note', 'Note on condition or shortage', { maxLength: 1000 }),
    ],
  },
  invoice: {
    label: 'Add invoice', done: 'Invoice added',
    fields: (_order, today) => [
      text('number', 'Invoice number', { required: true, maxLength: 40 }),
      text('issued_on', 'Invoice date', { type: 'date', required: true, defaultValue: today }),
    ],
  },
  pay: {
    label: 'Report a payment', path: 'payments', done: 'Payment reported. We will confirm it shortly.',
    fields: (order, today) => [
      text('amount', 'Amount (₹)', { required: true, inputMode: 'decimal', defaultValue: order.unclaimed }),
      { name: 'method', label: 'Method', type: 'select', required: true, options: options({ bank_transfer: 'Bank transfer (NEFT/RTGS/IMPS)', upi: 'UPI', cheque: 'Cheque' }) },
      text('reference', 'Reference number (UTR)', { required: true, maxLength: 60 }),
      text('paid_on', 'Payment date', { type: 'date', required: true, defaultValue: today }),
    ],
  },
  reject: { label: 'Decline order', danger: true, done: 'Order declined', fields: () => [note('Reason, shown to the customer')] },
  cancel: { label: 'Cancel order', danger: true, done: 'Order cancelled', fields: () => [note('Reason, shown to the other side')] },
};
