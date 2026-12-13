import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Clock3, MapPin, Ticket } from 'lucide-react';
import AddToCartButton from '../components/AddToCartButton';
import EventSlotArtwork from '../components/EventSlotArtwork';
import { formatPrice } from '../services/eventService';
import './FeaturedEventPage.css';

const formatEventDate = (value) => {
  if (!value) return 'Fecha por confirmar';
  const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? 'Fecha por confirmar'
    : new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
};

export default function FeaturedEventLayout({ event, slot }) {
  const { state } = useLocation();
  const [failedPoster, setFailedPoster] = useState(null);
  const poster = event?.image !== failedPoster ? event?.image : null;
  const title = event?.title || `Espacio disponible ${slot}`;
  const category = event?.category || (event ? 'Evento' : 'Espacio disponible');
  return <div className="featured-event-page">
    <header className="featured-event-banner">
      {slot ? <EventSlotArtwork slot={slot} className="featured-event-banner__slot" />
        : poster ? <img src={poster} alt={`Afiche de ${title}`} onError={() => setFailedPoster(poster)} />
        : <div className="featured-event-banner-fallback"><Ticket size={40} /><span>{title}</span></div>}
      <Link className="featured-event-back featured-event-back--banner" to={state?.categoryBack || '/'}><ArrowLeft size={17} /> Volver a eventos</Link>
    </header>

    <section className="featured-event-details" aria-label="Información y entradas del evento">
      {poster && <img className="featured-event-backdrop" src={poster} alt="" aria-hidden="true" />}
      <div className="featured-event-content">
        <header className="featured-event-heading">
          <span className="featured-event-eyebrow">{category} · Merz Publicidad</span>
          <h1>{title}</h1>
          {event && <div className="featured-event-facts">
            <span><CalendarDays />{formatEventDate(event.date)}</span>
            <span><Clock3 />{event.time || 'Hora por confirmar'}</span>
            <span><MapPin />{event.location}</span>
          </div>}
        </header>

        <div className="featured-event-ticket-section">
          <div className="featured-event-section-heading">
            <h2>Entradas y zonas</h2>
            {event && <p>{event.seatMap ? 'Revisa la distribución y el precio de entrada.' : 'Consulta el precio de entrada.'}</p>}
          </div>
          <div className={`featured-event-purchase-layout${event?.seatMap ? '' : ' featured-event-purchase-layout--single'}`}>
            {event?.seatMap && <article className="featured-event-map-card">
              <h3>Mapa de zonas</h3>
              <img className="featured-event-seat-map-image" src={event.seatMap} alt={`Mapa de zonas de ${event.title}`} />
            </article>}
            <article className="featured-event-prices-card">
              <div className="featured-event-prices-heading"><h3>{event ? 'Entradas disponibles' : 'Entradas pendientes'}</h3><Ticket size={21} /></div>
              {event ? <>
                <div className="featured-event-price-table-wrap">
                  <table className="featured-event-price-table">
                    <thead><tr><th>TIPO DE ENTRADA</th><th>PRECIO</th></tr></thead>
                    <tbody><tr><td><span className="featured-event-zone-dot" /> Entrada desde</td><td>{formatPrice(event.price, event.currency)}</td></tr></tbody>
                  </table>
                </div>
                <div className="featured-event-price-footer"><span>Precio publicado por el organizador</span><AddToCartButton event={event} className="featured-event-buy" label="Añadir al carrito" /></div>
              </> : <p className="featured-event-pending">Las entradas estarán disponibles cuando se publique un evento.</p>}
            </article>
          </div>
        </div>
      </div>
    </section>
  </div>;
}
