import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import AuthLayout from '../components/AuthLayout.jsx';
import ErrorNotice from '../components/ErrorNotice.jsx';
import ResourceForm from '../components/ResourceForm.jsx';

const fields = [{ name: 'new_password', label: 'New password', type: 'password', required: true, minLength: 10, autoComplete: 'new-password', hint: 'At least 10 characters' }];

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token');
  const submit = async (values) => {
    const { data } = await api.post('/auth/reset-password', { ...values, token });
    navigate('/login', { replace: true, state: { message: data.message } });
  };
  return (
    <AuthLayout title="Choose a new password">
      {token
        ? <ResourceForm fields={fields} onSubmit={submit} submitLabel="Save password" />
        : <ErrorNotice message="This reset link is incomplete." />}
      <p className="auth-links"><Link to="/forgot-password">Request a new link</Link></p>
    </AuthLayout>
  );
}
