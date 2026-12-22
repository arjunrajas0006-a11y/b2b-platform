import { useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { api, getErrorMessage, getFieldErrors, unwrap } from '../api/client.js';
import Avatar from '../components/Avatar.jsx';
import ResourceForm from '../components/ResourceForm.jsx';
import { MAX_UPLOAD_MB } from '../config/app.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatDate, titleCase } from '../utils/format.js';
import SplitTitle from '../components/effects/SplitTitle.jsx';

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
      <div className="page-title-row"><div><SplitTitle>My profile</SplitTitle><p>Your photo and name are shown at the top of every page.</p></div></div>
      <ProfilePhoto />
      <section className="panel"><ResourceForm fields={fields} record={user} onSubmit={submit} submitLabel="Save changes" /></section>
    </div>
  );
}

function ProfilePhoto() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);

  const change = async (request, message) => {
    setBusy(true);
    try { setUser(unwrap(await request())); toast(message); }
    catch (error) { toast(getFieldErrors(error).image || getErrorMessage(error), 'error'); }
    finally { setBusy(false); }
  };
  const upload = (event) => {
    const [file] = event.target.files;
    event.target.value = ''; // so the same file can be chosen again
    if (!file) return;
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) { toast(`The photo is too large. The limit is ${MAX_UPLOAD_MB} MB`, 'error'); return; }
    const form = new FormData();
    form.append('image', file);
    change(() => api.put('/user/profile/photo', form, { timeout: 120000 }), 'Profile photo saved');
  };

  return (
    <section className="panel profile-card">
      <Avatar user={user} large />
      <div className="profile-copy">
        <h2>{user.name}</h2>
        <p className="muted">{user.email}</p>
        <p className="muted">{titleCase(user.role)}, joined {formatDate(user.created_at)}</p>
        <div className="decision-actions">
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="visually-hidden" tabIndex={-1} aria-label="Profile photo" onChange={upload} />
          <button className="secondary-button" disabled={busy} onClick={() => input.current.click()}><Camera size={16} /> {busy ? 'Saving…' : user.image_url ? 'Change photo' : 'Upload photo'}</button>
          {user.image_url && <button className="text-button" disabled={busy} onClick={() => change(() => api.delete('/user/profile/photo'), 'Profile photo removed')}>Remove</button>}
        </div>
        <p className="field-hint">JPG, PNG or WEBP, up to {MAX_UPLOAD_MB} MB</p>
      </div>
    </section>
  );
}
