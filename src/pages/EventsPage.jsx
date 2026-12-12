import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Sparkles, Ticket, X } from 'lucide-react';
import FeaturedEvents from '../components/FeaturedEvents';
import { featuredEvents, otherEvents, categories as fallbackCategories, normalizeSearch } from '../services/eventService';
import { apiRequest } from '../services/api';
import './EventsPage.css';

const sampleEvents = [...featuredEvents, ...otherEvents];

export default function EventsPage() {
  const [events, setEvents] = useState(sampleEvents);
  const [categories, setCategories] = useState(fallbackCategories.filter((category) => category !== 'Todos'));
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('Todos');

  useEffect(() => {
    let cancelled = false;
    apiRequest('/api/events').then(({ events }) => {
      if (!cancelled) setEvents(events);
    }).catch(() => {});
    apiRequest('/api/categories').then(({ categories }) => {
      if (!cancelled) setCategories(categories.map(({ name }) => name));
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const filteredEvents = useMemo(() => {
    const term = normalizeSearch(query);
    return events.filter((event) => {
      const matchesCategory = activeCategory === 'Todos' || normalizeSearch(event.category || '') === normalizeSearch(activeCategory);
      const matchesSearch = normalizeSearch([event.title, event.category, event.location].join(' ')).includes(term);
      return matchesCategory && matchesSearch;
    });
  }, [events, activeCategory, query]);

  return (
    <main className="events-page">
      <section className="events-page__hero">
        <div className="events-page__hero-inner">
          <span className="events-page__eyebrow"><Sparkles size={15} /> ENCUENTRA TU PRÓXIMO PLAN</span>
          <h1>Todos los eventos, en un solo lugar</h1>
          <p>Busca conciertos, fiestas, deportes y experiencias cerca de ti.</p>
          <label className="events-page__search">
            <Search size={20} aria-hidden="true" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar eventos, artistas o lugares..." aria-label="Buscar eventos" />
            {query && <button type="button" onClick={() => setQuery('')} aria-label="Limpiar búsqueda"><X size={18} /></button>}
          </label>
        </div>
      </section>

      <section className="events-page__catalog" aria-label="Catálogo de eventos">
        <div className="events-page__filters">
          <div className="events-page__chips" aria-label="Filtrar por categoría">
            {['Todos', ...categories].map((category) => normalizeSearch(category) === 'futbol' ? (
              <Link key={category} className="events-page__chip" to="/futbol">{category}</Link>
            ) : (
              <button key={category} type="button" className={activeCategory === category ? 'events-page__chip events-page__chip--active' : 'events-page__chip'} onClick={() => setActiveCategory(category)} aria-pressed={activeCategory === category}>
                {category === 'Todos' && <Ticket size={15} />}{category}
              </button>
            ))}
          </div>
          <p className="events-page__count">{filteredEvents.length} {filteredEvents.length === 1 ? 'evento' : 'eventos'}</p>
        </div>

        {filteredEvents.length ? (
          <FeaturedEvents key={`${activeCategory}:${query}`} events={filteredEvents} title="Explora eventos" subtitle="Elige tu próximo concierto, partido o experiencia." />
        ) : (
          <div className="events-page__empty"><span><Search size={22} /></span><h2>No encontramos eventos</h2><p>Prueba con otra búsqueda o selecciona una categoría diferente.</p><button type="button" onClick={() => { setQuery(''); setActiveCategory('Todos'); }}>Ver todos los eventos</button></div>
        )}
        <div className="events-page__organizer"><div><strong>¿Organizas un evento?</strong><span>Publícalo en Merz Publicidad y llega a más personas.</span></div><Link to="/crear-evento">Publica tu evento</Link></div>
      </section>
    </main>
  );
}
