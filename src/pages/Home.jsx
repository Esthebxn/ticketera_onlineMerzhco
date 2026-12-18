import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import HeroSection from '../components/HeroSection';
import CategoryNav from '../components/CategoryNav';
import FeaturedEvents from '../components/FeaturedEvents';
import EventCard from '../components/EventCard';
import CategoryArtwork from '../../shared/CategoryArtwork';
import { matchingItems, searchItems } from '../services/eventSearch';
import { changeHomeSearch, readHomeSearch } from '../services/homeSearch';
import EventLink from '../components/EventLink';
import EventSlider from '../components/EventSlider';
import FootballEvents from '../components/FootballEvents';
import HomeCollections, { HomeCollection } from '../components/HomeCollections';
import { homeEventCard } from '../../shared/homeCollections';
import PromoBanner from '../components/PromoBanner';
import { bannerDefaults } from '../../shared/bannerDefaults';
import { normalizeSearch } from '../services/eventService';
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
  const { query, dateFilter, page } = readHomeSearch(params);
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
  const dateFilterStrip = useRef(null);
  const [quickFilter, setQuickFilter] = useState(null);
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
  const [from, to] = dateRange(dateFilter);
  const matchesDate = ({ date }) => dateFilter === 'all' || Boolean(date && date.slice(0, 10) >= from && date.slice(0, 10) <= to);
  const datedEvents = allEvents.filter(matchesDate);
  const datedMatches = matches.filter(matchesDate);
  const items = searchTerm || term ? searchItems(datedEvents, datedMatches, metadata, dateFilter === 'all') : [];
  const results = matchingItems(items, term);
  const homeQuickTabs = [
    { id: 'all', label: 'Todos', dateFilter: 'all' },
    { id: 'today', label: '¡Hoy!', dateFilter: 'today' },
    { id: 'tomorrow', label: 'Mañana', dateFilter: 'tomorrow' },
    { id: 'popular', label: '¡Más Populares!', popular: true },
    { id: 'weekend', label: 'Este Fin de Semana', dateFilter: 'weekend' },
    { id: 'newyear', label: 'Año Nuevo 2027', keywords: ['ano nuevo', '2027'] },
    { id: 'international', label: 'Eventos Internacionales', keywords: ['internacional'] },
    { id: 'veranazo', label: 'Veranazo', keywords: ['veran'] },
    { id: 'rustica', label: 'Rustica', keywords: ['rustica'] },
    { id: 'copera', label: 'Tradición Copera 2026', keywords: ['copera', 'tradicion'] },
    { id: 'chepita', label: 'Villa Chepita', keywords: ['chepita'] },
  ];
  const activeTabIndex = Math.max(0, homeQuickTabs.findIndex((tab) => (
    tab.dateFilter ? !quickFilter && dateFilter === tab.dateFilter : quickFilter === tab.id
  )));
  const activeQuick = homeQuickTabs.find((tab) => tab.id === quickFilter);
  const matchesQuickTab = (item) => {
    if (!activeQuick) return true;
    if (activeQuick.popular) return item.isFeatured !== false;
    const text = normalizeSearch([item.title, item.category, item.location, item.stadium, item.city].filter(Boolean).join(' '));
    return activeQuick.keywords.some((keyword) => text.includes(keyword));
  };
  const selectQuickTab = (tab) => {
    if (tab.dateFilter) {
      setQuickFilter(null);
      changeFilters({ dateFilter: tab.dateFilter });
      return;
    }
    setQuickFilter(tab.id);
    if (dateFilter !== 'all') changeFilters({ dateFilter: 'all' });
  };
  const stepQuickTab = (direction) => {
    const nextIndex = Math.max(0, Math.min(homeQuickTabs.length - 1, activeTabIndex + direction));
    if (nextIndex === activeTabIndex) return;
    selectQuickTab(homeQuickTabs[nextIndex]);
    dateFilterStrip.current?.children?.[nextIndex]?.scrollIntoView?.({
      inline: 'nearest', block: 'nearest', behavior: 'smooth',
    });
  };
  const isFiltered = dateFilter !== 'all' || Boolean(quickFilter);

  const events = (term ? results.filter((item) => item.type !== 'football')
    : homeCards.map((event) => homeEventCard(event)).filter(matchesDate)).filter(matchesQuickTab);
  const collectionEvents = datedEvents.filter((event) => event.isInCollections ?? event.isOnHome).filter(matchesQuickTab);
  const visibleMatches = (term ? results.filter((item) => item.type === 'football') : datedMatches.filter((match) => match.isInCollections !== false)).filter(matchesQuickTab);
  const emptyMessage = eventsStatus === 'loading' ? 'Cargando eventos…'
    : eventsStatus === 'error' ? 'No se pudieron cargar los eventos. Volveremos a intentarlo en unos segundos.'
    : term || dateFilter !== 'all' || quickFilter ? 'No encontramos eventos con estos filtros.'
    : 'Por ahora no hay eventos en inicio.';

  return <div className="home">
    <HeroSection search={{ onSearch: search, searchTerm, setSearchTerm: (value) => setDraft({ query, value }),
      items, status: eventsStatus, onRefresh: () => refreshSearch.current?.() }} />
    <CategoryNav />
    {!term && <>
      <EventSlider events={allEvents.filter((event) => event.isFeatured !== false)} />
      <PromoBanner placement="top" config={banners?.top} />
    </>}
    <div className="home__date-bar">
      <button type="button" className="home__date-arrow" aria-label="Filtro anterior"
        disabled={activeTabIndex <= 0} onClick={() => stepQuickTab(-1)}>
        <ChevronLeft size={16} aria-hidden="true" />
      </button>
      <div ref={dateFilterStrip} className="home__date-filters" role="group" aria-label="Filtrar por fecha">
        {homeQuickTabs.map((tab) => {
          const pressed = tab.dateFilter ? !quickFilter && dateFilter === tab.dateFilter : quickFilter === tab.id;
          return (
            <button key={tab.id} type="button" aria-pressed={pressed} onClick={() => selectQuickTab(tab)}>
              {tab.label}
            </button>
          );
        })}
      </div>
      <button type="button" className="home__date-arrow" aria-label="Siguiente filtro"
        disabled={activeTabIndex >= homeQuickTabs.length - 1} onClick={() => stepQuickTab(1)}>
        <ChevronRight size={16} aria-hidden="true" />
      </button>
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
        <HomeCollection key={dateFilter} items={events} title="Eventos" pageSize={events.length} />
        {events.length > 0 || collectionEvents.length > 0 || visibleMatches.length > 0 ? (
          <>
            {!isFiltered && <PromoBanner placement="middle" config={banners?.middle} />}
            <HomeCollections events={collectionEvents} matches={visibleMatches} />
          </>
        ) : <p className="home__empty" role="status">{emptyMessage}</p>}
        <Link className="home__more-events" to="/eventos">VER MÁS <ArrowRight size={18} aria-hidden="true" /></Link>
        <PromoBanner placement="giveaway" config={banners?.giveaway} />
      </div>
    )}
  </div>;
}
