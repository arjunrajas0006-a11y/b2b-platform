import { ChevronLeft, ChevronRight } from 'lucide-react';

/** 1 … 4 5 6 … 12 */
function pageNumbers(page, pages) {
  const shown = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages);
  return shown.flatMap((n, index) => (index && n - shown[index - 1] > 1 ? [`gap-${n}`, n] : [n]));
}

export default function Pagination({ meta, onPage, onPageSize }) {
  if (!meta?.total) return null;
  const { page, pages, total, per_page: size } = meta;
  const first = Math.min((page - 1) * size + 1, total);
  return (
    <div className="table-footer">
      <span>Showing {first} to {Math.min(page * size, total)} of {total.toLocaleString('en-IN')}</span>
      {onPageSize && (
        <label className="page-size">Rows per page
          <select value={size} onChange={(event) => onPageSize(event.target.value)}>
            {[...new Set([10, 20, 50, 100, size])].sort((a, b) => a - b).map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
      )}
      <nav className="pagination" aria-label="Pages">
        <button className="icon-button" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft size={17} /></button>
        {pageNumbers(page, Math.max(pages, 1)).map((n) => (typeof n === 'string'
          ? <span key={n}>…</span>
          : <button key={n} className={`page-number ${n === page ? 'current' : ''}`} aria-current={n === page ? 'page' : undefined} aria-label={`Page ${n}`} onClick={() => onPage(n)}>{n}</button>))}
        <button className="icon-button" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight size={17} /></button>
      </nav>
    </div>
  );
}
