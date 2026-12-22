import { useState } from 'react';
import { Plus } from 'lucide-react';
import { getErrorMessage } from '../api/client.js';
import DataTable, { EditButton } from '../components/DataTable.jsx';
import ErrorNotice from '../components/ErrorNotice.jsx';
import Modal from '../components/Modal.jsx';
import Pagination from '../components/Pagination.jsx';
import ResourceForm from '../components/ResourceForm.jsx';
import SearchForm from '../components/SearchForm.jsx';
import { hasPermission } from '../config/navigation.js';
import { resources } from '../config/resources.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { saveWithPhoto } from '../utils/images.js';

/** Table with search, paging and optional add/edit, driven by config/resources.js. */
export default function ResourcePage({ resourceKey }) {
  const resource = resources[resourceKey];
  const { user } = useAuth();
  const toast = useToast();
  const [query, setQuery] = useState({ page: 1, search: '' });
  const [editing, setEditing] = useState(null); // null: closed, {}: new record
  const { data, meta, loading, error, reload } = useLoad(resource.endpoint, query);
  const canManage = resource.managePermission && hasPermission(user, resource.managePermission);

  const save = async (values) => {
    const photoError = await saveWithPhoto(resource.endpoint, editing, values);
    setEditing(null);
    if (photoError) toast(`Saved, but without the photo. ${getErrorMessage(photoError)}`, 'error');
    else toast(`Saved ${resource.singular}`);
    await reload();
  };

  return (
    <div className="page-stack">
      <div className="page-title-row">
        <div><h1>{resource.title}</h1><p>{resource.description}</p></div>
        {canManage && <button className="primary-button" onClick={() => setEditing({})}><Plus size={17} /> Add {resource.singular}</button>}
      </div>
      <ErrorNotice message={error} onRetry={reload} />
      <section className="panel">
        <div className="table-toolbar"><SearchForm label={`Search ${resource.title.toLowerCase()}`} onSearch={(search) => setQuery({ page: 1, search })} /></div>
        <DataTable
          rows={data} columns={resource.columns} loading={loading}
          actions={canManage ? (row) => resource.canEditRow(row, user) && <EditButton onClick={() => setEditing(row)} label={row.name} /> : undefined}
        />
        <Pagination meta={meta} onPage={(page) => setQuery((current) => ({ ...current, page }))} />
      </section>
      {editing && (
        <Modal title={`${editing.id ? 'Edit' : 'Add'} ${resource.singular}`} onClose={() => setEditing(null)}>
          <ResourceForm fields={resource.fields(user)} record={editing.id ? editing : undefined} onSubmit={save} onCancel={() => setEditing(null)} submitLabel="Save" />
        </Modal>
      )}
    </div>
  );
}
