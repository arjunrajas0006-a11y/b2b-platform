import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { getErrorMessage } from '../api/client.js';
import AuthLayout from '../components/AuthLayout.jsx';
import ErrorNotice from '../components/ErrorNotice.jsx';
import FormField from '../components/FormField.jsx';
import VerifyEmailForm from '../components/VerifyEmailForm.jsx';
import { homePath } from '../config/navigation.js';
import { useAuth } from '../context/AuthContext.jsx';

const emailField = { name: 'email', label: 'Email', type: 'email', required: true, autoComplete: 'username' };
const passwordField = { name: 'password', label: 'Password', type: 'password', required: true, autoComplete: 'current-password' };

export default function LoginPage() {
  const { user, login } = useAuth();
  const { state } = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [needsCode, setNeedsCode] = useState(false);

  if (user) return <Navigate to={state?.from || homePath(user)} replace />;
  if (needsCode) {
    return <AuthLayout title="Verify your email" intro={`Enter the code sent to ${email}. If it has expired, ask for a new one.`}><VerifyEmailForm email={email} password={password} /></AuthLayout>;
  }

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true); setError('');
    try { await login(email, password); }
    catch (err) {
      if (err.response?.data?.code === 'email_not_verified') setNeedsCode(true);
      else setError(getErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Log in" intro="Customers, suppliers and staff use the same login.">
      {state?.message && <div className="inline-alert success-alert" role="status">{state.message}</div>}
      <form className="login-form" onSubmit={submit}>
        <ErrorNotice message={error} />
        <FormField field={emailField} value={email} onChange={setEmail} disabled={busy} />
        <FormField field={passwordField} value={password} onChange={setPassword} disabled={busy} />
        <button className="primary-button" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
      <p className="auth-links"><Link to="/forgot-password">Forgot password?</Link></p>
      <p className="auth-switch">New here? <Link to="/register">Create an account</Link></p>
    </AuthLayout>
  );
}
