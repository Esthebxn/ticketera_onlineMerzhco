import React, { useEffect, useRef, useState } from 'react';
import HeroSection from '../components/HeroSection';
import CategoryNav from '../components/CategoryNav';
import FeaturedEvents from '../components/FeaturedEvents';
import EventSlider from '../components/EventSlider';
import FootballEvents from '../components/FootballEvents';
import { featuredEvents, otherEvents, footballEvents, normalizeSearch } from '../services/eventService';
import './Home.css';
import { apiRequest } from '../services/api';

function eventCity(event) {
  return event.city?.trim() || event.location?.split(',').at(-1).trim() || '';
}

const dateFilters = [
  ['all', 'Todas las fechas'],
  ['today', 'Hoy'],
  ['tomorrow', 'Mañana'],
  ['weekend', 'Este fin de semana'],
];

function dateRange(filter) {
  const localDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' }).format(new Date());
  const day = new Date(`${localDate}T12:00:00Z`);
  const offset = filter === 'tomorrow' ? 1 : filter === 'weekend' ? (day.getUTCDay() === 0 ? -1 : 6 - day.getUTCDay()) : 0;
  day.setUTCDate(day.getUTCDate() + offset);
  const start = day.toISOString().slice(0, 10);
  if (filter === 'weekend') day.setUTCDate(day.getUTCDate() + 1);
  return [start, day.toISOString().slice(0, 10)];
}

export default function Home() {
  const [query, setQuery] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [city, setCity] = useState('');
  const [dateFilter, setDateFilter] = useState('all');
  const [allEvents, setAllEvents] = useState(() => [...featuredEvents, ...otherEvents.map((event) => ({ ...event, isFeatured: false }))]);
  const [matches, setMatches] = useState(footballEvents);
  const hasLoadedApiEvents = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    let eventRequestInFlight = false;
    const refreshEvents = async () => {
      if (eventRequestInFlight || document.hidden) return;
      eventRequestInFlight = true;
      try {
        const data = await apiRequest('/api/events', { signal: controller.signal, cache: 'no-store' });
        if (controller.signal.aborted) return;
        const freshEvents = Array.from(new Map(data.events.map((event) => [String(event.id), {
          ...event,
          isFeatured: Boolean(event.isFeatured),
          currency: event.currency === 'PEN' ? 'S/' : event.currency,
        }])).values());
        const firstLoad = !hasLoadedApiEvents.current;
        hasLoadedApiEvents.current = true;
        setAllEvents((current) => {
          if (firstLoad) return freshEvents;
          const freshById = new Map(freshEvents.map((event) => [String(event.id), event]));
          const keptIds = new Set();
          const existingEvents = current.flatMap((event) => {
            const id = String(event.id);
            const updated = freshById.get(id);
            if (!updated || keptIds.has(id)) return [];
            keptIds.add(id);
            return [updated];
          });
          const newEvents = freshEvents.filter((event) => !keptIds.has(String(event.id)));
          return [...existingEvents, ...newEvents];
        });
      } catch {
        // Keep the current list if the API is temporarily unavailable.
      } finally {
        eventRequestInFlight = false;
      }
    };
    const refreshMatches = async () => {
      try {
        const data = await apiRequest('/api/football', { signal: controller.signal });
        if (!controller.signal.aborted) setMatches(data.matches);
      } catch {
        // Keep the current list if the API is temporarily unavailable.
      }
    };
    refreshEvents();
    refreshMatches();
    const refreshTimer = window.setInterval(refreshEvents, 8000);
    document.addEventListener('visibilitychange', refreshEvents);
    window.addEventListener('focus', refreshEvents);
    window.addEventListener('focus', refreshMatches);
    return () => {
      controller.abort();
      window.clearInterval(refreshTimer);
      document.removeEventListener('visibilitychange', refreshEvents);
      window.removeEventListener('focus', refreshEvents);
      window.removeEventListener('focus', refreshMatches);
    };
  }, []);
  const term = normalizeSearch(query);
  const cities = Array.from(new Map(
    [...allEvents.map(eventCity), ...matches.map((match) => match.city?.trim())]
      .filter(Boolean).map((name) => [normalizeSearch(name), name]),
  ), ([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, 'es'));
  const selectedCity = cities.some((option) => option.value === city) ? city : '';
  const cityEvents = allEvents.filter((event) => !selectedCity || normalizeSearch(eventCity(event)) === selectedCity);
  const cityMatches = matches.filter((match) => !selectedCity || normalizeSearch(match.city || '') === selectedCity);
  const [from, to] = dateRange(dateFilter);
  const matchesDate = ({ date }) => dateFilter === 'all' || Boolean(date && date.slice(0, 10) >= from && date.slice(0, 10) <= to);
  const datedEvents = cityEvents.filter(matchesDate);
  const datedMatches = cityMatches.filter(matchesDate);
  const events = datedEvents.filter((event) => normalizeSearch([event.title, event.category, event.location, event.city].join(' ')).includes(term));
  const visibleMatches = datedMatches.filter((match) => normalizeSearch([match.homeTeam, 'vs', match.awayTeam, match.stadium, match.city, 'Fútbol'].join(' ')).includes(term));
  const showEmptySlots = !term && !selectedCity && dateFilter === 'all';

  return <div className="home">
    <HeroSection search={{ onSearch: setQuery, searchTerm, setSearchTerm, cities, city: selectedCity, onCityChange: setCity, events: datedEvents, matches: datedMatches }} />
    <CategoryNav onReset={() => { setCity(''); setQuery(''); setSearchTerm(''); setDateFilter('all'); }} />
    {!term && <EventSlider events={cityEvents.filter((event) => event.isFeatured !== false)} />}
    <div className="home__date-filters" role="group" aria-label="Filtrar por fecha">
      {dateFilters.map(([value, label]) => (
        <button key={value} type="button" aria-pressed={dateFilter === value} onClick={() => setDateFilter(value)}>{label}</button>
      ))}
    </div>
    {term ? (
      <>
        {events.length > 0 && <FeaturedEvents key={`${term}:${selectedCity}:${dateFilter}`} events={events} title="Resultados de búsqueda" subtitle="" pageSize={8} linkToTickets gallery />}
        {visibleMatches.length > 0 && <FootballEvents events={visibleMatches} />}
      </>
    ) : (
      (events.length > 0 || showEmptySlots) && <FeaturedEvents key={`${selectedCity}:${dateFilter}`} events={events} title="Más eventos" subtitle="" pageSize={20} fillEmptySlots={showEmptySlots} linkToTickets gallery />
    )}
    {!showEmptySlots && events.length === 0 && visibleMatches.length === 0 && <p className="home__empty" role="status">No encontramos eventos con estos filtros.</p>}
  </div>;
}
