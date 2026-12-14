import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { apiRequest } from '../services/api';
import { normalizeSearch } from '../services/eventService';
import FeaturedEventLayout from './FeaturedEventLayout';
import { eventBackLink } from '../services/homeSearch';

const music = new Set(['conciertos', 'cumbia', 'salsa', 'rock', 'folklore']);

function ticketListings(event, catalog) {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' }).format(new Date());
  const others = (catalog?.events ?? []).filter((item) => item.id !== event.id && item.date >= today);
  const title = normalizeSearch(event.title);
  const dates = [event, ...others.filter((item) => normalizeSearch(item.title) === title)];
  // The catalog is chronological. Keep other shows out of the date count.
  const priority = (item) => {
    if (event.category && item.category === event.category) return 0;
    if (music.has(event.categorySlug) && music.has(item.categorySlug)) return 1;
    return 2;
  };
  const suggestions = dates.length === 1
    ? others.sort((a, b) => priority(a) - priority(b)).slice(0, 2)
    : [];
  return { dates, suggestions };
}

export default function FeaturedEventPage() {
  const { id } = useParams();
  return <FeaturedEventDetails key={id} id={id} />;
}

function FeaturedEventDetails({ id }) {
  const { state } = useLocation();
  const [event, setEvent] = useState(null);
  const [catalog, setCatalog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    apiRequest(`/api/events/${encodeURIComponent(id)}`, { signal })
      .then((data) => { if (!signal.aborted) setEvent(data.event); })
      .catch((requestError) => { if (!signal.aborted) setError(requestError.message); })
      .finally(() => { if (!signal.aborted) setLoading(false); });
    // Extra dates and square artwork are optional. Ticket sales still work without them.
    apiRequest('/api/search-catalog', { signal })
      .then((data) => { if (!signal.aborted) setCatalog(data); })
      .catch(() => {});
    return () => controller.abort();
  }, [id]);

  if (loading) return <section className="featured-event-state">Cargando evento…</section>;
  if (error || !event) return <section className="featured-event-state"><h1>No encontramos este evento</h1><p>{error || 'Puede que ya no esté publicado.'}</p><Link className="featured-event-back" to={eventBackLink(state)}><ArrowLeft size={17} /> Volver a eventos</Link></section>;

  const { dates, suggestions } = ticketListings(event, catalog);
  return <FeaturedEventLayout event={event} dates={dates} suggestions={suggestions} artwork={catalog?.search?.details} />;
}
