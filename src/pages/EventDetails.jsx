import { Link, useLocation, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { CalendarDays, Clock3, MapPin, ArrowLeft } from 'lucide-react';
import { featuredEvents, otherEvents, footballEvents, formatDate, formatPrice } from '../services/eventService';
import './EventDetails.css';
import AddToCartButton from '../components/AddToCartButton';
import { apiRequest } from '../services/api';
import { eventBackLink } from '../services/homeSearch';

export default function EventDetails({ footballOnly = false, pageEvent = false }) {
  const { id } = useParams();
  const { state } = useLocation();
  const backTo = pageEvent ? eventBackLink({ catalogSearch: state?.catalogSearch || '' }) : eventBackLink(state);
  const [result, setResult] = useState(null);
  useEffect(() => {
    let cancelled = false;
    const lookup = footballOnly
      ? apiRequest('/api/football').then(({ matches }) => matches.find((item) => String(item.id) === id))
      : apiRequest(`/api/${pageEvent ? 'page-events' : 'events'}/${encodeURIComponent(id)}`).then(({ event }) => event);
    lookup.catch((error) => {
      if (pageEvent || error.status === 404) return undefined;
      const fallback = footballOnly ? footballEvents : [...featuredEvents, ...otherEvents];
      return fallback.find((item) => String(item.id) === id);
    }).then((item) => {
      if (!cancelled) setResult({ id, footballOnly, pageEvent, item });
    });
    return () => { cancelled = true; };
  }, [id, footballOnly, pageEvent]);
  if (result?.id !== id || result.footballOnly !== footballOnly || result.pageEvent !== pageEvent) return <section className="event-details"><div className="event-details__body">Cargando evento…</div></section>;
  if (!result.item) return <section className="event-details"><div className="event-details__body"><h1>Evento no encontrado</h1><p>Puede que el evento ya no esté disponible.</p><Link className="event-details__back" to={backTo}>Volver a eventos</Link></div></section>;
  const { item } = result;
  const title = footballOnly ? `${item.homeTeam} vs ${item.awayTeam}` : item.title;
  const location = footballOnly ? [item.stadium, item.city].filter(Boolean).join(', ') : item.location;
  const { image, date, time, price, currency } = item;
  const cartEvent = footballOnly ? { ...item, title, location, category: 'Fútbol', type: 'football' } : item;
  return <article className="event-details">
    {image && <div className="event-details__image" style={{ backgroundImage: `linear-gradient(90deg, rgba(22,12,39,.75), rgba(22,12,39,.12)), url(${image})` }} />}
    <div className="event-details__body">
      <Link to={backTo} className="event-details__back"><ArrowLeft size={17} /> {state?.homeSearch ? 'Volver a resultados' : state?.categoryBack ? 'Volver a eventos' : 'Todos los eventos'}</Link>
      {cartEvent.category && <span className="event-details__tag">{cartEvent.category}</span>}
      <h1>{title}</h1>
      <div className="event-details__facts"><span><CalendarDays />{formatDate(date)}</span>{time && <span><Clock3 />{time}</span>}{location && <span><MapPin />{location}</span>}</div>
      <div className="event-details__buy"><div><small>Entradas desde</small><strong>{formatPrice(price, currency)}</strong></div><AddToCartButton event={cartEvent} className="cart-primary" label="Añadir al carrito" /></div>
      <p className="event-details__note">El carrito guarda tus entradas. El pago en línea estará disponible al conectar una pasarela de pago.</p>
    </div>
  </article>;
}
