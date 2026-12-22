import { Link } from 'react-router-dom';
import ListPanel from '../components/ListPanel.jsx';
import { useList } from '../hooks/useList.js';
import { titleCase } from '../utils/format.js';
import SplitTitle from '../components/effects/SplitTitle.jsx';

const statuses = ['SUBMITTED', 'UNDER_REVIEW', 'NEEDS_INFORMATION', 'APPROVED', 'REJECTED', 'DRAFT'];
const columns = [
  { key: 'legal_name', label: 'Business' }, { key: 'kind', label: 'Type', type: 'label' }, { key: 'gstin', label: 'GSTIN' },
  { key: 'city', label: 'City' }, { key: 'status', label: 'Status', type: 'status' }, { key: 'submitted_at', label: 'Submitted', type: 'date' },
];

export default function VerificationsPage() {
  const list = useList('/manage/verifications');
  return (
    <div className="page-stack">
      <div className="page-title-row"><div><SplitTitle>Verifications</SplitTitle><p>Oldest submissions first.</p></div></div>
      <ListPanel list={list} title="Verifications" columns={columns} tabs={statuses.map((status) => [status, titleCase(status)])} searchLabel="Search name, GSTIN or PAN"
        empty="No business has been submitted yet."
        filters={(
          <select aria-label="Type" value={list.filters.kind || ''} onChange={(event) => list.update({ kind: event.target.value })}>
            <option value="">Customers and suppliers</option><option value="customer">Customers</option><option value="supplier">Suppliers</option>
          </select>
        )}
        actions={(row) => <Link className="table-link" to={`/manage/verifications/${row.id}`} aria-label={`Open ${row.legal_name}`}>Open</Link>} />
    </div>
  );
}
