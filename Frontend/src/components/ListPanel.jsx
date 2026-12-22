import { fetchAllRows } from '../utils/exporting.js';
import DataTable from './DataTable.jsx';
import ErrorNotice from './ErrorNotice.jsx';
import Pagination from './Pagination.jsx';
import ReportTools from './ReportTools.jsx';
import SearchForm from './SearchForm.jsx';

/**
 * The standard list: search, filters, refresh, downloads, table and pages.
 * `list` comes from useList. `tabs` are [value, label] pairs for the status filter. `empty` is shown when nothing exists yet.
 */
export default function ListPanel({ list, title, columns, actions, searchLabel, tabs, filters, empty }) {
  const { data, meta, loading, error, reload, update, endpoint } = list;
  const { page, per_page: size, ...active } = list.filters;
  const isFiltered = Object.keys(active).length > 0;
  return (
    <>
      <ErrorNotice message={error} onRetry={reload} />
      <section className="panel">
        {tabs && (
          <div className="status-tabs" role="group" aria-label="Status">
            {[['', 'All'], ...tabs].map(([value, label]) => (
              <button key={value} aria-pressed={(active.status || '') === value} onClick={() => update({ status: value })}>{label}</button>
            ))}
          </div>
        )}
        <div className="table-toolbar">
          {searchLabel && <SearchForm key={active.search || ''} label={searchLabel} initial={active.search} onSearch={(search) => update({ search })} />}
          {filters}
          <ReportTools onRefresh={reload} loading={loading} disabled={!meta?.total}
            report={async () => ({ title, tables: [{ columns, rows: await fetchAllRows(endpoint, active) }] })} />
        </div>
        <DataTable rows={data} columns={columns} loading={loading} actions={actions}
          emptyText={isFiltered || !empty ? 'Nothing matches. Try another search or filter.' : empty} />
        <Pagination meta={meta} onPage={(next) => update({ page: String(next) })} onPageSize={(per_page) => update({ per_page })} />
      </section>
    </>
  );
}
