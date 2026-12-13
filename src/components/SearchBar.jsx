import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, MapPin, CalendarDays, Ticket } from 'lucide-react';
import { formatDate, normalizeSearch } from '../services/eventService';
import { matchingItems } from '../services/eventSearch';
import './SearchBar.css';

const shortDate = (value) => {
  if (!value) return '';
  const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? formatDate(value) : new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
};

const SearchBar = ({ onSearch, searchTerm, setSearchTerm, cities, city, onCityChange, items, status, onRefresh }) => {
  const navigate = useNavigate();
  const wrapperRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [focused, setFocused] = useState(false);
  const term = normalizeSearch(searchTerm);
  const isOpen = focused && term.length >= 2;
  const results = isOpen ? matchingItems(items, term) : [];

  useEffect(() => {
    const closeOutside = (event) => { if (!wrapperRef.current?.contains(event.target)) setFocused(false); };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, []);

  const openEvent = (event) => {
    setFocused(false);
    onSearch?.(searchTerm);
    navigate(event.href);
  };
  const handleSubmit = (event) => {
    event.preventDefault();
    onRefresh();
    onSearch?.(searchTerm);
    setFocused(false);
  };
  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && isOpen && activeIndex >= 0 && results[activeIndex]) { event.preventDefault(); openEvent(results[activeIndex]); }
    if (event.key === 'ArrowDown' && results.length) { event.preventDefault(); setActiveIndex((index) => (index + 1) % results.length); }
    if (event.key === 'ArrowUp' && results.length) { event.preventDefault(); setActiveIndex((index) => index <= 0 ? results.length - 1 : index - 1); }
    if (event.key === 'Escape') setFocused(false);
  };

  return <div className="search-bar-wrapper" ref={wrapperRef}>
    <form className="search-bar" onSubmit={handleSubmit} role="search">
      <Search className="search-bar-icon" size={20} />
      <input type="search" className="search-bar-input" placeholder="Evento, artista o lugar" value={searchTerm}
        onChange={(event) => { setSearchTerm(event.target.value); setActiveIndex(-1); setFocused(true); if (!event.target.value.trim()) onSearch?.(''); }}
        onFocus={() => { setFocused(true); setActiveIndex(-1); onRefresh(); }} onKeyDown={handleKeyDown}
        autoComplete="off" aria-label="Buscar eventos" aria-expanded={isOpen} aria-controls="event-search-results" />
      <label className="search-bar-city">
        <MapPin size={17} aria-hidden="true" />
        <select aria-label="Ciudad" value={city} onChange={(event) => { onCityChange(event.target.value); setActiveIndex(-1); setFocused(false); }}>
          <option value="">Todas las ciudades</option>
          {cities.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <button type="submit" className="search-bar-button">Buscar</button>
    </form>
    {isOpen && <section className="search-results" id="event-search-results" aria-label="Resultados de búsqueda">
      <header className="search-results__header" aria-live="polite">{results.length} {results.length === 1 ? 'resultado' : 'resultados'}</header>
      <div className="search-results__list">
        {results.length === 0 && <p className="search-results__message">{status === 'loading' ? 'Buscando eventos…'
          : status === 'error' ? 'No se pudieron cargar los eventos.' : `No encontramos eventos para “${searchTerm}”.`}</p>}
        {results.map((event, index) => <button key={`${event.type}-${event.id}`} className={`search-result ${index === activeIndex ? 'is-active' : ''}`} onMouseEnter={() => setActiveIndex(index)} onMouseDown={(clickEvent) => clickEvent.preventDefault()} onClick={() => openEvent(event)}>
          <span className="search-result__image">{event.image ? <img src={event.image} alt="" /> : <Ticket size={22} />}</span>
          <span className="search-result__copy">
            <strong>{event.title}</strong>
            {event.date && <span className="search-result__date"><CalendarDays size={13} />{shortDate(event.date)}</span>}
            {event.type === 'poster' ? <span className="search-result__location">Afiche de {event.category}</span>
              : <span className="search-result__location"><MapPin size={13} />{event.location || event.city}</span>}
          </span>
        </button>)}
      </div>
    </section>}
  </div>;
};

export default SearchBar;
