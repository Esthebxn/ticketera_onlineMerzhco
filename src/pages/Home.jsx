import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import HeroSection from '../components/HeroSection';
import CategoryNav from '../components/CategoryNav';
import FeaturedEvents from '../components/FeaturedEvents';
import EventCard from '../components/EventCard';
import CategoryArtwork from '../../shared/CategoryArtwork';
import { matchingItems, searchItems } from '../services/eventSearch';
import { changeHomeSearch, dateFilters, readHomeSearch } from '../services/homeSearch';
import EventLink from '../components/EventLink';
import EventSlider from '../components/EventSlider';
import FootballEvents from '../components/FootballEvents';
import HomeCollections, { HomeCollection } from '../components/HomeCollections';
import { homeEventCard } from '../../shared/homeCollections';
import PromoBanner from '../components/PromoBanner';
import { bannerDefaults } from '../../shared/bannerDefaults';
import { eventCity, normalizeSearch } from '../services/eventService';
import './Home.css';
import { apiRequest } from '../services/api';

function dateRange(filter) {
  const localDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' }).format(new Date());
  const day = new Date(`${localDate}T12:00:00Z`);
  const offset = filter === 'tomorrow' ? 1 : filter === 'weekend' ? (day.getUTCDay() === 0 ? -1 : 6 - day.getUTCDay()) : 0;
  day.setUTCDate(day.getUTCDate() + offset);
  const start = day.toISOString().slice(0, 10);
  if (filter === 'weekend') day.setUTCDate(day.getUTCDate() + 1);
  return [start, day.toISOString().slice(0, 10)];
}

