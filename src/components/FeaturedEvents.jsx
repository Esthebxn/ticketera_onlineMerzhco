import { useState } from 'react';
import { Flame } from 'lucide-react';
import EventPagination from './EventPagination';
import EventCard from './EventCard';
import CatalogCard from './CatalogCard';
import { featuredEvents } from '../services/eventService';
import './FeaturedEvents.css';

const PAGE_SIZE = 4;

const FeaturedEvents = ({
  events = featuredEvents,
  title = 'Eventos Destacados',
  subtitle = 'Los eventos más populares del momento',
  showPagination = true,
  alwaysShowPagination = false,
  pageSize = PAGE_SIZE,
  page: controlledPage,
  onPageChange,
  linkToTickets = false,
  gallery = false,
  catalog = false,
  cardComponent: Card = catalog ? CatalogCard : EventCard,
  className = '',
}) => {
  const variant = catalog ? ' featured-events--catalog' : gallery ? ' featured-events--gallery' : '';
  const [localPage, setLocalPage] = useState(1);
  const pageCount = Math.ceil(events.length / pageSize);
  const currentPage = Math.min(controlledPage ?? localPage, Math.max(pageCount, 1));
  const startIndex = (currentPage - 1) * pageSize;
  const visibleEvents = events.slice(startIndex, startIndex + pageSize);

  const changePage = (nextPage) => {
    if (nextPage === currentPage || nextPage < 1 || nextPage > pageCount) return;
    if (controlledPage === undefined) setLocalPage(nextPage);
    onPageChange?.(nextPage);
  };

  return (
    <section className={`featured-events${variant} ${className}`.trim()} aria-label={title || undefined}>
      <div className="featured-events__container">
        {(title || subtitle) && (
          <div className="featured-events__header">
            {title && (
              <h2 className="featured-events__title">
                {!catalog && <Flame className="featured-events__title-icon" size={28} />}
                {title}
              </h2>
            )}
            {subtitle && <p className="featured-events__subtitle">{subtitle}</p>}
          </div>
        )}
        <div className="featured-events__grid" aria-live="polite">
          {visibleEvents.map((event) => <Card key={`${event.type || 'event'}-${event.id}`} event={event} linkToTickets={linkToTickets} />)}
        </div>
        {showPagination && (
          <EventPagination prefix="featured-events" currentPage={currentPage} pageCount={pageCount}
            alwaysShow={alwaysShowPagination} onPageChange={changePage} />
        )}
      </div>
    </section>
  );
};

export default FeaturedEvents;
