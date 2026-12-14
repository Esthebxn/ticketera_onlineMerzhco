import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import EventLink from './EventLink';
import { CalendarDays, Ticket } from 'lucide-react';
import { formatPrice, formatEventSchedule, eventDetailsPath } from '../services/eventService';
import EventSlotArtwork from './EventSlotArtwork';
import './CatalogCard.css';

function CatalogPoster({ children }) {
  return (
    <span className="catalog-card__poster">
      {children}
      <span className="catalog-card__overlay">
        <span className="catalog-card__buy"><Ticket size={17} aria-hidden="true" />Comprar</span>
      </span>
    </span>
  );
}

const categoryArtwork = {
  conciertos: 1, salsa: 2, futbol: 3, folklore: 4, teatro: 5, turismo: 6, rock: 8, cumbia: 2,
};
const homeArtwork = { ...categoryArtwork, deportes: 3, entretenimiento: 7 };

export function EventArtwork({ event, fromCategory }) {
  const [failedImage, setFailedImage] = useState(null);
  if (event.image && failedImage !== event.image) {
    return <img src={event.image} alt="" loading="lazy" onError={() => setFailedImage(event.image)} />;
  }
  if (event.type === 'football') return (
    <span className="catalog-card__match" aria-hidden="true">
      <EventSlotArtwork slot={3} className="catalog-card__slot" />
      <span>{event.homeTeam}</span><b>VS</b><span>{event.awayTeam}</span>
    </span>
  );
  const slot = fromCategory ? categoryArtwork[event.categorySlug] : homeArtwork[event.categorySlug] || 1;
  if (slot) return <EventSlotArtwork slot={slot} className="catalog-card__slot" />;
  return <Ticket size={36} aria-hidden="true" />;
}

export default function CatalogCard({ event, linkToTickets, framed = false, children }) {
  const { title, date, time, category, location, price, currency } = event;
  const { pathname, search } = useLocation();
  const fromCategory = pathname.startsWith('/categoria/') || pathname === '/futbol';
  const Title = framed ? 'h3' : 'h2';
  const link = (
    <EventLink to={eventDetailsPath(event, linkToTickets)} className="catalog-card__link"
      state={fromCategory ? { categoryBack: pathname + search } : undefined}>
      <CatalogPoster>
        {children ?? <EventArtwork event={event} fromCategory={fromCategory} />}
      </CatalogPoster>
      <div className="catalog-card__meta">
        <span className="catalog-card__date">
          <CalendarDays size={13} aria-hidden="true" />{formatEventSchedule(date, time)}
        </span>
        {category && <span className="catalog-card__category">{category}</span>}
      </div>
      <Title className="catalog-card__title" title={title}>{title}</Title>
      {location && <p className="catalog-card__location" title={location}>{location}</p>}
      <p className="catalog-card__price">Desde {formatPrice(price, currency)}</p>
    </EventLink>
  );
  return fromCategory || framed ? <article className="catalog-card">{link}</article> : link;
}
