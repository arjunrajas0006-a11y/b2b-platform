import { api, unwrap } from '../api/client.js';
import ResourceForm from '../components/ResourceForm.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

const fields = [
  { name: 'name', label: 'Full name', type: 'text', required: true, autoComplete: 'name' },
  { name: 'mobile', label: 'Mobile number', type: 'tel', autoComplete: 'tel' },
];

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const submit = async (values) => {
    setUser(unwrap(await api.put('/user/profile', values)));
    toast('Profile updated');
  };
  return (
    <div className="page-stack narrow-page">
      <div className="page-title-row"><div><h1>My profile</h1><p>{user.email}</p></div></div>
      <section className="panel"><ResourceForm fields={fields} record={user} onSubmit={submit} submitLabel="Save changes" /></section>
    </div>
  );
}
