import { useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import ResourceForm from '../components/ResourceForm.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import SplitTitle from '../components/effects/SplitTitle.jsx';

const fields = [
  { name: 'current_password', label: 'Current password', type: 'password', required: true, autoComplete: 'current-password' },
  { name: 'new_password', label: 'New password', type: 'password', required: true, minLength: 10, autoComplete: 'new-password', hint: 'At least 10 characters' },
];

export default function ChangePasswordPage() {
  const { clearSession } = useAuth();
  const navigate = useNavigate();
  const submit = async (values) => {
    const { data } = await api.post('/user/change-password', values);
    navigate('/login', { replace: true, state: { message: data.message } });
    clearSession();
  };
  return (
    <div className="page-stack narrow-page">
      <div className="page-title-row"><div><SplitTitle>Change password</SplitTitle><p>You will be logged out on every device.</p></div></div>
      <section className="panel"><ResourceForm fields={fields} onSubmit={submit} submitLabel="Change password" /></section>
    </div>
  );
}
