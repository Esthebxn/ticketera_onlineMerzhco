import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Heart } from 'lucide-react';
import { apiRequest, getAuthToken } from '../services/api';
import { asFootballEvent, eventDetailsPath, formatEventSchedule, formatPrice } from '../services/eventService';
import './AccountPage.css';

const statusLabels = { pending: 'Pendiente de pago', paid: 'Pagado', cancelled: 'Cancelado', refunded: 'Reembolsado' };

async function favorites(signal) {
  const saved = Object.keys(window.localStorage).filter((key) =>
    /^merz-favorite-(football|event):\d+$/.test(key) && window.localStorage.getItem(key) === '1');
  if (!saved.length) return [];
  const { events, homeCards = [], matches } = await apiRequest('/api/search-catalog', { signal });
  const catalog = new Map([...homeCards, ...events, ...matches.map(asFootballEvent)].map((item) =>
    ['merz-favorite-' + (item.type === 'football' ? 'football' : 'event') + ':' + item.id, item]));
  return Promise.all(saved.map(async (key) => {
    const item = catalog.get(key);
    if (item) return { ...item, key, path: eventDetailsPath(item) };
    if (key.startsWith('merz-favorite-event:')) {
      const id = key.split(':')[1];
      try {
        const { event } = await apiRequest('/api/page-events/' + id, { signal });
        return { ...event, key, path: '/eventos/' + id };
      } catch (error) { if (error.status !== 404) throw error; }
    }
    return { key, title: 'Evento no disponible' };
  }));
}

function Settings({ user, session }) {
  const [name, setName] = useState(user.name);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      if (session !== getAuthToken()) return;
      const { name: updated } = await apiRequest('/api/auth/me', { method: 'PATCH', token: session, body: JSON.stringify({ name }) });
      if (session !== getAuthToken()) return;
      window.localStorage.setItem('merz-user', JSON.stringify({ ...user, name: updated }));
      window.dispatchEvent(new window.Event('merz-account'));
      setName(updated);
      setMessage('Nombre actualizado.');
    } catch (error) { setMessage(error.message); }
    finally { setSaving(false); }
  };
  return <form className="account-settings" onSubmit={save}>
    <label>Nombre completo<input value={name} autoComplete="name" required minLength={2} maxLength={120} disabled={saving}
      onChange={(event) => { setName(event.target.value); setMessage(''); }} /></label>
    <label>Correo electrónico<input value={user.email} readOnly /></label>
    <button className="account-action" disabled={saving}>{saving ? 'Guardando…' : 'Guardar cambios'}</button>
    {message && <p role="status">{message}</p>}
  </form>;
}

async function loadSection(path, signal) {
  if (path === '/ajustes-cuenta') return (await apiRequest('/api/auth/me', { signal })).user;
  if (path === '/favoritos') return favorites(signal);
  if (path === '/abonados') return [];
  const { orders } = await apiRequest('/api/auth/me/orders', { signal });
  if (path === '/historial-compras') return orders;
  return orders.filter((order) => order.status === 'paid').map((order) => ({
    ...order, items: order.items.filter(({ itemType }) => itemType === 'event' || itemType === 'football'),
  })).filter(({ items }) => items.length);
}

const emptyMessages = {
  '/cuenta': 'Aquí aparecerán tus entradas cuando se confirme el pago.',
  '/historial-compras': 'Todavía no has registrado pedidos.',
  '/favoritos': 'Pulsa el corazón en la página de un evento para guardarlo en este navegador.',
  '/abonados': 'Merz aún no ofrece abonos. Puedes consultar las entradas de cada evento por separado.',
};

export default function AccountPage({ section: { path, label, icon: Icon } }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const session = getAuthToken();
  useEffect(() => {
    if (!session) {
      window.sessionStorage.setItem('merz-return-to', path);
      navigate('/iniciar-sesion', { replace: true });
      return;
    }
    const controller = new AbortController();
    loadSection(path, controller.signal).then((result) => {
      if (!controller.signal.aborted) setData(result);
    }).catch((failure) => {
      if (!controller.signal.aborted) setError(failure.message);
    });
    return () => controller.abort();
  }, [path, session, navigate]);
  if (!session) return null;
  const remove = (key) => {
    window.localStorage.removeItem(key);
    setData((items) => items.filter((item) => item.key !== key));
  };
  return <section className="account-page">
    <Link to="/" className="account-back"><ArrowLeft size={17} />Volver al inicio</Link>
    <h1><Icon size={28} />{label}</h1>
    {error ? <p role="alert">{error}</p> : !data ? <p role="status">Cargando…</p>
      : path === '/ajustes-cuenta' ? <Settings user={data} session={session} />
      : !data.length ? <div className="account-empty">
        <p>{emptyMessages[path]}</p>
        {path === '/abonados' ? <Link className="account-action" to="/cuenta">Ver mis entradas</Link>
          : <Link className="account-action" to="/eventos">Explorar eventos</Link>}
      </div> : path === '/favoritos' ? data.map((item) =>
        <article key={item.key} className="account-row">
          {item.path ? <Link to={item.path} state={{ fromFavorites: true }}>{item.title}<small>{formatEventSchedule(item.date, item.time)}</small></Link> : item.title}
          <button type="button" aria-label={'Quitar de favoritos ' + item.title} onClick={() => remove(item.key)}>
            <Heart fill="currentColor" size={20} />
          </button>
        </article>)
        : data.map((order) => <article className="account-order" key={order.id}>
          <header><strong>Pedido ME-{order.id}</strong>
            <span>{new Date(order.createdAt).toLocaleDateString('es-PE', { timeZone: 'America/Lima' })}</span>
            <span>{statusLabels[order.status]}</span>
            {path === '/historial-compras' && <strong>{formatPrice(order.total, order.currency)}</strong>}
          </header>
          {order.items.map((item) => <div key={item.lineId}>{item.quantity} × {item.title}{item.ticketZone && ' · ' + item.ticketZone}</div>)}
          {path === '/cuenta' && <Link to="/ayuda/articulo/mis-entradas">Cómo recibir mis entradas</Link>}
        </article>)}
  </section>;
}
