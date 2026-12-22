import { useState } from 'react';
import { api, getErrorMessage, getFieldErrors, unwrap } from '../api/client.js';
import { gstRates, paymentTerms } from '../config/resources.js';
import { dayFromNow, formatQuantity } from '../utils/format.js';
import ErrorNotice from './ErrorNotice.jsx';
import FormField from './FormField.jsx';

const termFields = [
  { name: 'freight', label: 'Freight including GST (₹)', type: 'text', required: true, inputMode: 'decimal', hint: 'Enter 0 if delivery is included' },
  { name: 'delivery_days', label: 'Delivery time in days', type: 'text', required: true, inputMode: 'numeric' },
  { name: 'valid_until', label: 'Offer valid until', type: 'date', required: true },
  { name: 'payment_terms', label: 'Payment terms', type: 'select', required: true, options: paymentTerms },
  { name: 'note', label: 'Note for the customer', type: 'textarea', maxLength: 2000 },
];

/** A supplier's first offer or a revision. Prices start from the supplier's own listings. */
export default function QuotationForm({ rfq, onSaved }) {
  const { quotation, listings } = rfq;
  const [terms, setTerms] = useState(() => Object.fromEntries(termFields.map(({ name }) => [name, quotation?.[name] ?? {
    freight: '0', delivery_days: '7', valid_until: dayFromNow(15), payment_terms: rfq.payment_terms, note: '',
  }[name]])));
  const [lines, setLines] = useState(() => rfq.items.map((item) => {
    const old = quotation?.items.find((line) => line.rfq_item_id === item.id);
    const listing = listings.find((l) => l.product_id === item.product_id && l.grade.toLowerCase() === item.grade.toLowerCase())
      || listings.find((l) => l.product_id === item.product_id);
    return { rfq_item_id: item.id, price: old?.price ?? listing?.price ?? '', gst_rate: old?.gst_rate ?? '18', listing_id: (old ? old.listing_id : listing?.id) ?? 'none' };
  }));
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const setLine = (id, name, value) => setLines((current) => current.map((line) => (line.rfq_item_id === id ? { ...line, [name]: value } : line)));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true); setErrors({}); setMessage('');
    try {
      const items = lines.map((line) => ({ ...line, listing_id: line.listing_id === 'none' ? null : line.listing_id }));
      onSaved(unwrap(await api.put(`/rfqs/${rfq.id}/quotation?business_id=${rfq.supplier_id}`, { ...terms, items })));
    } catch (error) { setErrors(getFieldErrors(error)); setMessage(getErrorMessage(error)); }
    finally { setSaving(false); }
  };

  return (
    <form className="panel panel-body" onSubmit={submit}>
      <h2>{quotation ? 'Revise your quotation' : 'Your quotation'}</h2>
      <ErrorNotice message={message} />
      {rfq.items.map((item, index) => {
        const field = (name, definition) => (
          <FormField field={{ name: `${name}-${item.id}`, type: 'text', required: true, ...definition }} value={lines[index][name]} error={errors[`items.${item.id}.${name}`]}
            onChange={(value) => setLine(item.id, name, value)} disabled={saving} />
        );
        return (
          <fieldset key={item.id} className="quote-line">
            <legend>{item.product} {item.grade} · {formatQuantity(item.quantity, item.unit)}</legend>
            <div className="form-grid three">
              {field('price', { label: `Price per ${item.unit} before GST (₹)`, inputMode: 'decimal' })}
              {field('gst_rate', { label: 'GST', type: 'select', options: gstRates })}
              {field('listing_id', { label: 'Take stock from', type: 'select', options: [
                { value: 'none', label: 'Not from my listed stock' },
                ...listings.filter((l) => l.product_id === item.product_id).map((l) => ({ value: l.id, label: `${l.grade || 'No grade'} · ${formatQuantity(l.stock, l.unit)} in ${l.location}` })),
              ] })}
            </div>
          </fieldset>
        );
      })}
      <div className="form-grid">
        {termFields.map((field) => <FormField key={field.name} field={field} value={terms[field.name]} error={errors[field.name]} onChange={(value) => setTerms((current) => ({ ...current, [field.name]: value }))} disabled={saving} />)}
      </div>
      <button className="primary-button" disabled={saving}>{saving ? 'Sending…' : quotation ? 'Send revised quotation' : 'Send quotation'}</button>
    </form>
  );
}
