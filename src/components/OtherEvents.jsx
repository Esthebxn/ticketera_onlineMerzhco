import React, { useState } from 'react';
import EventCard from './EventCard';
import LoadMore from './LoadMore';
import { otherEvents } from '../services/eventService';
import './OtherEvents.css';

const OtherEvents = ({ events = otherEvents }) => {
  const [visibleCount, setVisibleCount] = useState(3);
  const [loading, setLoading] = useState(false);

  const handleLoadMore = () => {
    setLoading(true);
    window.setTimeout(() => { setVisibleCount((count) => count + 3); setLoading(false); }, 250);
  };

  return (
    <section className="other-events">
      <div className="other-events__container">
        <div className="other-events__header">
          <h2 className="other-events__title">Más Eventos</h2>
          <p className="other-events__subtitle">
            Descubre más conciertos, fiestas y espectáculos
          </p>
        </div>
        <div className="other-events__grid">
          {events.slice(0, visibleCount).map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
        {visibleCount < events.length && <LoadMore onClick={handleLoadMore} loading={loading} />}
      </div>
    </section>
  );
};

export default OtherEvents;
