import { useState } from 'react';
import SliderArtwork from '../../shared/SliderArtwork';
import { clean } from './format';
import { ArrowUpRight, CalendarDays, ChevronRight, CircleAlert, Image, Search, Tags, Ticket, X } from 'lucide-react';

export function Brand() {
  return <span className="admin-brand"><span><Ticket size={24} strokeWidth={2.3} /></span>Merz Publicidad</span>;
}

export function Heading({ title, description, children }) {
  return <div className="admin-page-title">
    <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
    {children}
  </div>;
}

export function Poster({ src, name = '', alt = '', slider = false }) {
  const [failed, setFailed] = useState('');
  if (!src || failed === src) {
    return <span className="admin-poster admin-poster--empty" title={name}>{name ? <Ticket size={23} /> : <Image size={23} />}</span>;
  }
  if (slider) return <SliderArtwork frameClass="admin-poster" src={src} alt={alt} onError={() => setFailed(src)} />;
  return <img className="admin-poster" src={src} alt={alt} onError={() => setFailed(src)} loading="lazy" />;
}

export function LocalUploadPicker({ images, selected, onSelect, label }) {
  return <details className="admin-upload-picker">
    <summary>{label} ({images.length})</summary>
    {images.length === 0 ? <p>Aún no hay imágenes en la biblioteca.</p> :
      <div className="admin-upload-picker-grid">
        {images.map((image) => {
          const name = image.originalName || image.name || image.url.split('/').pop();
          return <button type="button" aria-pressed={selected === image.url} key={image.id || image.url}
            onClick={() => onSelect(image.url)} title={name}><Poster src={image.url} /><span>{name}</span></button>;
        })}
      </div>}
  </details>;
}

export function Empty({ children, icon: Icon = CalendarDays }) {
  return <div className="admin-empty"><Icon size={27} aria-hidden="true" /><span>{children}</span></div>;
}

export function SearchBox({ value, onChange, placeholder }) {
  return <label className="admin-search">
    <Search size={17} aria-hidden="true" />
    <input type="search" aria-label={placeholder} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
  </label>;
}

export function Confirmation({ action, onClose }) {
  const [busy, setBusy] = useState(false);
  const accept = async () => {
    setBusy(true);
    try { await action.run(); } finally { onClose(); }
  };
  return <section className="admin-confirm" role="alert">
    <CircleAlert size={22} /><div><strong>{action.title}</strong><p>{action.text}</p></div>
    <footer>
      <button type="button" className="admin-secondary" onClick={onClose} disabled={busy}>Cancelar</button>
      <button type="button" className="admin-primary" onClick={accept} disabled={busy}>{busy ? 'Guardando…' : action.label}</button>
    </footer>
  </section>;
}

export function SearchResults({ query, items, events, categories, onNavigate, onEdit, onCategory, close }) {
  const matches = (label) => clean(label).includes(clean(query));
  const results = [
    ...items.filter(({ label }) => matches(label)).map(({ id, label, icon }) =>
      ({ label, icon, hint: 'Sección', go: () => onNavigate(id) })),
    ...events.filter((event) => matches([event.title, event.category, event.location].join(' '))).map((event) =>
      ({ label: event.title, icon: CalendarDays, hint: 'Editar evento', go: () => onEdit(event) })),
    ...categories.filter((item) => matches(item.name)).map((item) =>
      ({ label: item.name, icon: Tags, hint: 'Categoría', go: () => onCategory(item.slug) })),
  ];
  return <section className="admin-panel">
    <div className="admin-panel__head">
      <h2>Resultados para «{query}»</h2>
      <button type="button" className="admin-text-button" onClick={close}><X size={15} /> Cerrar búsqueda</button>
    </div>
    <div className="admin-finder__list">
      {!results.length && <Empty icon={Search}>Sin coincidencias</Empty>}
      {results.map(({ label, icon: Icon, hint, go }, i) => (
        <button key={i} onClick={() => { close(); go(); }}>
          <Icon size={17} /><span>{label}</span><small>{hint}</small><ChevronRight size={15} />
        </button>
      ))}
    </div>
  </section>;
}

export function ViewSite({ href, children = 'Ver sitio' }) {
  return <a className="admin-secondary" href={href} target="_blank" rel="noreferrer">{children}<ArrowUpRight size={16} /></a>;
}
