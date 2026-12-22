import { useState } from 'react';
import { api, getErrorMessage, unwrap } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import ErrorNotice from './ErrorNotice.jsx';
import FormField from './FormField.jsx';

const codeField = { name: 'code', label: '6-digit code', type: 'text', required: true, inputMode: 'numeric', minLength: 6, maxLength: 6, autoComplete: 'one-time-code' };

/** Second step of sign-up, also shown when an unverified user logs in. */
export default function VerifyEmailForm({ email, password }) {
  const { startSession } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (task) => {
    setBusy(true); setError(''); setInfo('');
    try { await task(); }
    catch (err) { setError(getErrorMessage(err)); }
    finally { setBusy(false); }
  };
  const verify = (event) => {
    event.preventDefault();
    run(async () => startSession(unwrap(await api.post('/auth/verify-email', { email, password, code }))));
  };
  const resend = () => run(async () => {
    await api.post('/auth/resend-code', { email, password });
    setInfo('A new code has been sent.');
  });

  return (
    <form className="login-form" onSubmit={verify}>
      <ErrorNotice message={error} />
      {info && <div className="inline-alert success-alert" role="status">{info}</div>}
      <FormField field={codeField} value={code} onChange={(value) => setCode(value.replace(/\D/g, ''))} disabled={busy} />
      <button className="primary-button" disabled={busy}>{busy ? 'Please wait…' : 'Verify email'}</button>
      <button type="button" className="text-button" onClick={resend} disabled={busy}>Send a new code</button>
    </form>
  );
}
