import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import PhotoField from './PhotoField.jsx';

export default function FormField({ field, value, error, onChange, disabled }) {
  const id = useId();
  const describedBy = error ? `${id}-error` : field.hint ? `${id}-hint` : undefined;
  const common = {
    id, name: field.name, required: field.required, disabled,
    'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy,
  };
  if (field.type === 'photo') return <PhotoField common={common} label={field.label} hint={field.hint} value={value} error={error} onChange={onChange} />;
  if (field.type === 'checkbox') {
    return (
      <label className="checkbox-field" htmlFor={id}>
        <input {...common} type="checkbox" checked={Boolean(value)} onChange={(event) => onChange(event.target.checked)} />
        {field.label}
      </label>
    );
  }
  return (
    <div className={`form-field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>{field.label}{!field.required && <small> (optional)</small>}</label>
      {field.type === 'select' ? (
        <select {...common} value={value ?? ''} onChange={(event) => onChange(event.target.value)}>
          <option value="" disabled>Select an option</option>
          {field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      ) : field.type === 'textarea' ? (
        <textarea {...common} rows={4} maxLength={field.maxLength} value={value ?? ''} onChange={(event) => onChange(event.target.value)} />
      ) : field.type === 'password' ? (
        <PasswordInput {...common} value={value ?? ''} minLength={field.minLength} autoComplete={field.autoComplete} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <input
          {...common} type={field.type} value={value ?? ''} placeholder={field.placeholder} inputMode={field.inputMode}
          minLength={field.minLength} maxLength={field.maxLength} autoComplete={field.autoComplete}
          onChange={(event) => onChange(field.uppercase ? event.target.value.toUpperCase() : event.target.value)}
        />
      )}
      {error ? <p className="field-error" id={`${id}-error`}>{error}</p> : field.hint && <p className="field-hint" id={`${id}-hint`}>{field.hint}</p>}
    </div>
  );
}

function PasswordInput(props) {
  const [shown, setShown] = useState(false);
  return (
    <div className="password-input">
      <input {...props} type={shown ? 'text' : 'password'} spellCheck={false} autoCapitalize="none" />
      <button type="button" className="icon-button" onClick={() => setShown(!shown)} aria-pressed={shown} aria-label="Show password" title={shown ? 'Hide password' : 'Show password'}>
        {shown ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}
