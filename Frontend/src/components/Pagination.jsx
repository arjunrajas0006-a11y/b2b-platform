import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({ meta, onPage }) {
  if (!meta?.total) return null;
  const { page, pages, total } = meta;
  return (
    <div className="table-footer">
      <span>{total.toLocaleString('en-IN')} {total === 1 ? 'record' : 'records'}</span>
      <div className="pagination">
        <button className="icon-button" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft size={17} /></button>
        <span>Page {page} of {Math.max(pages, 1)}</span>
        <button className="icon-button" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight size={17} /></button>
      </div>
    </div>
  );
}
