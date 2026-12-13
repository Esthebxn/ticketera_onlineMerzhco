import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { apiRequest } from '../services/api';
import { categories as defaultCategories } from '../services/eventService';
import './PublishEventPage.css';

const services = [
  ['Venta digital de entradas', 'Vende entradas por internet y controla el ingreso con códigos QR.'],
  ['Pauta publicitaria en redes sociales', 'Promociona tu evento con anuncios dirigidos a tu público.'],
  ['Contenido digital', 'Crea piezas gráficas y videos para difundir tu evento en redes sociales.'],
  ['Tickets y precintos impresos con QR', 'Identifica a los asistentes y valida sus accesos con entradas y precintos impresos.'],
  ['Ticketing para eventos privados'],
];

const whatsapp = (import.meta.env.VITE_WHATSAPP_NUMBER || '').replace(/\D/g, '');

function ExecutiveLink() {
  const content = <>
    <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 17a10 10 0 1 1 3 3L2 22Z" />
      <path fill="currentColor" stroke="none" d="M8 6.6c.4-.3 1-.2 1.2.2l1.2 2.7c.2.4-.1.8-.9 1.6.9 1.8 2.1 2.8 3.9 3.5l1.1-1.3c.2-.3.6-.3.9-.2l2.3 1.2c.4.2.5.5.4.9-.3 1.6-1.6 2.5-3.1 2.4-3.8-.4-8.2-4.2-8.7-8.1-.2-1.1.6-2.4 1.7-2.9Z" />
    </svg>
    Hablar con ejecutivo
  </>;
  const className = 'publish-event__button publish-event__executive';
  return whatsapp
    ? <a className={className} href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer">{content}</a>
    : <Link className={className} to="/contacto">{content}</Link>;
}

function ServiceChoice({ name, description }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div>
      <div className="publish-event__service">
        <label><input type="checkbox" name="services" value={name} />{name}</label>
        {description && <button type="button" aria-expanded={expanded}
          aria-label={`${expanded ? 'Ocultar' : 'Ver'} detalle de ${name}`}
          onClick={() => setExpanded(!expanded)}>{expanded ? 'ocultar detalle' : 'ver detalle'}</button>}
      </div>
      {expanded && <p className="publish-event__detail">{description}</p>}
    </div>
  );
}

export default function PublishEventPage() {
  const [categories, setCategories] = useState(() => defaultCategories.filter((name) => name !== 'Todos'));
  const [districts, setDistricts] = useState([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest('/api/categories', { signal: controller.signal })
      .then(({ categories }) => {
        if (categories.length) setCategories(categories.map(({ name }) => name));
      })
      .catch(() => {});
    // Ubigeos de Perú (CC0): https://github.com/RitchieRD/ubigeos-peru-data
    import('../data/peruDistricts.json').then(({ default: names }) => setDistricts(names));
    return () => controller.abort();
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (sending) return;
    const form = new FormData(event.currentTarget);
    const values = Object.fromEntries(form);
    const data = { ...values, services: form.getAll('services'), accepted: form.has('accepted') };
    setSending(true);
    setError('');
    try {
      await apiRequest('/api/event-inquiries', { method: 'POST', body: JSON.stringify(data) });
      setSent({ date: data.date, location: data.location, contactPhone: data.phone, category: data.category });
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch (err) {
      setError(err.message || 'No pudimos enviar tu solicitud. Inténtalo de nuevo.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="publish-event">
      {sent ? (
        <section className="publish-event__form" role="status">
          <h1>Solicitud enviada</h1>
          <p>Recibimos tus datos de contacto y la información de tu evento.</p>
          <Link className="publish-event__button" to="/crear-evento/detalles" state={{ inquiry: sent }}>Completar la publicación</Link>
          <Link to="/">Volver al inicio</Link>
        </section>
      ) : (
        <form className="publish-event__form" onSubmit={submit} aria-label="Publica tu evento">
          <h1>Datos de contacto</h1>
          <label className="publish-event__field">Nombres y apellidos*
            <input name="name" autoComplete="name" minLength={2} maxLength={120} required />
          </label>
          <label className="publish-event__field">Teléfono*
            <input name="phone" type="tel" autoComplete="tel" minLength={7} maxLength={30} required />
          </label>
          <label className="publish-event__field">Correo electrónico*
            <input name="email" type="email" autoComplete="email" maxLength={254} required />
          </label>

          <h2>Datos del evento</h2>
          <label className="publish-event__field">Categoría
            <span className="publish-event__select">
              <select name="category" defaultValue="">
                <option value="">Seleccione una opción</option>
                {categories.map((name) => <option key={name}>{name}</option>)}
                {!categories.includes('Otra') && <option>Otra</option>}
              </select>
              <ChevronDown aria-hidden="true" />
            </span>
          </label>
          <label className="publish-event__field">Fecha del evento*
            <input name="date" type="date" required />
          </label>
          <label className="publish-event__field publish-event__city">Ciudad donde realizará el evento*
            <small>Departamento / Provincia / Distrito</small>
            <span className="publish-event__select">
              <input name="location" list="publish-districts" placeholder="Seleccione su Distrito"
                autoComplete="off" maxLength={240} required />
              <ChevronDown aria-hidden="true" />
            </span>
          </label>
          <datalist id="publish-districts">
            {districts.map((district) => <option key={district} value={district} />)}
          </datalist>

          <fieldset className="publish-event__services">
            <legend>Selecciona los servicios que estás buscando:</legend>
            {services.map(([name, description]) => <ServiceChoice key={name} name={name} description={description} />)}
          </fieldset>
          <label className="publish-event__terms">
            <input type="checkbox" name="accepted" required /> Declaro que he leído y acepto los{' '}
            <Link to="/terminos" target="_blank" rel="noopener noreferrer">Términos y condiciones</Link> y{' '}
            <Link to="/privacidad" target="_blank" rel="noopener noreferrer">Política de Privacidad</Link> de Merz Publicidad.
          </label>
          {error && <p role="alert" className="publish-event__error">{error}</p>}
          <button className="publish-event__button" type="submit" disabled={sending}>{sending ? 'Enviando…' : 'Enviar'}</button>
          <ExecutiveLink />
        </form>
      )}
    </div>
  );
}
