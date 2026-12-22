import { useState } from 'react';
import { ShoppingCart, Store } from 'lucide-react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import AuthLayout from '../components/AuthLayout.jsx';
import ResourceForm from '../components/ResourceForm.jsx';
import VerifyEmailForm from '../components/VerifyEmailForm.jsx';
import { sides } from '../config/join.js';
import { homePath } from '../config/navigation.js';
import { useAuth } from '../context/AuthContext.jsx';

const icons = { customer: ShoppingCart, supplier: Store };

const fields = [
  { name: 'name', label: 'Full name', type: 'text', required: true, autoComplete: 'name' },
  { name: 'email', label: 'Work email', type: 'email', required: true, autoComplete: 'username' },
  { name: 'mobile', label: 'Mobile number', type: 'tel', required: true, autoComplete: 'tel' },
  { name: 'password', label: 'Password', type: 'password', required: true, minLength: 10, autoComplete: 'new-password', hint: 'At least 10 characters' },
];

export default function RegisterPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [account, setAccount] = useState(null);
  const side = sides.find((item) => item.role === params.get('role')) || sides[0];
  const aside = { photo: side.photo, title: side.title, points: side.steps, ordered: true };

  if (user) return <Navigate to={homePath(user)} replace />;
  if (account) {
    return <AuthLayout aside={aside} title="Verify your email" intro={`We sent a 6-digit code to ${account.email}.`}><VerifyEmailForm {...account} /></AuthLayout>;
  }
  const submit = async (values) => {
    await api.post('/auth/register', { ...values, role: side.role });
    setAccount({ email: values.email, password: values.password });
  };
  return (
    <AuthLayout aside={aside} title="Create your account">
      <fieldset className="role-choice">
        <legend>I want to</legend>
        {sides.map(({ role, verb, hint }) => {
          const Icon = icons[role];
          return (
            <label key={role}>
              <input type="radio" name="role" value={role} checked={role === side.role} onChange={() => setParams({ role }, { replace: true })} />
              <Icon size={22} aria-hidden="true" /><strong>{verb} materials</strong><small>{hint}</small>
            </label>
          );
        })}
      </fieldset>
      <ResourceForm fields={fields} onSubmit={submit} submitLabel="Create account" />
      <p className="auth-switch">Already registered? <Link to="/login">Log in</Link></p>
    </AuthLayout>
  );
}
