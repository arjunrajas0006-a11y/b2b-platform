import { useState } from 'react';
import { getErrorMessage, getFieldErrors } from '../api/client.js';
import ErrorNotice from './ErrorNotice.jsx';
import FormField from './FormField.jsx';

/** Renders a list of field definitions. `onSubmit(values)` may throw an API error, which is shown here. */
export default function ResourceForm({ fields, record, onSubmit, onCancel, submitLabel }) {
  const visible = fields.filter((field) => !(record ? field.createOnly : field.editOnly));
  const [values, setValues] = useState(() => Object.fromEntries(
    visible.map((field) => [field.name, record?.[field.name] ?? field.defaultValue ?? (field.type === 'checkbox' ? false : '')]),
  ));
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const change = (name, value) => {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    setErrors({});
    try { await onSubmit(values); }
    catch (error) {
      setErrors(getFieldErrors(error));
      setMessage(getErrorMessage(error));
      setSaving(false);
    }
  };

  return (
    <form className="resource-form" onSubmit={submit}>
      <ErrorNotice message={message} />
      <div className="form-grid">
        {visible.map((field) => (
          <FormField key={field.name} field={field} value={values[field.name]} error={errors[field.name]}
            onChange={(value) => change(field.name, value)} disabled={saving} />
        ))}
      </div>
      <div className="form-actions">
        {onCancel && <button type="button" className="secondary-button" onClick={onCancel} disabled={saving}>Cancel</button>}
        <button type="submit" className="primary-button" disabled={saving}>{saving ? 'Saving…' : submitLabel}</button>
      </div>
    </form>
  );
}
