import { Link, useSearchParams } from 'react-router-dom';
import DataTable from '../components/DataTable.jsx';
import ErrorNotice from '../components/ErrorNotice.jsx';
import Pagination from '../components/Pagination.jsx';
import SearchForm from '../components/SearchForm.jsx';
import { useLoad } from '../hooks/useLoad.js';
import { titleCase } from '../utils/format.js';

const statuses = ['SUBMITTED', 'UNDER_REVIEW', 'NEEDS_INFORMATION', 'APPROVED', 'REJECTED', 'DRAFT'];
const columns = [
  { key: 'legal_name', label: 'Business' }, { key: 'kind', label: 'Type', type: 'label' }, { key: 'gstin', label: 'GSTIN' },
  { key: 'city', label: 'City' }, { key: 'status', label: 'Status', type: 'status' }, { key: 'submitted_at', label: 'Submitted', type: 'date' },
];

export default function VerificationsPage() {
  // Filters live in the URL, so dashboard links and the Back button keep them.
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(params);
  const { data, meta, loading, error, reload } = useLoad('/manage/verifications', filters);
  const update = (changes) => {
    const next = { ...filters, page: '', ...changes };
    setParams(Object.fromEntries(Object.entries(next).filter(([, value]) => value)));
  };
  return (
    <div className="page-stack">
      <div className="page-title-row"><div><h1>Verifications</h1><p>Oldest submissions first.</p></div></div>
      <ErrorNotice message={error} onRetry={reload} />
      <section className="panel">
        <div className="table-toolbar">
          <SearchForm label="Search name, GSTIN or PAN" onSearch={(search) => update({ search })} />
          <select aria-label="Status" value={filters.status || ''} onChange={(event) => update({ status: event.target.value })}>
            <option value="">All submitted</option>
            {statuses.map((status) => <option key={status} value={status}>{titleCase(status)}</option>)}
          </select>
          <select aria-label="Type" value={filters.kind || ''} onChange={(event) => update({ kind: event.target.value })}>
            <option value="">Customers and suppliers</option><option value="customer">Customers</option><option value="supplier">Suppliers</option>
          </select>
        </div>
        <DataTable rows={data} columns={columns} loading={loading} emptyText="No businesses match these filters"
          actions={(row) => <Link className="table-link" to={`/manage/verifications/${row.id}`} aria-label={`Open ${row.legal_name}`}>Open</Link>} />
        <Pagination meta={meta} onPage={(page) => update({ page: String(page) })} />
      </section>
    </div>
  );
}
