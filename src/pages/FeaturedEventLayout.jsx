import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CalendarDays, Heart, MapPin, Maximize2, Ticket, X } from 'lucide-react';
import EventSlotArtwork from '../components/EventSlotArtwork';
import { CollectionPoster } from '../components/HomeCollections';
import { eventDetailsPath, formatEventSchedule, formatPrice } from '../services/eventService';
import { MAX_ORDER_ITEMS, MAX_TICKET_QUANTITY, useCart } from '../context/CartContext';
import { eventBackLink } from '../services/homeSearch';
import { zoneColor } from '../../shared/ticketZones';
import './FeaturedEventPage.css';

function FavoriteButton({ event }) {
  const key = event.type === 'football' ? `merz-favorite-football:${event.id}` : `merz-favorite-event:${event.id}`;
  const [saved, setSaved] = useState(() => {
    try { return window.localStorage.getItem(key) === '1'; }
    catch { return false; }
  });
  function toggle() {
    setSaved(!saved);
    try {
      if (saved) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, '1');
    } catch { /* The selection remains available in memory. */ }
  }
  return <button type="button" className="featured-favorite" onClick={toggle} aria-pressed={saved}
    aria-label={`Favorito: ${event.title}, ${formatEventSchedule(event.date, event.time)}`}>
    <Heart size={19} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
  </button>;
}

function EventArtwork({ event, artwork }) {
  const [failed, setFailed] = useState([]);
  const image = [event.seatMap, event.image, artwork?.[`event:${event.id}`]?.image]
    .find((url) => url && !failed.includes(url));
  const isMap = image && image === event.seatMap;
  if (!image) return <div className="featured-profile__empty" />;
  return <div className="featured-profile__art">
    <img className="featured-profile__blur" src={image} alt="" aria-hidden="true" />
    <img className="featured-event-details__art" src={image}
      alt={`${isMap ? 'Escenario y zonas' : 'Afiche'} de ${event.title}`}
      onError={() => setFailed((urls) => [...urls, image])} />
    <a href={image} target="_blank" rel="noopener noreferrer" className="featured-expand">
      <Maximize2 size={15} />{isMap ? 'Ampliar mapa' : 'Ampliar afiche'}
    </a>
  </div>;
}

function Schedule({ event }) {
  return <div className="featured-show__info">
    <span><CalendarDays size={16} />{formatEventSchedule(event.date, event.time)}</span>
    {event.location && <span><MapPin size={16} />{event.location}</span>}
  </div>;
}

function TicketPurchasePanel({ event }) {
  const navigate = useNavigate();
  const { items, addItem } = useCart();
  const hasZones = Boolean(event.ticketZones?.length);
  const zones = hasZones ? event.ticketZones : [{ name: 'Entrada general', price: event.price }];
  const [selectedZone, setSelectedZone] = useState(zones[0].name);
  const chosen = zones.find((zone) => zone.name === selectedZone) || zones[0];
  const ticketZone = hasZones ? chosen.name : '';
  const type = event.type || 'event';
  const existing = items.find((item) => item.type === type && String(item.id) === String(event.id) && (item.ticketZone || '') === ticketZone);
  const limit = existing?.quantity >= MAX_TICKET_QUANTITY ? 'Ya tienes el máximo de entradas de este tipo.'
    : !existing && items.length >= MAX_ORDER_ITEMS ? 'El carrito está lleno.' : '';

  function buy() {
    addItem({ ...event, price: Number(chosen.price), ticketZone });
    navigate('/checkout');
  }

  return <section className="featured-purchase-card" aria-label="Selecciona tu entrada">
    {zones.length > 1 && <h2>Elige una zona</h2>}
    <div className="featured-purchase-zones" role="radiogroup" aria-label="Zonas y precios">
      {zones.map((zone) => {
        const color = hasZones && zoneColor(event.seatMap, zone.name);
        return <label className={'featured-purchase-zone' + (chosen === zone ? ' is-selected' : '')} key={zone.name}>
          <input type="radio" name={`ticket-zone-${type}-${event.id}`} value={zone.name}
            checked={chosen === zone} onChange={() => setSelectedZone(zone.name)} />
          {color && <i style={{ '--zone-color': color }} aria-hidden="true" />}
          <span className="featured-purchase-zone__name">{zone.name}<small>Por persona</small></span>
          <strong className="featured-purchase-zone__price">{formatPrice(zone.price, event.currency)}</strong>
        </label>;
      })}
    </div>
    {limit && <p role="status">{limit} <Link to="/carrito">Ver carrito</Link></p>}
    <button type="button" className="featured-purchase-card__button featured-tickets" disabled={Boolean(limit)} onClick={buy}>
      <Ticket size={19} /> Comprar ahora
    </button>
  </section>;
}

