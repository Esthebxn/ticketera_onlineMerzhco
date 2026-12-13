import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Search, Ticket } from 'lucide-react';
import EventPagination from '../components/EventPagination';
import { eventDetailsPath, featuredEvents, formatEventSchedule, formatPrice, otherEvents } from '../services/eventService';
import { apiRequest } from '../services/api';
import './EventsPage.css';

const sampleEvents = [...featuredEvents, ...otherEvents];

const PAGE_SIZE = 8;

function EventsPageCard({ event }) {
  const { search } = useLocation();
  const { title, image, date, time, category, location, price, currency } = event;
  return (
    <article className="events-page__card">
      <Link to={eventDetailsPath(event)} state={{ catalogSearch: search }} className="events-page__card-link">
        <span className="events-page__poster">
          {image ? <img src={image} alt="" loading="lazy" /> : <Ticket size={36} aria-hidden="true" />}
          <span className="events-page__overlay">
            <span className="events-page__buy"><Ticket size={17} aria-hidden="true" />Comprar</span>
          </span>
        </span>
        <div className="events-page__meta">
          <span className="events-page__date">
            <CalendarDays size={13} aria-hidden="true" />{formatEventSchedule(date, time)}
          </span>
          {category && <span className="events-page__category">{category}</span>}
        </div>
        <h2 className="events-page__title" title={title}>{title}</h2>
        {location && <p className="events-page__location" title={location}>{location}</p>}
        <p className="events-page__price">Desde {formatPrice(price, currency)}</p>
      </Link>
    </article>
  );
}

export default function EventsPage() {
  const [events, setEvents] = useState(sampleEvents);
  const [params, setParams] = useSearchParams();
  const requestedPage = Number(params.get('pagina'));
  const pageCount = Math.ceil(events.length / PAGE_SIZE);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0
    ? Math.min(requestedPage, Math.max(1, pageCount))
    : 1;
  const start = (page - 1) * PAGE_SIZE;
  const visibleEvents = events.slice(start, start + PAGE_SIZE);

  const changePage = (nextPage) => {
    const next = new URLSearchParams(params);
    if (nextPage === 1) next.delete('pagina');
    else next.set('pagina', String(nextPage));
    setParams(next);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  useEffect(() => {
    let cancelled = false;
    apiRequest('/api/events').then(({ events }) => {
      if (!cancelled && Array.isArray(events)) setEvents(events);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="events-page">
      <section className="events-page__catalog" aria-label="Catálogo de eventos">
        <Link to="/" className="events-page__back">
          <ArrowLeft size={18} aria-hidden="true" /> VOLVER A INICIO
        </Link>
        {events.length ? (
          <div className="events-page__list">
            <div className="events-page__grid" aria-live="polite">
              {visibleEvents.map((event) => (
                <EventsPageCard key={`${event.type || 'event'}-${event.id}`} event={event} />
              ))}
            </div>
            <EventPagination prefix="events-page" currentPage={page} pageCount={pageCount}
              onPageChange={changePage} alwaysShow />
          </div>
        ) : (
          <div className="events-page__empty"><span><Search size={22} /></span><h2>No hay eventos disponibles</h2></div>
        )}
      </section>
    </div>
  );
}
