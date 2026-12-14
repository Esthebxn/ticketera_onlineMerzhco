import React from 'react';
import { Link } from 'react-router-dom';
import EventLink from './EventLink';
import { Trophy, Calendar, Clock, MapPin, ArrowRight } from 'lucide-react';
import { footballEvents, formatDate, formatPrice } from '../services/eventService';
import './FootballEvents.css';
import AddToCartButton from './AddToCartButton';

const FootballEvents = ({ events = footballEvents, showAllLink = false }) => {
  return (
    <section className="football-events">
      <div className="football-events__container">
        <div className="football-events__header">
          <h2 className="football-events__title">
            <Trophy className="football-events__title-icon" size={28} />
            Fútbol
          </h2>
          {showAllLink && <Link className="football-events__all" to="/futbol">Todos los partidos <ArrowRight size={16} /></Link>}
        </div>
        <div className="football-events__grid">
          {events.map((match) => (
            <div key={match.id} className="football-card">
              <EventLink className="football-card__teams" to={`/partido/${match.id}`}>
                <span className="football-card__team-name">{match.homeTeam}</span>
                <span className="football-card__vs">vs</span>
                <span className="football-card__team-name">{match.awayTeam}</span>
              </EventLink>
              <div className="football-card__info">
                <div className="football-card__info-row">
                  <Calendar size={16} />
                  <span>{formatDate(match.date)}</span>
                </div>
                <div className="football-card__info-row">
                  <Clock size={16} />
                  <span>{match.time} hrs</span>
                </div>
                <div className="football-card__info-row">
                  <MapPin size={16} />
                  <span>{match.stadium}, {match.city}</span>
                </div>
              </div>
              <div className="football-card__footer">
                <div className="football-card__price">
                  {formatPrice(match.price, match.currency)}
                  <span>desde</span>
                </div>
                <AddToCartButton event={{ ...match, category: 'Fútbol' }} className="football-card__button" label="Añadir" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FootballEvents;
