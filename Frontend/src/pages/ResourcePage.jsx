import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api, getErrorMessage } from '../api/client.js';
import { EditButton } from '../components/DataTable.jsx';
import ListPanel from '../components/ListPanel.jsx';
import Modal from '../components/Modal.jsx';
import ResourceForm from '../components/ResourceForm.jsx';
import { hasPermission } from '../config/navigation.js';
import { resources } from '../config/resources.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAction } from '../hooks/useAction.js';
import { useList } from '../hooks/useList.js';
import { saveWithPhoto } from '../utils/images.js';
import SplitTitle from '../components/effects/SplitTitle.jsx';

/** A list with optional add, edit and delete, driven by config/resources.js. */
export default function ResourcePage({ resourceKey }) {
  const resource = resources[resourceKey];
  const { user } = useAuth();
  const toast = useToast();
  const [editing, setEditing] = useState(null); // null: closed, {}: new record
  const list = useList(resource.endpoint);
  const { busy, run } = useAction(list.reload);
  const canManage = resource.managePermission && hasPermission(user, resource.managePermission);

  const save = async (values) => {
    const photoError = await saveWithPhoto(resource.endpoint, editing, values);
    setEditing(null);
    if (photoError) toast(`Saved, but without the photo. ${getErrorMessage(photoError)}`, 'error');
    else toast(`Saved ${resource.singular}`);
    await list.reload();
  };

  return (
    <div className="page-stack">
      <div className="page-title-row">
        <div><SplitTitle>{resource.title}</SplitTitle><p>{resource.description}</p></div>
        {canManage && <button className="primary-button" onClick={() => setEditing({})}><Plus size={17} /> Add {resource.singular}</button>}
      </div>
      <ListPanel list={list} title={resource.title} columns={resource.columns} searchLabel={`Search ${resource.title.toLowerCase()}`}
        actions={canManage ? (row) => resource.canEditRow(row, user) && (
          <span className="row-buttons">
            <EditButton onClick={() => setEditing(row)} label={row.name} />
            {resource.canDelete && (
              <button className="icon-button danger" disabled={busy} aria-label={`Delete ${row.name}`} title="Delete"
                onClick={() => run(`Delete ${row.name}?`, () => api.delete(`${resource.endpoint}/${row.id}`))}><Trash2 size={16} /></button>
            )}
          </span>
        ) : undefined} />
      {editing && (
        <Modal title={`${editing.id ? 'Edit' : 'Add'} ${resource.singular}`} onClose={() => setEditing(null)}>
          <ResourceForm fields={resource.fields(user)} record={editing.id ? editing : undefined} onSubmit={save} onCancel={() => setEditing(null)} submitLabel="Save" />
        </Modal>
      )}
    </div>
  );
}
