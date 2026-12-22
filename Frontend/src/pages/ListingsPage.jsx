import { useState } from 'react';
import { Boxes, History, Plus, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, getErrorMessage } from '../api/client.js';
import DataTable, { EditButton } from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorNotice from '../components/ErrorNotice.jsx';
import ListPanel from '../components/ListPanel.jsx';
import Modal from '../components/Modal.jsx';
import Pagination from '../components/Pagination.jsx';
import ReportTools from '../components/ReportTools.jsx';
import ResourceForm from '../components/ResourceForm.jsx';
import { MAX_UPLOAD_MB } from '../config/app.js';
import { useToast } from '../context/ToastContext.jsx';
import { useAction } from '../hooks/useAction.js';
import { useList } from '../hooks/useList.js';
import { useLoad } from '../hooks/useLoad.js';
import { fetchAllRows } from '../utils/exporting.js';
import { saveWithPhoto } from '../utils/images.js';
import SplitTitle from '../components/effects/SplitTitle.jsx';

const columns = [
  { key: 'image_url', label: 'Photo', type: 'photo' }, { key: 'product', label: 'Product' }, { key: 'grade', label: 'Grade' }, { key: 'price', label: 'Price before GST', type: 'money' },
  { key: 'stock', label: 'Stock', type: 'quantity' }, { key: 'min_quantity', label: 'Minimum order', type: 'quantity' },
  { key: 'location', label: 'Location' }, { key: 'is_active', label: 'Active', type: 'boolean' },
];

export default function ListingsPage() {
  const toast = useToast();
  const [editing, setEditing] = useState(null);
  const [history, setHistory] = useState(null);
  const list = useList('/listings');
  const { busy, run } = useAction(list.reload);
  const products = useLoad('/catalogue/products');
  const businesses = useLoad('/businesses');
  const companies = businesses.data?.filter((b) => b.kind === 'supplier' && b.status !== 'REJECTED') || [];
  const isVerified = companies.some((b) => b.status === 'APPROVED');

  const fields = [
    { name: 'business_id', label: 'Company', type: 'select', required: true, createOnly: true, defaultValue: companies[0]?.id, options: companies.map((b) => ({ value: b.id, label: b.legal_name })) },
    { name: 'product_id', label: 'Product', type: 'select', required: true, createOnly: true, options: (products.data || []).map((p) => ({ value: p.id, label: `${p.label} (${p.unit})` })) },
    { name: 'grade', label: 'Grade or size', type: 'text', maxLength: 120 },
    { name: 'price', label: 'Price per unit before GST (₹)', type: 'text', required: true, inputMode: 'decimal' },
    { name: 'min_quantity', label: 'Minimum order', type: 'text', required: true, inputMode: 'decimal' },
    { name: 'stock', label: 'Stock available now', type: 'text', required: true, inputMode: 'decimal' },
    { name: 'location', label: 'Stock location', type: 'text', required: true, maxLength: 100 },
    { name: 'image_url', label: 'Photo of your goods', type: 'photo', hint: `Customers see it with your quotation. JPG, PNG or WEBP, up to ${MAX_UPLOAD_MB} MB` },
    { name: 'is_active', label: 'Receive enquiries for this product', type: 'checkbox', editOnly: true },
  ];
  const save = async (values) => {
    const photoError = await saveWithPhoto('/listings', editing, values);
    setEditing(null);
    if (photoError) toast(`Saved, but without the photo. ${getErrorMessage(photoError)}`, 'error');
    else toast('Listing saved');
    await list.reload();
  };

  return (
    <div className="page-stack">
      <div className="page-title-row">
        <div><SplitTitle>Products & stock</SplitTitle><p>You receive an enquiry whenever a customer asks for a product you list. Stock goes down when you confirm an order.</p></div>
        {companies.length > 0 && <button className="primary-button" onClick={() => setEditing({})} disabled={!products.data}><Plus size={17} /> Add product</button>}
      </div>
      {companies.length > 0 && !isVerified && (
        <div className="inline-alert warning-alert">You can add products now. Customers see them after your company is verified. <Link to="/supplier">See what is missing</Link></div>
      )}
      <ErrorNotice message={products.error || businesses.error} onRetry={() => { products.reload(); businesses.reload(); }} />
      <ListPanel list={list} title="Products and stock" columns={columns} searchLabel="Search products"
        empty={companies.length || !businesses.data
          ? <EmptyState icon={Boxes} title="No products listed yet" text="Use “Add product” to enter your price, stock and location. Matching requests from customers then reach you." />
          : <EmptyState icon={Boxes} title="Add your company first" text="Products belong to a company, so start with your company details." to="/businesses/new" action="Add company" />}
        actions={(row) => (
          <span className="row-buttons">
            <button className="icon-button" onClick={() => setHistory(row)} aria-label={`Stock history of ${row.product}`} title="Stock history"><History size={16} /></button>
            <EditButton onClick={() => setEditing(row)} label={row.product} />
            <button className="icon-button danger" disabled={busy} aria-label={`Delete ${row.product}`} title="Delete"
              onClick={() => run(`Delete ${row.product} ${row.grade}?`, () => api.delete(`/listings/${row.id}`))}><Trash2 size={16} /></button>
          </span>
        )} />
      {editing && (
        <Modal title={editing.id ? `Edit ${editing.product}` : 'Add product'} onClose={() => setEditing(null)}>
          <ResourceForm fields={fields} record={editing.id ? editing : undefined} onSubmit={save} onCancel={() => setEditing(null)} submitLabel="Save" />
        </Modal>
      )}
      {history && <Modal title={`Stock history: ${history.product}`} onClose={() => setHistory(null)}><Movements listing={history} /></Modal>}
    </div>
  );
}

const movementColumns = [
  { key: 'created_at', label: 'When', type: 'date' }, { key: 'reason', label: 'Reason' },
  { key: 'change', label: 'Change', type: 'quantity' }, { key: 'balance', label: 'Balance', type: 'quantity' },
];

function Movements({ listing }) {
  const [query, setQuery] = useState({ page: 1, per_page: 10 });
  const path = `/listings/${listing.id}/movements`;
  const { data, meta, loading, error, reload } = useLoad(path, query);
  const withUnit = (rows) => rows?.map((row) => ({ ...row, unit: listing.unit }));
  if (error) return <ErrorNotice message={error} onRetry={reload} />;
  return (
    <>
      <div className="table-toolbar">
        <ReportTools onRefresh={reload} loading={loading} disabled={!meta?.total}
          report={async () => ({ title: `Stock history ${listing.product}`, tables: [{ columns: movementColumns, rows: withUnit(await fetchAllRows(path)) }] })} />
      </div>
      <DataTable loading={loading} rows={withUnit(data)} emptyText="No changes yet" columns={movementColumns} />
      <Pagination meta={meta} onPage={(page) => setQuery((q) => ({ ...q, page }))} onPageSize={(per_page) => setQuery({ page: 1, per_page })} />
    </>
  );
}
