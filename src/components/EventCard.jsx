import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock, MapPin, Ticket } from 'lucide-react';
import './EventCard.css';
import { formatDate, formatPrice } from '../services/eventService';
import AddToCartButton from './AddToCartButton';

const EventCard = ({ event, linkToTickets = false }) => {
  const { id, title, image, date, time, category, location, price, currency } = event;

  const formattedPrice = formatPrice(Number(price), currency);
  const route = event.type === 'football' ? 'partido' : linkToTickets && Boolean(event.isFeatured ?? true) ? 'evento-destacado' : 'evento';
  const details = `/${route}/${id}`;

  return (
    <article className="event-card">
      <div className="event-card-image-wrapper">
        <Link to={details} aria-label={`Ver ${title}`}>
          {image ? <img src={image} alt="" className="event-card-image" loading="lazy" /> : <span className="event-card-placeholder"><Ticket size={38} /></span>}
        </Link>
        {category && <span className="event-card-category-badge">{category}</span>}
      </div>
      <div className="event-card-content">
        <Link to={details} className="event-card-link">
          <div className="event-card-datetime">
            <span className="event-card-date">
              <Calendar size={14} />
              {formatDate(date)}
            </span>
            {time && (
              <span className="event-card-time">
                <Clock size={14} />
                {time}
              </span>
            )}
          </div>

          <h3 className="event-card-title">{title}</h3>

          {location && (
            <div className="event-card-location">
              <MapPin size={14} />
              {location}
            </div>
          )}
        </Link>
        <div className="event-card-footer">
          <span className="event-card-price">Desde {formattedPrice}</span>
          {linkToTickets
            ? <Link className="event-card-buy-button" to={details} aria-label={`Ver entradas de ${title}`}>Ver entradas</Link>
            : <AddToCartButton event={event} className="event-card-buy-button" label="Añadir" />}
        </div>
      </div>
    </article>
  );
};

export default EventCard;
