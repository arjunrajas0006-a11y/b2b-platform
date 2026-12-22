import { useState } from 'react';
import { History, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getErrorMessage } from '../api/client.js';
import DataTable, { EditButton } from '../components/DataTable.jsx';
import ErrorNotice from '../components/ErrorNotice.jsx';
import Modal from '../components/Modal.jsx';
import Pagination from '../components/Pagination.jsx';
import ResourceForm from '../components/ResourceForm.jsx';
import SearchForm from '../components/SearchForm.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { saveWithPhoto } from '../utils/images.js';

const columns = [
  { key: 'image_url', label: 'Photo', type: 'photo' }, { key: 'product', label: 'Product' }, { key: 'grade', label: 'Grade' }, { key: 'price', label: 'Price before GST', type: 'money' },
  { key: 'stock', label: 'Stock', type: 'quantity' }, { key: 'min_quantity', label: 'Minimum order', type: 'quantity' },
  { key: 'location', label: 'Location' }, { key: 'is_active', label: 'Active', type: 'boolean' },
];

export default function ListingsPage() {
  const toast = useToast();
  const [query, setQuery] = useState({ page: 1, search: '' });
  const [editing, setEditing] = useState(null);
  const [history, setHistory] = useState(null);
  const { data, meta, loading, error, reload } = useLoad('/listings', query);
  const products = useLoad('/catalogue/products');
  const businesses = useLoad('/businesses');
  const approved = businesses.data?.filter((b) => b.kind === 'supplier' && b.status === 'APPROVED') || [];

  const fields = [
    { name: 'business_id', label: 'Company', type: 'select', required: true, createOnly: true, defaultValue: approved[0]?.id, options: approved.map((b) => ({ value: b.id, label: b.legal_name })) },
    { name: 'product_id', label: 'Product', type: 'select', required: true, createOnly: true, options: (products.data || []).map((p) => ({ value: p.id, label: `${p.label} (${p.unit})` })) },
    { name: 'grade', label: 'Grade or size', type: 'text', maxLength: 120 },
    { name: 'price', label: 'Price per unit before GST (₹)', type: 'text', required: true, inputMode: 'decimal' },
    { name: 'min_quantity', label: 'Minimum order', type: 'text', required: true, inputMode: 'decimal' },
    { name: 'stock', label: 'Stock available now', type: 'text', required: true, inputMode: 'decimal' },
    { name: 'location', label: 'Stock location', type: 'text', required: true, maxLength: 100 },
    { name: 'image_url', label: 'Photo of your goods', type: 'photo', hint: 'Customers see it with your quotation. JPG, PNG or WEBP, up to 10 MB' },
    { name: 'is_active', label: 'Receive enquiries for this product', type: 'checkbox', editOnly: true },
  ];
  const save = async (values) => {
    const photoError = await saveWithPhoto('/listings', editing, values);
    setEditing(null);
    if (photoError) toast(`Saved, but without the photo. ${getErrorMessage(photoError)}`, 'error');
    else toast('Listing saved');
    await reload();
  };

  return (
    <div className="page-stack">
      <div className="page-title-row">
        <div><h1>Products & stock</h1><p>You receive an enquiry whenever a customer asks for a product you list. Stock goes down when you confirm an order.</p></div>
        {approved.length > 0 && <button className="primary-button" onClick={() => setEditing({})}><Plus size={17} /> Add product</button>}
      </div>
      {businesses.data && !approved.length && <div className="inline-alert warning-alert">Your company must be verified before you can list products. <Link to="/supplier">Go to my companies</Link></div>}
      <ErrorNotice message={error || products.error || businesses.error} onRetry={() => { reload(); products.reload(); businesses.reload(); }} />
      <section className="panel">
        <div className="table-toolbar"><SearchForm label="Search products" onSearch={(search) => setQuery({ page: 1, search })} /></div>
        <DataTable rows={data} columns={columns} loading={loading} emptyText="No products listed yet"
          actions={(row) => <span className="nowrap"><button className="icon-button" onClick={() => setHistory(row)} aria-label={`Stock history of ${row.product}`} title="Stock history"><History size={16} /></button><EditButton onClick={() => setEditing(row)} label={row.product} /></span>} />
        <Pagination meta={meta} onPage={(page) => setQuery((current) => ({ ...current, page }))} />
      </section>
      {editing && (
        <Modal title={editing.id ? `Edit ${editing.product}` : 'Add product'} onClose={() => setEditing(null)}>
          <ResourceForm fields={fields} record={editing.id ? editing : undefined} onSubmit={save} onCancel={() => setEditing(null)} submitLabel="Save" />
        </Modal>
      )}
      {history && <Modal title={`Stock history: ${history.product}`} onClose={() => setHistory(null)}><Movements listing={history} /></Modal>}
    </div>
  );
}

function Movements({ listing }) {
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useLoad(`/listings/${listing.id}/movements`, { page });
  if (error) return <ErrorNotice message={error} onRetry={reload} />;
  return (
    <>
      <DataTable loading={loading} rows={data?.map((row) => ({ ...row, unit: listing.unit }))} emptyText="No changes yet" columns={[
        { key: 'created_at', label: 'When', type: 'date' }, { key: 'reason', label: 'Reason' },
        { key: 'change', label: 'Change', type: 'quantity' }, { key: 'balance', label: 'Balance', type: 'quantity' },
      ]} />
      <Pagination meta={meta} onPage={setPage} />
    </>
  );
}
