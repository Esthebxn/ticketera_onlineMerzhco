import { useState } from 'react';
import {
  ArrowRight, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, FileText, ImagePlus,
  Images, MapPin, Pencil, Plus, Tags, Trophy, X,
} from 'lucide-react';
import { Heading, Empty, Poster } from './AdminUI';
import { dateLabel, price } from './format';

const isoDay = (date) => date.toISOString().slice(0, 10);
const inLima = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' });
const dayName = new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const monthName = new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const weekdays = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

function Calendar({ entries, selected, onSelect, today }) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const [year, index] = month.split('-').map(Number);
  const first = new Date(Date.UTC(year, index - 1, 1));
  const start = (first.getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(year, index, 0)).getUTCDate();
  const marked = new Set(entries.map(({ date }) => date));
  const changeMonth = (delta) => {
    setMonth(isoDay(new Date(Date.UTC(year, index - 1 + delta, 1))).slice(0, 7));
    onSelect('');
  };
  return <section className="admin-panel admin-calendar">
    <div className="admin-panel__head">
      <h2>Calendario</h2>
      <button className="admin-text-button" onClick={() => { setMonth(today.slice(0, 7)); onSelect(today); }}>Hoy</button>
    </div>
    <div className="admin-month">
      <strong aria-live="polite">{monthName.format(first)}</strong>
      <button className="admin-icon" aria-label="Mes anterior" onClick={() => changeMonth(-1)}><ChevronLeft size={17} /></button>
      <button className="admin-icon" aria-label="Mes siguiente" onClick={() => changeMonth(1)}><ChevronRight size={17} /></button>
    </div>
    <div className="admin-days">
      {weekdays.map((day) => <span key={day}>{day}</span>)}
      {Array.from({ length: count }, (_, i) => {
        const day = month + '-' + String(i + 1).padStart(2, '0');
        return <button type="button" key={day} style={i === 0 ? { gridColumnStart: start + 1 } : undefined}
          className={marked.has(day) ? 'has-event' : ''}
          aria-label={dateLabel(day) + (marked.has(day) ? ', con eventos' : '')}
          aria-current={day === today ? 'date' : undefined} aria-pressed={selected === day}
          onClick={() => onSelect(day === selected ? '' : day)}>{i + 1}</button>;
      })}
    </div>
    <div className="admin-calendar__legend"><i />Día con eventos o partidos</div>
  </section>;
}

export default function DashboardOverview({ events, categories, matches, submissions, onNavigate, onAdd, onEdit }) {
  const [selected, setSelected] = useState('');
  const [today] = useState(() => inLima.format(new Date()));
  const entries = [
    ...events,
    ...matches.map((item) => ({
      ...item, match: true, title: item.homeTeam + ' vs ' + item.awayTeam,
      location: [item.stadium, item.city].filter(Boolean).join(', '),
    })),
  ].sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
  const filtered = entries.filter((item) => selected ? item.date === selected : item.date >= today);
  const shown = selected ? filtered : filtered.slice(0, 5);
  const pending = submissions.filter((item) => !['approved', 'rejected'].includes(item.status)).length;
  const stats = [
    ['events', CalendarDays, 'Eventos publicados', events.length],
    ['categories', Tags, 'Categorías', categories.length],
    ['slider', Images, 'En el carrusel', events.filter((event) => event.isFeatured).length],
    ['football', Trophy, 'Partidos', matches.length],
  ];
  const shortcuts = [
    ['categoryPages', Tags, 'Publicar por categoría'],
    ['images', ImagePlus, 'Subir imágenes'],
    ['slider', Images, 'Editar carrusel'],
    ['submissions', FileText, 'Revisar propuestas'],
  ];
  return <>
    <Heading title="Resumen general" description={dayName.format(new Date(today + 'T12:00:00'))}>
      <button className="admin-primary" onClick={onAdd}><Plus size={18} /> Crear evento</button>
    </Heading>
    <div className="admin-stat-grid">
      {stats.map(([id, Icon, label, count]) => (
        <button key={id} className="admin-stat" data-kind={id} onClick={() => onNavigate(id)}>
          <span className="admin-stat__icon"><Icon size={22} /></span>
          <span><small>{label}</small><strong>{count}</strong></span>
          <ArrowUpRight size={16} aria-hidden="true" />
        </button>
      ))}
    </div>
    <div className="admin-overview-grid">
      <section className="admin-panel admin-agenda">
        <div className="admin-panel__head">
          <h2>{selected ? dateLabel(selected) : 'Próximos eventos'}</h2>
          {selected
            ? <button className="admin-text-button" onClick={() => setSelected('')}>Quitar filtro <X size={15} /></button>
            : <button className="admin-text-button" onClick={() => onNavigate('categoryPages')}>Ver todos <ArrowRight size={15} /></button>}
        </div>
        {!shown.length && <Empty>{selected ? 'No hay actividades para este día.' : 'No hay eventos próximos.'}</Empty>}
        {shown.map((item) => <button className="admin-agenda__row" key={(item.match ? 'match' : 'event') + item.id}
          onClick={() => item.match ? onNavigate('football') : onEdit(item)}>
          {item.match ? <span className="admin-match-mark"><Trophy size={20} /></span> : <Poster src={item.image} name={item.title} />}
          <span className="admin-agenda__info">
            <strong title={item.title}>{item.title}</strong>
            <small><MapPin size={13} /><span>{item.location}</span></small>
          </span>
          <span className="admin-agenda__date">{dateLabel(item.date)}<small>{item.time?.slice(0, 5) || 'Por confirmar'}</small></span>
          <span className="admin-agenda__price">{price(item.price, item.currency)}</span>
          {item.match ? <ChevronRight size={16} /> : <Pencil size={15} />}
        </button>)}
      </section>
      <Calendar entries={entries} selected={selected} onSelect={setSelected} today={today} />
    </div>
    <section className="admin-shortcuts">
      <h2>Accesos rápidos</h2>
      <div>{shortcuts.map(([id, Icon, label]) =>
        <button key={id} onClick={() => onNavigate(id)}><Icon size={19} /><span>{label}</span>
          {id === 'submissions' && pending > 0 && <small>{pending}</small>}
          <ChevronRight size={15} />
        </button>
      )}</div>
    </section>
  </>;
}
