import { useEffect, useState } from 'react';
import { MAX_UPLOAD_MB } from '../config/app.js';
import ProductPhoto from './ProductPhoto.jsx';

/** `value` is the current photo URL, a newly chosen File, or empty. */
export default function PhotoField({ common, label, hint, value, error, onChange }) {
  const [preview, setPreview] = useState('');
  const [problem, setProblem] = useState('');
  const isNew = value instanceof File;

  useEffect(() => {
    if (!isNew) { setPreview(''); return undefined; }
    const url = URL.createObjectURL(value);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [value, isNew]);

  const choose = (event) => {
    const [file] = event.target.files;
    event.target.value = ''; // so the same file can be chosen again after removing it
    if (!file) return;
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) { setProblem(`The photo is too large. The limit is ${MAX_UPLOAD_MB} MB`); return; }
    setProblem('');
    onChange(file);
  };

  const message = problem || error;
  return (
    <div className={`form-field ${message ? 'has-error' : ''}`}>
      <label htmlFor={common.id}>{label}<small> (optional)</small></label>
      <div className="photo-field">
        {isNew ? preview && <img className="product-photo" src={preview} alt="" /> : <ProductPhoto url={value} />}
        <input {...common} type="file" accept="image/jpeg,image/png,image/webp" className="visually-hidden" onChange={choose} />
        <label className="secondary-button" htmlFor={common.id}>{value ? 'Change photo' : 'Choose photo'}</label>
        {value && <button type="button" className="text-button" disabled={common.disabled} onClick={() => onChange(null)}>Remove</button>}
      </div>
      {message ? <p className="field-error">{message}</p> : <p className="field-hint">{hint || `JPG, PNG or WEBP, up to ${MAX_UPLOAD_MB} MB`}</p>}
    </div>
  );
}
