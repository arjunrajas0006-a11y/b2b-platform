import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, getErrorMessage, getFieldErrors, unwrap } from '../api/client.js';
import ErrorNotice from '../components/ErrorNotice.jsx';
import FormField from '../components/FormField.jsx';
import Spinner from '../components/Spinner.jsx';
import { paymentTerms } from '../config/resources.js';
import { useLoad } from '../hooks/useLoad.js';
import { dayFromNow } from '../utils/format.js';

let nextKey = 1;
const newItem = (values) => ({ key: nextKey++, product_id: '', grade: '', quantity: '', ...values });

const deliveryOf = (business) => ({
  delivery_address: [business.address_line1, business.address_line2].filter(Boolean).join(', '),
  delivery_city: business.city, delivery_state: business.state, delivery_pincode: business.pincode,
});

const fields = [
  { name: 'delivery_address', label: 'Delivery address', type: 'text', required: true, maxLength: 300 },
  { name: 'delivery_city', label: 'City', type: 'text', required: true, maxLength: 100 },
  { name: 'delivery_state', label: 'State', type: 'text', required: true, maxLength: 100 },
  { name: 'delivery_pincode', label: 'PIN code', type: 'text', required: true, maxLength: 6, inputMode: 'numeric' },
  { name: 'closes_on', label: 'Last day for quotations', type: 'date', required: true },
  { name: 'required_by', label: 'Goods needed by', type: 'date', required: true },
  { name: 'payment_terms', label: 'Preferred payment terms', type: 'select', required: true, options: paymentTerms },
  { name: 'note', label: 'Note for suppliers', type: 'textarea', maxLength: 2000, hint: 'For example size, make or unloading needs. Do not include your company name.' },
];

export default function RfqFormPage() {
  const { id } = useParams();
  const businesses = useLoad('/businesses');
  const products = useLoad('/catalogue/products');
  const rfq = useLoad(id ? `/rfqs/${id}` : null);
  const error = businesses.error || products.error || rfq.error;

  if (error) return <ErrorNotice message={error} onRetry={() => { businesses.reload(); products.reload(); rfq.reload(); }} />;
  if (!businesses.data || !products.data || (id && !rfq.data)) return <Spinner />;
  if (id && !rfq.data.can_edit) return <Navigate to={`/rfqs/${id}`} replace />;

  const approved = businesses.data.filter((business) => business.kind === 'customer' && business.status === 'APPROVED');
  if (!approved.length) {
    return (
      <section className="panel empty-state">
        <h2>Your business must be verified first</h2>
        <p>Add your business and submit its documents. You can request quotations as soon as it is approved.</p>
        <p><Link className="primary-button" to="/customer">Go to my businesses</Link></p>
      </section>
    );
  }
  return <RfqForm key={id || 'new'} businesses={approved} products={products.data} rfq={id ? rfq.data : null} />;
}

function RfqForm({ businesses, products, rfq }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [values, setValues] = useState(() => (rfq
    ? Object.fromEntries(['business_id', ...fields.map((f) => f.name)].map((name) => [name, rfq[name] ?? '']))
    : { business_id: businesses[0].id, ...deliveryOf(businesses[0]), closes_on: dayFromNow(5), required_by: dayFromNow(20), payment_terms: 'on_delivery', note: '' }));
  const [items, setItems] = useState(() => (rfq
    ? rfq.items.map(({ product_id, grade, quantity }) => newItem({ product_id, grade, quantity: String(Number(quantity)) }))
    : [newItem({ product_id: products.find((p) => String(p.id) === params.get('product'))?.id ?? '' })]));
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (name, value) => setValues((current) => ({
    ...current, [name]: value,
    ...(name === 'business_id' ? deliveryOf(businesses.find((b) => String(b.id) === String(value))) : {}),
  }));
  const setItem = (key, name, value) => setItems((current) => current.map((item) => (item.key === key ? { ...item, [name]: value } : item)));

  const save = async (event) => {
    event.preventDefault();
    const submit = event.nativeEvent.submitter?.value !== 'draft';
    setSaving(true); setMessage(''); setErrors({});
    const body = { ...values, submit, items: items.map(({ product_id, grade, quantity }) => ({ product_id, grade, quantity })) };
    try {
      const saved = unwrap(await (rfq ? api.put(`/rfqs/${rfq.id}`, body) : api.post('/rfqs', body)));
      navigate(`/rfqs/${saved.id}`, { replace: true });
    } catch (error) {
      setErrors(getFieldErrors(error)); setMessage(getErrorMessage(error)); setSaving(false);
    }
  };

  const productOptions = products.map((p) => ({ value: p.id, label: p.label }));
  return (
    <form className="page-stack form-page" onSubmit={save}>
      <div className="page-title-row"><div><h1>{rfq ? `Edit ${rfq.number}` : 'Request a quote'}</h1><p>Verified suppliers of these products receive your request. Your company name stays hidden until you place an order.</p></div></div>
      <ErrorNotice message={message} />
      <section className="panel panel-body">
        <h2>Products</h2>
        {errors.items && <p className="field-error">{errors.items}</p>}
        {items.map((item, index) => {
          const unit = products.find((p) => String(p.id) === String(item.product_id))?.unit;
          const field = (name, definition) => (
            <FormField field={{ name: `${name}-${item.key}`, type: 'text', ...definition }} value={item[name]} error={errors[`items.${index}.${name}`]}
              onChange={(value) => setItem(item.key, name, value)} disabled={saving} />
          );
          return (
            <div key={item.key} className="item-row">
              {field('product_id', { label: 'Product', type: 'select', required: true, options: productOptions })}
              {field('grade', { label: 'Grade or size', maxLength: 120 })}
              {field('quantity', { label: unit ? `Quantity (${unit})` : 'Quantity', required: true, inputMode: 'decimal' })}
              <button type="button" className="icon-button danger" disabled={saving || items.length === 1} aria-label={`Remove product ${index + 1}`} title="Remove"
                onClick={() => setItems((current) => current.filter((other) => other.key !== item.key))}><Trash2 size={17} /></button>
            </div>
          );
        })}
        {items.length < 20 && <button type="button" className="secondary-button" onClick={() => setItems((current) => [...current, newItem()])} disabled={saving}><Plus size={16} /> Add another product</button>}
      </section>
      <section className="panel panel-body">
        <h2>Delivery and terms</h2>
        <div className="form-grid">
          {businesses.length > 1 && !rfq && (
            <FormField field={{ name: 'business_id', label: 'Buying business', type: 'select', required: true, options: businesses.map((b) => ({ value: b.id, label: b.legal_name })) }}
              value={values.business_id} error={errors.business_id} onChange={(value) => set('business_id', value)} disabled={saving} />
          )}
          {fields.map((field) => <FormField key={field.name} field={field} value={values[field.name]} error={errors[field.name]} onChange={(value) => set(field.name, value)} disabled={saving} />)}
        </div>
      </section>
      <div className="form-actions">
        <button className="primary-button form-first" value="send" disabled={saving}>{saving ? 'Saving…' : 'Send to suppliers'}</button>
        <button className="secondary-button" value="draft" disabled={saving}>Save as draft</button>
      </div>
    </form>
  );
}
