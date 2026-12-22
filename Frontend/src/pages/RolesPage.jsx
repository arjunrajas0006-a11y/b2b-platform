import { useState } from 'react';
import { api, getErrorMessage } from '../api/client.js';
import ErrorNotice from '../components/ErrorNotice.jsx';
import ReportTools from '../components/ReportTools.jsx';
import Spinner from '../components/Spinner.jsx';
import { hasPermission } from '../config/navigation.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { titleCase } from '../utils/format.js';
import SplitTitle from '../components/effects/SplitTitle.jsx';

export default function RolesPage() {
  const { user } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useLoad('/manage/roles');
  const [saving, setSaving] = useState(false);
  const canEdit = hasPermission(user, 'roles.manage');

  if (error && !data) return <ErrorNotice message={error} onRetry={reload} />;
  if (!data) return <Spinner />;

  const toggle = async (role, code) => {
    const permissions = role.permissions.includes(code)
      ? role.permissions.filter((item) => item !== code)
      : [...role.permissions, code];
    setSaving(true);
    try {
      await api.put(`/manage/roles/${role.id}/permissions`, { permissions });
      await reload();
      toast(`Updated ${titleCase(role.name)}`);
    } catch (err) { toast(getErrorMessage(err), 'error'); }
    finally { setSaving(false); }
  };

  return (
    <div className="page-stack">
      <div className="page-title-row"><div><SplitTitle>Roles & permissions</SplitTitle><p>{canEdit ? 'Changes apply immediately to everyone with the role.' : 'Only a super admin can change permissions.'}</p></div>
        <ReportTools onRefresh={reload} loading={loading} report={() => ({ title: 'Roles and permissions', tables: [{
          columns: [{ key: 'description', label: 'Permission' }, ...data.roles.map((role) => ({ key: role.name, label: titleCase(role.name), type: 'boolean' }))],
          rows: data.permissions.map((p) => ({ description: p.description, ...Object.fromEntries(data.roles.map((role) => [role.name, role.permissions.includes(p.code)])) })),
        }] })} /></div>
      <section className="panel table-scroll">
        <table className="data-table matrix">
          <thead><tr><th>Permission</th>{data.roles.map((role) => <th key={role.id} title={role.description}>{titleCase(role.name)}</th>)}</tr></thead>
          <tbody>
            {data.permissions.map((permission) => (
              <tr key={permission.code}>
                <th scope="row">{permission.description}</th>
                {data.roles.map((role) => (
                  <td key={role.id}>
                    <input
                      type="checkbox" aria-label={`${titleCase(role.name)}: ${permission.description}`}
                      checked={role.permissions.includes(permission.code)}
                      disabled={!canEdit || saving || role.name === 'super_admin'}
                      onChange={() => toggle(role, permission.code)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