function DateDialog({ event, onClose }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return <dialog ref={dialog} className="featured-ticket-dialog" aria-labelledby="ticket-title" onCancel={onClose}>
    <button className="featured-ticket-dialog__close" type="button" aria-label="Cerrar" onClick={onClose}><X size={20} /></button>
    <h2 id="ticket-title">{event.title}</h2>
    <Schedule event={event} />
    {(event.seatMap || event.image) && <EventArtwork event={event} />}
    <TicketPurchasePanel event={event} />
  </dialog>;
}

function Suggestion({ event, artwork }) {
  const image = artwork?.[`event:${event.id}`]?.image;
  const { state } = useLocation();
  return <li>
    <Link to={eventDetailsPath(event, true)} state={state}>
      <span className="catalog-card__poster featured-poster">
        <CollectionPoster event={image ? { ...event, image } : event} useCategoryFallback />
      </span>
      <span><strong>{event.title}</strong>{formatEventSchedule(event.date, event.time)}<b>Desde {formatPrice(event.price, event.currency)}</b></span>
      <ArrowRight size={18} />
    </Link>
  </li>;
}

export default function FeaturedEventLayout({
  event, slot, dates = [event], suggestions = [], artwork, backTo, backClassName = '', wrapperClassName = '', heading,
}) {
  const { state } = useLocation();
  const [otherDate, setOtherDate] = useState(null);
  const back = <Link className={`featured-event-back featured-event-back--banner ${backClassName}`} to={backTo ?? eventBackLink(state)}>
    <ArrowLeft size={17} /> {state?.fromFavorites ? 'Volver a favoritos' : state?.homeSearch ? 'Volver a resultados' : 'Volver a eventos'}
  </Link>;

  if (!event) return <div className="featured-event-page">
    <header className="featured-event-banner">
      <EventSlotArtwork slot={slot} className="featured-event-banner__slot" />
      {back}
    </header>
    <section className="featured-event-pending">
      <h1>Espacio disponible {slot}</h1>
      <p>Las entradas estarán disponibles cuando se publique un evento.</p>
    </section>
  </div>;

  return <div className={`featured-event-page ${wrapperClassName}`}>
    <header className="featured-profile">
      {back}
      <EventArtwork key={event.id} event={event} artwork={artwork} />
    </header>
    <section className="featured-event-details featured-listings" aria-label="Información y entradas del evento">
      <div className="featured-listings__card">
        <div className="featured-listings__heading">
          <div>
            <p className="featured-listings__count">{dates.length} {dates.length === 1 ? 'evento' : 'eventos'} en total</p>
            <h1>{heading || `Entradas para ${event.title}`}</h1>
          </div>
          <FavoriteButton key={event.id} event={event} />
        </div>
        <ul className="featured-shows" aria-label="Fechas del evento">
          {dates.map((date) => <li className="featured-show" key={date.id}>
            <Schedule event={date} />
            {date.id === event.id ? <TicketPurchasePanel event={date} /> :
              <button type="button" className="featured-tickets" onClick={() => setOtherDate(date)}>
                Desde {formatPrice(date.price, date.currency)} <ArrowRight size={16} />
              </button>}
          </li>)}
        </ul>
      </div>
      {suggestions.length > 0 && <>
        <h2>Otros eventos</h2>
        <ul className="featured-suggestions">{suggestions.map((item) => <Suggestion key={item.id} event={item} artwork={artwork} />)}</ul>
      </>}
    </section>
    {otherDate && <DateDialog event={otherDate} onClose={() => setOtherDate(null)} />}
  </div>;
}