function SearchResultCard({ event }) {
  if (event.type !== 'poster') return <EventCard event={event} linkToTickets />;
  return (
    <EventLink className="home__poster-result" to={event.href}>
      <CategoryArtwork poster={event.poster} />
      <strong>{event.title}</strong>
      <span>Ver en {event.category} <ArrowRight size={14} aria-hidden="true" /></span>
    </EventLink>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { query, city, dateFilter, page } = readHomeSearch(params);
  const [draft, setDraft] = useState(null);
  const searchTerm = draft?.query === query ? draft.value : query;
  const changeFilters = (changes) => {
    const next = changeHomeSearch(params, changes);
    if (next.toString() !== params.toString()) setParams(next);
    return next;
  };
  const search = (value, suggestion) => {
    setDraft(null);
    // Keep the results in history even when a suggestion opens its detail page directly.
    const next = changeFilters({ query: value });
    if (suggestion) navigate(suggestion.href, { state: { homeSearch: next.toString() } });
  };
  const [allEvents, setAllEvents] = useState([]);
  const [homeCards, setHomeCards] = useState([]);
  const [eventsStatus, setEventsStatus] = useState('loading');
  const [matches, setMatches] = useState([]);
  const [metadata, setMetadata] = useState(null);
  const refreshSearch = useRef(null);
  const [banners, setBanners] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    let eventRequestInFlight = false;
    let pendingRefresh = false;
    const refreshEvents = async () => {
      if (document.hidden || controller.signal.aborted) return;
      if (eventRequestInFlight) { pendingRefresh = true; return; }
      eventRequestInFlight = true;
      try {
        const data = await apiRequest('/api/search-catalog', { signal: controller.signal, cache: 'no-store' });
        if (controller.signal.aborted) return;
        const freshEvents = Array.from(new Map(data.events.map((event) => [String(event.id), {
          ...event,
          isFeatured: Boolean(event.isFeatured),
          currency: event.currency === 'PEN' ? 'S/' : event.currency,
        }])).values());
        setEventsStatus('ready');
        setHomeCards(data.homeCards ?? freshEvents.filter((event) => event.isOnHome));
        setMatches(data.matches);
        setMetadata(data.search);
        setAllEvents((current) => {
          if (!current.length) return freshEvents;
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
        if (!controller.signal.aborted) setEventsStatus((status) => status === 'ready' ? status : 'error');
      } finally {
        eventRequestInFlight = false;
        if (pendingRefresh) {
          pendingRefresh = false;
          refreshEvents();
        }
      }
    };
    refreshSearch.current = refreshEvents;
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('merz-catalog') : null;
    channel?.addEventListener('message', refreshEvents);
    let loadingBanners = false;
    const refreshBanners = async () => {
      if (loadingBanners || document.hidden) return;
      loadingBanners = true;
      try {
        const data = await apiRequest('/api/banners', { signal: controller.signal, cache: 'no-store' });
        if (!controller.signal.aborted) setBanners(data.banners);
      } catch {
        if (!controller.signal.aborted) setBanners((current) => current ?? bannerDefaults);
      } finally {
        loadingBanners = false;
      }
    };
    const refresh = () => {
      refreshEvents();
      refreshBanners();
    };
    refresh();
    const refreshTimer = window.setInterval(refresh, 8000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      controller.abort();
      channel?.close();
      refreshSearch.current = null;
      window.clearInterval(refreshTimer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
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
  const items = searchTerm || term ? searchItems(datedEvents, datedMatches, metadata, !selectedCity && dateFilter === 'all') : [];
  const results = matchingItems(items, term);
  const events = term ? results.filter((item) => item.type !== 'football')
    : homeCards.filter((event) => !selectedCity || normalizeSearch(eventCity(event)) === selectedCity)
      .map((event) => homeEventCard(event)).filter(matchesDate);
  const collectionEvents = datedEvents.filter((event) => event.isInCollections ?? event.isOnHome);
  const visibleMatches = term ? results.filter((item) => item.type === 'football') : datedMatches.filter((match) => match.isInCollections !== false);
  const emptyMessage = eventsStatus === 'loading' ? 'Cargando eventos…'
    : eventsStatus === 'error' ? 'No se pudieron cargar los eventos. Volveremos a intentarlo en unos segundos.'
    : term || selectedCity || dateFilter !== 'all' ? 'No encontramos eventos con estos filtros.'
    : 'Por ahora no hay eventos en inicio.';

  return <div className="home">
    <HeroSection search={{ onSearch: search, searchTerm, setSearchTerm: (value) => setDraft({ query, value }),
      cities, city: selectedCity, onCityChange: (city) => changeFilters({ city }),
      items, status: eventsStatus, onRefresh: () => refreshSearch.current?.() }} />
    <CategoryNav />
    {!term && <>
      <EventSlider events={cityEvents.filter((event) => event.isFeatured !== false)} />
      <PromoBanner placement="top" config={banners?.top} />
    </>}
    <div className="home__date-filters" role="group" aria-label="Filtrar por fecha">
      {dateFilters.map(([value, label]) => (
        <button key={value} type="button" aria-pressed={dateFilter === value} onClick={() => changeFilters({ dateFilter: value })}>{label}</button>
      ))}
    </div>
    {term ? (
      <>
        {events.length > 0 && <FeaturedEvents events={events} title="Resultados de búsqueda" subtitle="" pageSize={8}
          page={page} onPageChange={(page) => changeFilters({ page })} cardComponent={SearchResultCard} gallery />}
        {visibleMatches.length > 0 && <FootballEvents events={visibleMatches} />}
        {!events.length && !visibleMatches.length && <p className="home__empty" role="status">{emptyMessage}</p>}
      </>
    ) : (
      <div className="home__events">
        <HomeCollection key={`${selectedCity}:${dateFilter}`} items={events} title="Eventos" pageSize={events.length} />
        {events.length > 0 || collectionEvents.length > 0 || visibleMatches.length > 0 ? (
          <>
            <PromoBanner placement="middle" config={banners?.middle} />
            <HomeCollections events={collectionEvents} matches={visibleMatches} />
          </>
        ) : <p className="home__empty" role="status">{emptyMessage}</p>}
        <Link className="home__more-events" to="/eventos">VER MÁS <ArrowRight size={18} aria-hidden="true" /></Link>
        <PromoBanner placement="giveaway" config={banners?.giveaway} />
      </div>
    )}
  </div>;
}
