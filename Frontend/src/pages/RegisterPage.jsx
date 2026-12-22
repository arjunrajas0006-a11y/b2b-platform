import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import AuthLayout from '../components/AuthLayout.jsx';
import ResourceForm from '../components/ResourceForm.jsx';
import VerifyEmailForm from '../components/VerifyEmailForm.jsx';
import { homePath } from '../config/navigation.js';
import { useAuth } from '../context/AuthContext.jsx';

const fields = (role) => [
  { name: 'role', label: 'I want to', type: 'select', required: true, defaultValue: role, options: [{ value: 'customer', label: 'Buy materials (customer)' }, { value: 'supplier', label: 'Sell materials (supplier)' }] },
  { name: 'name', label: 'Full name', type: 'text', required: true, autoComplete: 'name' },
  { name: 'email', label: 'Work email', type: 'email', required: true, autoComplete: 'username' },
  { name: 'mobile', label: 'Mobile number', type: 'tel', required: true, autoComplete: 'tel' },
  { name: 'password', label: 'Password', type: 'password', required: true, minLength: 10, autoComplete: 'new-password', hint: 'At least 10 characters' },
];

export default function RegisterPage() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [account, setAccount] = useState(null);
  const role = params.get('role') === 'supplier' ? 'supplier' : 'customer';

  if (user) return <Navigate to={homePath(user)} replace />;
  if (account) {
    return <AuthLayout title="Verify your email" intro={`We sent a 6-digit code to ${account.email}.`}><VerifyEmailForm {...account} /></AuthLayout>;
  }
  const submit = async (values) => {
    await api.post('/auth/register', values);
    setAccount({ email: values.email, password: values.password });
  };
  return (
    <AuthLayout title="Create your account">
      <ResourceForm fields={fields(role)} onSubmit={submit} submitLabel="Create account" />
      <p className="auth-links"><Link to="/login">Already registered? Log in</Link></p>
    </AuthLayout>
  );
}
