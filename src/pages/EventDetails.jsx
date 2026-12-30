import { Link, useLocation, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { featuredEvents, otherEvents, footballEvents, buildTicketListings } from '../services/eventService';
import { apiRequest } from '../services/api';
import { eventBackLink } from '../services/homeSearch';
import FeaturedEventLayout from './FeaturedEventLayout';

export default function EventDetails({ footballOnly = false, pageEvent = false }) {
  const { id } = useParams();
  const { state } = useLocation();
  const backTo = state?.fromFavorites ? '/favoritos'
    : pageEvent ? eventBackLink({ catalogSearch: state?.catalogSearch || '' }) : eventBackLink(state);
  const [result, setResult] = useState(null);
  const [catalog, setCatalog] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const { signal } = controller;

    const lookup = footballOnly
      ? apiRequest('/api/football', { signal }).then(({ matches }) => matches.find((item) => String(item.id) === id))
      : apiRequest(`/api/${pageEvent ? 'page-events' : 'events'}/${encodeURIComponent(id)}`, { signal }).then(({ event }) => event);

    lookup.catch((error) => {
      if (signal.aborted || pageEvent || error.status === 404) return undefined;
      const fallback = footballOnly ? footballEvents : [...featuredEvents, ...otherEvents];
      return fallback.find((item) => String(item.id) === id);
    }).then((item) => {
      if (!cancelled) setResult({ id, footballOnly, pageEvent, item });
    });

    if (!footballOnly && !pageEvent) {
      apiRequest('/api/search-catalog', { signal })
        .then((data) => { if (!cancelled) setCatalog(data); })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [id, footballOnly, pageEvent]);

  if (result?.id !== id || result.footballOnly !== footballOnly || result.pageEvent !== pageEvent) {
    return <section className="featured-event-state event-details">Cargando evento…</section>;
  }

  if (!result.item) {
    return (
      <section className="featured-event-state event-details">
        <h1>Evento no encontrado</h1>
        <p>Puede que el evento ya no esté disponible.</p>
        <Link className="featured-event-back event-details__back" to={backTo}>
          <ArrowLeft size={17} /> Volver a eventos
        </Link>
      </section>
    );
  }

  const { item } = result;
  const title = footballOnly ? `${item.homeTeam} vs ${item.awayTeam}` : item.title;
  const location = footballOnly ? [item.stadium, item.city].filter(Boolean).join(', ') : item.location;
  const normalizedEvent = footballOnly
    ? { ...item, title, location, category: 'Fútbol', type: 'football' }
    : item;

  const { dates, suggestions } = !footballOnly && !pageEvent
    ? buildTicketListings(normalizedEvent, catalog)
    : { dates: [normalizedEvent], suggestions: [] };

  return (
    <FeaturedEventLayout
      event={normalizedEvent}
      dates={dates}
      suggestions={suggestions}
      artwork={catalog?.search?.details}
      backTo={backTo}
      backClassName="event-details__back"
      wrapperClassName="event-details"
      heading={pageEvent ? title : undefined}
    />
  );
}
