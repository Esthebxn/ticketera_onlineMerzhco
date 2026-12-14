import React from 'react';
import EventLink from './EventLink';
import { Calendar, Clock, MapPin, Ticket } from 'lucide-react';
import './EventCard.css';
import { eventDetailsPath, formatDate, formatPrice } from '../services/eventService';
import AddToCartButton from './AddToCartButton';

const EventCard = ({ event, linkToTickets = false }) => {
  const { title, image, date, time, category, location, price, currency } = event;

  const formattedPrice = formatPrice(Number(price), currency);
  const details = eventDetailsPath(event, linkToTickets);

  return (
    <article className="event-card">
      <div className="event-card-image-wrapper">
        <EventLink to={details} aria-label={`Ver ${title}`}>
          {image ? <img src={image} alt="" className="event-card-image" loading="lazy" /> : <span className="event-card-placeholder"><Ticket size={38} /></span>}
        </EventLink>
        {category && <span className="event-card-category-badge">{category}</span>}
      </div>
      <div className="event-card-content">
        <EventLink to={details} className="event-card-link">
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
        </EventLink>
        <div className="event-card-footer">
          <span className="event-card-price">Desde {formattedPrice}</span>
          {linkToTickets
            ? <EventLink className="event-card-buy-button" to={details} aria-label={`Ver entradas de ${title}`}>Ver entradas</EventLink>
            : <AddToCartButton event={event} className="event-card-buy-button" label="Añadir" />}
        </div>
      </div>
    </article>
  );
};

export default EventCard;
