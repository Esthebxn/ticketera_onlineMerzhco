import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import EventCard from './EventCard';
import EventSlotArtwork from './EventSlotArtwork';
import { featuredEvents } from '../services/eventService';
import './FeaturedEvents.css';

const PAGE_SIZE = 4;

function getPageItems(currentPage, pageCount) {
  if (pageCount <= 5) return Array.from({ length: pageCount }, (_, index) => index + 1);
  if (currentPage <= 3) return [1, 2, 3, 'start-gap', pageCount];
  if (currentPage >= pageCount - 2) return [1, 'end-gap', pageCount - 2, pageCount - 1, pageCount];
  return [1, 'start-gap', currentPage - 1, currentPage, currentPage + 1, 'end-gap', pageCount];
}

const FeaturedEvents = ({ events = featuredEvents, title = 'Eventos Destacados', subtitle = 'Los eventos más populares del momento', showPagination = true, pageSize = PAGE_SIZE, linkToTickets = false, fillEmptySlots = false, gallery = false }) => {
  const [page, setPage] = useState(1);
  const pageCount = Math.ceil(events.length / pageSize);
  const currentPage = Math.min(page, Math.max(pageCount, 1));
  const startIndex = (currentPage - 1) * pageSize;
  const visibleEvents = events.slice(startIndex, startIndex + pageSize);
  const emptySlots = fillEmptySlots ? Math.max(pageSize - visibleEvents.length, 0) : 0;

  return (
    <section className={gallery ? 'featured-events featured-events--gallery' : 'featured-events'}>
      <div className="featured-events__container">
        <div className="featured-events__header">
          <h2 className="featured-events__title">
            <Flame className="featured-events__title-icon" size={28} />
            {title}
          </h2>
          {subtitle && <p className="featured-events__subtitle">{subtitle}</p>}
        </div>
        <div className="featured-events__grid" aria-live="polite">
          {visibleEvents.map((event) => <EventCard key={`${event.type || 'event'}-${event.id}`} event={event} linkToTickets={linkToTickets} />)}
          {Array.from({ length: emptySlots }, (_, index) => {
            const slot = index + 1;
            const to = `/espacio/${slot}`;
            return <article className="event-card featured-events__empty-slot" key={`empty-${slot}`}>
              <Link to={to} className="event-card-image-wrapper featured-events__slot-trigger" aria-label={`Ver espacio disponible ${slot}`}>
                <EventSlotArtwork slot={slot} className="featured-events__slot-image" />
              </Link>
              <div className="event-card-content">
                <h3 className="event-card-title">
                  <Link to={to}>Espacio disponible</Link>
                </h3>
                <div className="event-card-footer">
                  <span className="featured-events__slot-status">Entradas pendientes</span>
                  <Link to={to} className="event-card-buy-button">Ver detalle</Link>
                </div>
              </div>
            </article>;
          })}
        </div>
        {showPagination && pageCount > 1 && (
          <nav className="featured-events__pagination" aria-label="Páginas de eventos">
            {currentPage > 1 && (
              <button className="featured-events__page-arrow" onClick={() => setPage(currentPage - 1)} aria-label="Página anterior">
                <ChevronLeft size={18} />
              </button>
            )}
            {getPageItems(currentPage, pageCount).map((item, index) => (
              typeof item === 'number' ? (
                <button key={item} className={`featured-events__page-number${item === currentPage ? ' is-active' : ''}`} onClick={() => setPage(item)} aria-current={item === currentPage ? 'page' : undefined} aria-label={`Página ${item}`}>
                  {item}
                </button>
              ) : <span className="featured-events__page-ellipsis" key={`${item}-${index}`} aria-hidden="true">…</span>
            ))}
            {currentPage < pageCount && (
              <button className="featured-events__page-arrow" onClick={() => setPage(currentPage + 1)} aria-label="Página siguiente">
                <ChevronRight size={18} />
              </button>
            )}
          </nav>
        )}
      </div>
    </section>
  );
};

export default FeaturedEvents;
