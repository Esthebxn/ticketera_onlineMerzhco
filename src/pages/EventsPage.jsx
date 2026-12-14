import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Search, Ticket } from 'lucide-react';
import EventPagination from '../components/EventPagination';
import { formatEventSchedule, formatPrice } from '../services/eventService';
import { apiRequest } from '../services/api';
import './EventsPage.css';

function EventsPageCard({ event }) {
  const { search } = useLocation();
  const { title, image, date, time, category, location, price, currency } = event;
  return (
    <article className="events-page__card">
      <Link to={`/eventos/${event.id}`} state={{ catalogSearch: search }} className="events-page__card-link">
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
  const [result, setResult] = useState(null);
  const [params, setParams] = useSearchParams();
  const requestedPage = Number(params.get('pagina'));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const current = result?.page === page ? result : null;

  const changePage = (nextPage) => {
    const next = new URLSearchParams(params);
    if (nextPage === 1) next.delete('pagina');
    else next.set('pagina', String(nextPage));
    setParams(next);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  useEffect(() => {
    let controller;
    const refresh = async () => {
      if (document.hidden) return;
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      try {
        const data = await apiRequest(`/api/page-events?pagina=${page}`, { signal, cache: 'no-store' });
        if (signal.aborted) return;
        setResult(data);
        // A publication may have been hidden while the last page was open.
        if (data.page !== page) {
          const next = new URLSearchParams(params);
          if (data.page === 1) next.delete('pagina');
          else next.set('pagina', String(data.page));
          setParams(next, { replace: true });
        }
      } catch {
        if (!signal.aborted) setResult((last) => last?.page === page ? last : { page, error: true });
      }
    };
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('merz-page-events') : null;
    channel?.addEventListener('message', refresh);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    const timer = window.setInterval(refresh, 8000);
    refresh();
    return () => {
      controller?.abort();
      channel?.close();
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [page, params, setParams]);

  return (
    <div className="events-page">
      <section className="events-page__catalog" aria-label="Catálogo de eventos">
        <Link to="/" className="events-page__back">
          <ArrowLeft size={18} aria-hidden="true" /> VOLVER A INICIO
        </Link>
        {!current ? <p className="events-page__empty" role="status">Cargando eventos…</p>
          : current.error ? <p className="events-page__empty" role="alert">No se pudieron cargar los eventos. Reintentando…</p>
          : current.events.length ? (
          <div className="events-page__list">
            <div className="events-page__grid" aria-live="polite">
              {current.events.map((event) => (
                <EventsPageCard key={event.id} event={event} />
              ))}
            </div>
            <EventPagination prefix="events-page" currentPage={page} pageCount={current.pageCount}
              onPageChange={changePage} />
          </div>
        ) : (
          <div className="events-page__empty"><span><Search size={22} /></span><h2>No hay eventos disponibles</h2></div>
        )}
      </section>
    </div>
  );
}
