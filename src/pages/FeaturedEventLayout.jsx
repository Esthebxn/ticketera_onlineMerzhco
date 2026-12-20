import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Heart, Ticket } from 'lucide-react';
import EventSlotArtwork from '../components/EventSlotArtwork';
import { CollectionPoster } from '../components/HomeCollections';
import { formatEventSchedule, formatPrice } from '../services/eventService';
import { eventBackLink } from '../services/homeSearch';
import './FeaturedEventPage.css';

function EventPoster({ event, artwork }) {
  const image = artwork?.[`event:${event.id}`]?.image;
  return <span className="catalog-card__poster featured-poster">
    <CollectionPoster event={image ? { ...event, image } : event} useCategoryFallback />
  </span>;
}

function FavoriteButton({ event }) {
  const key = `merz-favorite-event:${event.id}`;
  const [saved, setSaved] = useState(() => {
    try { return window.localStorage.getItem(key) === '1'; }
    catch { return false; }
  });
  function toggle() {
    setSaved(!saved);
    try {
      if (saved) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, '1');
    } catch { /* Keep the selection in memory if browser storage is disabled. */ }
  }
  return <button type="button" className="featured-favorite" onClick={toggle} aria-pressed={saved}
    aria-label={`Favorito: ${event.title}, ${formatEventSchedule(event.date, event.time)}`}>
    <Heart size={17} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
  </button>;
}

function TicketRow({ event, artwork }) {
  const schedule = formatEventSchedule(event.date, event.time).replace(' - ', ' • ');
  const type = event.type === 'football' || event.homeTeam ? 'football' : 'event';
  const checkoutUrl = '/checkout?evento=' + encodeURIComponent(type + ':' + event.id);
  return <li className="featured-show">
    <EventPoster event={event} artwork={artwork} />
    <div className="featured-show__info">
      <h3>{event.title}</h3>
      <span className="featured-show__date"><CalendarDays size={12} aria-hidden="true" />{schedule}</span>
      {event.category && <strong>{event.category}</strong>}
      <span>{event.location}</span>
    </div>
    <FavoriteButton event={event} />
    <div className="featured-show__purchase">
      <Link to={checkoutUrl} target="_blank" rel="noopener noreferrer" className="featured-tickets"
        aria-label={`Ver entradas para ${event.title}, ${schedule} en otra pestaña`}>Ver entradas</Link>
      <span>Desde {formatPrice(event.price, event.currency)}</span>
    </div>
  </li>;
}

function TicketList({ event, dates, suggestions, artwork, heading }) {
  const row = (item) => <TicketRow key={item.id} event={item} artwork={artwork} />;

  return <div className="featured-listings">
    <h1>{heading || `Entradas para ${event.title}`}</h1>
    <p className="featured-listings__count"><strong>{dates.length} {dates.length === 1 ? 'evento' : 'eventos'}</strong> en total</p>
    <ul className="featured-shows" aria-label="Fechas del evento">{dates.map(row)}</ul>
    {suggestions.length > 0 && <>
      <h2>Otros eventos</h2>
      <ul className="featured-shows">{suggestions.map(row)}</ul>
    </>}

  </div>;
}

function EventProfile({ event, artwork }) {
  const date = new Date(`${event.date}T12:00:00`);
  const day = Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('es-PE', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
  return <aside className="featured-profile" aria-label="Información del evento">
    <EventPoster event={event} artwork={artwork} />
    <div>
      <h2>{event.title}</h2>
      <p>{event.description || `La cita es${day ? ' el ' + day : ''} en ${event.location}. Las entradas están disponibles desde ${formatPrice(event.price, event.currency)}.`}</p>
    </div>
  </aside>;
}

export default function FeaturedEventLayout({
  event,
  slot,
  dates = [event],
  suggestions = [],
  artwork,
  backTo,
  backClassName = '',
  wrapperClassName = '',
  heading,
}) {
  const { state } = useLocation();
  const [failedPoster, setFailedPoster] = useState(null);
  const poster = event?.image !== failedPoster ? event?.image : null;
  const title = event?.title || `Espacio disponible ${slot}`;
  const resolvedBackTo = backTo ?? eventBackLink(state);
  const wrapperClasses = wrapperClassName ? `featured-event-page ${wrapperClassName}` : 'featured-event-page';
  const backClasses = backClassName
    ? `featured-event-back featured-event-back--banner ${backClassName}`
    : 'featured-event-back featured-event-back--banner';

  return <div className={wrapperClasses}>
    <header className="featured-event-banner">
      {slot ? <EventSlotArtwork slot={slot} className="featured-event-banner__slot" />
        : poster ? <img src={poster} alt={`Afiche de ${title}`} onError={() => setFailedPoster(poster)} />
        : <div className="featured-event-banner-fallback"><Ticket size={40} /><span>{title}</span></div>}
      <Link className={backClasses} to={resolvedBackTo}><ArrowLeft size={17} /> {state?.homeSearch ? 'Volver a resultados' : 'Volver a eventos'}</Link>
    </header>

    {event ? <section className="featured-event-details" aria-label="Información y entradas del evento">
      <TicketList event={event} dates={dates} suggestions={suggestions} artwork={artwork} heading={heading} />
      <EventProfile event={event} artwork={artwork} />
    </section> : <section className="featured-event-pending">
      <h1>{title}</h1>
      <p>Las entradas estarán disponibles cuando se publique un evento.</p>
    </section>}
  </div>;
}
