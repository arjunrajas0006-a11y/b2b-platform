import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import AuthLayout from '../components/AuthLayout.jsx';
import ResourceForm from '../components/ResourceForm.jsx';

const fields = [{ name: 'email', label: 'Email', type: 'email', required: true, autoComplete: 'username' }];

export default function ForgotPasswordPage() {
  const [message, setMessage] = useState('');
  const submit = async (values) => setMessage((await api.post('/auth/forgot-password', values)).data.message);
  return (
    <AuthLayout title="Reset your password" intro="We will email you a link to choose a new password.">
      {message
        ? <div className="inline-alert success-alert" role="status">{message}</div>
        : <ResourceForm fields={fields} onSubmit={submit} submitLabel="Send link" />}
      <p className="auth-links"><Link to="/login">Back to login</Link></p>
    </AuthLayout>
  );
}
