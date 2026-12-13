import { ChevronLeft, ChevronRight } from 'lucide-react';

function getPageItems(currentPage, pageCount) {
  if (pageCount <= 5) return Array.from({ length: pageCount }, (_, index) => index + 1);
  if (currentPage <= 3) return [1, 2, 3, 'start-gap', pageCount];
  if (currentPage >= pageCount - 2) return [1, 'end-gap', pageCount - 2, pageCount - 1, pageCount];
  return [1, 'start-gap', currentPage - 1, currentPage, currentPage + 1, 'end-gap', pageCount];
}

export default function EventPagination({ currentPage, pageCount, onPageChange, prefix, alwaysShow = false }) {
  if (!pageCount || (pageCount === 1 && !alwaysShow)) return null;
  return (
    <nav className={`${prefix}__pagination`} aria-label="Páginas de eventos">
      {(alwaysShow || currentPage > 1) && (
        <button type="button" className={`${prefix}__page-arrow`} disabled={currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)} aria-label="Página anterior">
          <ChevronLeft size={18} />
        </button>
      )}
      {getPageItems(currentPage, pageCount).map((item) => (
        typeof item === 'number' ? (
          <button key={item} type="button" className={`${prefix}__page-number${item === currentPage ? ' is-active' : ''}`}
            onClick={() => onPageChange(item)} aria-current={item === currentPage ? 'page' : undefined} aria-label={`Página ${item}`}>
            {item}
          </button>
        ) : <span className={`${prefix}__page-ellipsis`} key={item} aria-hidden="true">…</span>
      ))}
      {(alwaysShow || currentPage < pageCount) && (
        <button type="button" className={`${prefix}__page-arrow`} disabled={currentPage === pageCount}
          onClick={() => onPageChange(currentPage + 1)} aria-label="Página siguiente">
          <ChevronRight size={18} />
        </button>
      )}
    </nav>
  );
}
