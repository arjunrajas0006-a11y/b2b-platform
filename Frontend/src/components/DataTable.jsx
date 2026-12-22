import { Edit3 } from 'lucide-react';
import { describe, formatDate, formatDay, formatMoney, formatQuantity, titleCase } from '../utils/format.js';
import ProductPhoto from './ProductPhoto.jsx';
import StatusPill from './StatusPill.jsx';

function Cell({ column, value, row }) {
  if (column.type === 'boolean') return <span className={`status-pill ${value ? 'status-approved' : 'status-draft'}`}>{value ? 'Yes' : 'No'}</span>;
  if (column.type === 'photo') return <ProductPhoto url={value} />;
  if (value === null || value === undefined || value === '') return '—';
  if (column.type === 'date') return <span className="nowrap">{formatDate(value)}</span>;
  if (column.type === 'day') return <span className="nowrap">{formatDay(value)}</span>;
  if (column.type === 'money') return <span className="nowrap">{formatMoney(value)}</span>;
  if (column.type === 'quantity') return <span className="nowrap">{formatQuantity(value, row.unit)}</span>;
  if (column.type === 'label') return titleCase(value);
  if (column.type === 'status') return <StatusPill status={value} />;
  if (column.type === 'details') return <span className="details-cell">{describe(value) || '—'}</span>;
  return value;
}

/** `actions(row)` returns the content of an optional last column. On a phone every row is shown as a card. */
export default function DataTable({ rows, columns, loading, actions, emptyText = 'No records found' }) {
  if (loading && !rows?.length) return <div className="table-state"><span className="spinner" /> Loading…</div>;
  if (!rows?.length) return <div className="table-state">{emptyText}</div>;
  return (
    <div className="table-scroll" aria-busy={loading}>
      <table className="data-table stacks">
        <thead><tr>{columns.map((c) => <th key={c.key}>{c.label}</th>)}{actions && <th><span className="visually-hidden">Actions</span></th>}</tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {columns.map((c) => <td key={c.key} data-label={c.label}><Cell column={c} value={row[c.key]} row={row} /></td>)}
              {actions && <td className="row-actions">{actions(row)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function EditButton({ onClick, label }) {
  return <button className="icon-button" onClick={onClick} aria-label={`Edit ${label}`} title="Edit"><Edit3 size={16} /></button>;
}
