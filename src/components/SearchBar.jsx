import { useRef, useState } from 'react';
import { Search, MapPin, CalendarDays, Ticket } from 'lucide-react';
import { formatDate, normalizeSearch } from '../services/eventService';
import { matchingItems } from '../services/eventSearch';
import { cardKey } from '../../shared/categoryLayout';
import './SearchBar.css';

// Unlinked posters use their position as ID. A different poster may later occupy that position.
const optionKey = (item) => item.type === 'poster' ? cardKey(item) + ':' + item.image : cardKey(item);

const shortDate = (value) => {
  if (!value) return '';
  const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? formatDate(value) : new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
};

const SearchBar = ({ onSearch, searchTerm, setSearchTerm, cities, city, onCityChange, items, status, onRefresh }) => {
  const listRef = useRef(null);
  const [activeKey, setActiveKey] = useState(null);
  const [focused, setFocused] = useState(false);
  const term = normalizeSearch(searchTerm);
  const isOpen = focused && term.length >= 2;
  const results = isOpen ? matchingItems(items, term) : [];
  // Publications can change the order while the user is navigating the list.
  const activeIndex = results.findIndex((item) => optionKey(item) === activeKey);

  const close = () => {
    setFocused(false);
    setActiveKey(null);
  };
  const openEvent = (event) => {
    close();
    onSearch(searchTerm, event);
  };
  const handleSubmit = (event) => {
    event.preventDefault();
    onRefresh();
    onSearch(searchTerm);
    close();
  };
  const handleKeyDown = (event) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault();
      openEvent(results[activeIndex]);
    } else if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      close();
    } else if (term.length >= 2 && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      setFocused(true);
      if (!results.length) return;
      const next = event.key === 'ArrowDown' ? (activeIndex + 1) % results.length
        : activeIndex <= 0 ? results.length - 1 : activeIndex - 1;
      setActiveKey(optionKey(results[next]));
      listRef.current.children[next].scrollIntoView({ block: 'nearest' });
    }
  };

  return <div className="search-bar-wrapper">
    <form className="search-bar" onSubmit={handleSubmit} role="search">
      <Search className="search-bar-icon" size={20} />
      <input type="search" className="search-bar-input" placeholder="Evento, artista o lugar" value={searchTerm}
        onChange={(event) => { setSearchTerm(event.target.value); setActiveKey(null); setFocused(true); if (!event.target.value.trim()) onSearch(''); }}
        onFocus={() => { setFocused(true); onRefresh(); }} onClick={() => setFocused(true)} onBlur={close} onKeyDown={handleKeyDown}
        autoComplete="off" role="combobox" aria-label="Buscar eventos" aria-expanded={isOpen} aria-autocomplete="list"
        aria-controls={isOpen ? 'event-search-results' : undefined}
        aria-activedescendant={activeIndex >= 0 ? 'event-option-' + activeIndex : undefined} />
      <label className="search-bar-city">
        <MapPin size={17} aria-hidden="true" />
        <select aria-label="Ciudad" value={city} onChange={(event) => onCityChange(event.target.value)}>
          <option value="">Todas las ciudades</option>
          {cities.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <button type="submit" className="search-bar-button">Buscar</button>
    </form>
    {isOpen && <section className="search-results" aria-label="Resultados de búsqueda">
      <header className="search-results__header" aria-live="polite">{results.length} {results.length === 1 ? 'resultado' : 'resultados'}</header>
      {results.length === 0 && <p className="search-results__message" role="status">{status === 'loading' ? 'Buscando eventos…'
        : status === 'error' ? 'No se pudieron cargar los eventos.' : `No encontramos eventos para “${searchTerm}”.`}</p>}
      <div ref={listRef} className="search-results__list" id="event-search-results" role="listbox" aria-label="Sugerencias">
        {results.map((event, index) => <button key={optionKey(event)} type="button" role="option" tabIndex={-1}
          id={'event-option-' + index} aria-selected={index === activeIndex}
          className={`search-result ${index === activeIndex ? 'is-active' : ''}`}
          onMouseMove={() => setActiveKey(optionKey(event))} onMouseDown={(clickEvent) => clickEvent.preventDefault()} onClick={() => openEvent(event)}>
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
