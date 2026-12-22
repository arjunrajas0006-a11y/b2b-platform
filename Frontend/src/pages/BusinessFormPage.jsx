import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { api, unwrap } from '../api/client.js';
import ErrorNotice from '../components/ErrorNotice.jsx';
import ResourceForm from '../components/ResourceForm.jsx';
import Spinner from '../components/Spinner.jsx';
import { businessFields } from '../config/resources.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import SplitTitle from '../components/effects/SplitTitle.jsx';

export default function BusinessFormPage() {
  const { id } = useParams();
  return id ? <EditBusiness key={id} id={id} /> : <BusinessForm />;
}

function EditBusiness({ id }) {
  const { data, error, reload } = useLoad(`/businesses/${id}`);
  if (error) return <ErrorNotice message={error} onRetry={reload} />;
  if (!data) return <Spinner />;
  if (!data.is_editable) return <Navigate to={`/businesses/${id}`} replace />;
  return <BusinessForm business={data} />;
}

function BusinessForm({ business }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const submit = async (values) => {
    const kind = user.roles.includes('supplier') ? 'supplier' : 'customer';
    const response = business
      ? await api.put(`/businesses/${business.id}`, values)
      : await api.post('/businesses', { ...values, kind });
    navigate(`/businesses/${unwrap(response).id}`, { replace: true });
  };
  return (
    <div className="page-stack form-page">
      <div className="page-title-row"><div><SplitTitle>{business ? 'Edit business' : 'Add business'}</SplitTitle><p>You can upload documents after saving.</p></div></div>
      <section className="panel">
        <ResourceForm fields={businessFields} record={business} onSubmit={submit} onCancel={() => navigate(-1)} submitLabel="Save and continue" />
      </section>
    </div>
  );
}
