import { useEffect, useState } from 'react';
import { FileText, ShoppingCart, Users, X } from 'lucide-react';
import { apiRequest } from './api';
import { Heading, Empty, Poster, SearchBox } from './AdminUI';
import { clean, dateLabel, price } from './format';

const orderStates = { pending: 'Pendiente', paid: 'Pagado', cancelled: 'Cancelado', refunded: 'Reembolsado' };
const proposalStates = {
  awaiting_payment: 'Por iniciar pago', payment_pending: 'Pago pendiente', payment_confirmed: 'Pago verificado',
  awaiting_review: 'Por revisar', approved: 'Publicada', rejected: 'Rechazada',
};

function useRecords(resource) {
  const [records, setRecords] = useState([]);
  const [status, setStatus] = useState('Cargando…');
  useEffect(() => {
    const controller = new AbortController();
    apiRequest('/api/' + resource, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) { setRecords(data[resource]); setStatus(''); } })
      .catch((err) => { if (!controller.signal.aborted) setStatus(err.message); });
    return () => controller.abort();
  }, [resource]);
  return [records, setRecords, status];
}

function Filter({ value, onChange, options }) {
  return <select aria-label="Filtrar por estado" value={value} onChange={(e) => onChange(e.target.value)}>
    <option value="">Todos los estados</option>
    {Object.entries(options).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
  </select>;
}

export function UsersPanel({ onRoleChange }) {
  const [users, setUsers, message] = useRecords('users');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(null);
  const filtered = users.filter((user) => clean(user.name + ' ' + user.email).includes(clean(search)));
  const update = async (id, role) => {
    setBusy(id);
    try {
      if (await onRoleChange(id, role)) {
        setUsers((current) => current.map((item) => item.id === id ? { ...item, role } : item));
      }
    } finally { setBusy(null); }
  };
  return <>
    <Heading title="Usuarios" description="Consulta las cuentas registradas y administra sus permisos." />
    <section className="admin-panel">
      <div className="admin-table-tools">
        <SearchBox value={search} onChange={setSearch} placeholder="Buscar nombre o correo" />
        <small>{filtered.length} {filtered.length === 1 ? 'cuenta' : 'cuentas'}</small>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead><tr><th>Nombre</th><th>Correo</th><th>Perfil</th><th>Registro</th></tr></thead>
          <tbody>{filtered.map((user) => <tr key={user.id}>
            <td data-label="Nombre"><div className="admin-event-cell"><span className="admin-avatar">{user.name?.[0]?.toUpperCase()}</span><b>{user.name}</b></div></td>
            <td data-label="Correo">{user.email}</td>
            <td data-label="Perfil"><select disabled={busy !== null} aria-label={'Perfil de ' + user.name} value={user.role}
              onChange={(e) => update(user.id, e.target.value)}>
              <option value="user">Usuario</option><option value="admin">Administrador</option>
            </select></td>
            <td data-label="Registro">{dateLabel(user.createdAt)}</td>
          </tr>)}</tbody>
        </table>
        {!filtered.length && <Empty icon={Users}>{message || 'No se encontraron usuarios.'}</Empty>}
      </div>
    </section>
  </>;
}

export function OrdersPanel() {
  const [orders, , message] = useRecords('orders');
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const filtered = orders.filter((order) => (!filter || order.status === filter)
    && clean(['ME-' + order.id, order.customerName, order.customerEmail].join(' ')).includes(clean(search)));
  return <>
    <Heading title="Pedidos" description="Consulta los pedidos y comprueba su estado de pago." />
    <section className="admin-panel">
      <div className="admin-table-tools">
        <SearchBox value={search} onChange={setSearch} placeholder="Buscar pedido o cliente" />
        <Filter options={orderStates} value={filter} onChange={setFilter} />
        <small>{filtered.length} {filtered.length === 1 ? 'pedido' : 'pedidos'}</small>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead><tr><th>Pedido</th><th>Cliente</th><th>Fecha</th><th>Total</th><th>Estado</th></tr></thead>
          <tbody>{filtered.map((order) => <tr key={order.id}>
            <td data-label="Pedido"><b>ME-{order.id}</b></td>
            <td data-label="Cliente">{order.customerName}<small>{order.customerEmail}</small></td>
            <td data-label="Fecha">{dateLabel(order.createdAt)}</td><td data-label="Total">{price(order.total, order.currency)}</td>
            <td data-label="Estado"><span className="admin-badge" data-state={order.status}>{orderStates[order.status] || order.status}</span></td>
          </tr>)}</tbody>
        </table>
        {!filtered.length && <Empty icon={ShoppingCart}>{message || (orders.length ? 'No hay pedidos con estos filtros.' : 'Todavía no hay pedidos.')}</Empty>}
      </div>
    </section>
  </>;
}

function InquiriesPanel({ inquiries }) {
  if (!inquiries.length) return null;
  return (
    <section className="admin-panel">
      <div className="admin-panel__head"><h2>Solicitudes de contacto</h2></div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead><tr><th>CONTACTO</th><th>TELÉFONO</th><th>EVENTO</th><th>UBICACIÓN</th><th>SERVICIOS</th></tr></thead>
          <tbody>
            {inquiries.map((item) => (
              <tr key={item.id}>
                <td data-label="Contacto"><b>{item.name}</b><small className="admin-cell-sub">{item.email}</small></td>
                <td data-label="Teléfono">{item.phone}</td>
                <td data-label="Evento">{item.category || 'Sin categoría'}<small className="admin-cell-sub">{dateLabel(item.date)}</small></td>
                <td data-label="Ubicación">{item.location}</td>
                <td data-label="Servicios">{item.services || 'Sin especificar'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function SubmissionsPanel({ submissions, inquiries, onReview, confirm }) {
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const items = submissions.filter((item) => (!filter || item.status === filter) &&
    clean([item.title, item.organizerName, item.organizerEmail, item.location].join(' ')).includes(clean(search)));
  const review = (item, action, label) => confirm({
    title: '¿' + label + '?',
    text: action === 'confirm-payment'
      ? 'Comprueba que recibiste ' + price(item.commissionAmount, item.currency) + ' por «' + item.title + '».'
      : 'Propuesta «' + item.title + '» de ' + item.organizerName + '.',
    label,
    run: () => onReview(item.id, action),
  });
  return <>
    <Heading title="Propuestas" description="Revisa los eventos de los organizadores y sus solicitudes de contacto." />
    <div className="admin-submissions-note">Verifica la comisión recibida antes de aprobar una propuesta. Los pagos se confirman manualmente.</div>
    <section className="admin-panel">
      <div className="admin-table-tools">
        <SearchBox value={search} onChange={setSearch} placeholder="Buscar evento u organizador" />
        <Filter options={proposalStates} value={filter} onChange={setFilter} />
        <small>{items.length} {items.length === 1 ? 'propuesta' : 'propuestas'}</small>
      </div>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead><tr><th>Evento</th><th>Organizador</th><th>Fecha y lugar</th><th>Base / Comisión</th><th>Estado</th><th>Revisión</th></tr></thead>
          <tbody>{items.map((item) => <tr key={item.id}>
            <td data-label="Evento"><div className="admin-event-cell">
              {item.image && <a href={item.image} target="_blank" rel="noreferrer" aria-label={'Ver afiche de ' + item.title}><Poster src={item.image} /></a>}
              <div><b>{item.title}</b><small>{item.category}</small>
                {item.seatMap && <a className="admin-text-button" href={item.seatMap} target="_blank" rel="noreferrer">Ver mapa</a>}
              </div>
            </div></td>
            <td data-label="Organizador"><b>{item.organizerName}</b><small>{item.organizerEmail}</small><small>{item.contactPhone}</small></td>
            <td data-label="Fecha y lugar">{dateLabel(item.date)}<small>{item.location}</small></td>
            <td data-label="Base / comisión">{price(item.basePrice, item.currency)}<small>{price(item.commissionAmount, item.currency)}</small></td>
            <td data-label="Estado"><span className="admin-badge" data-state={item.status}>{proposalStates[item.status] || item.status}</span></td>
            <td data-label="Revisión"><div className="admin-submission-actions">
              {item.status === 'payment_pending' && <button className="admin-text-button" onClick={() => review(item, 'confirm-payment', 'Confirmar pago')}>Confirmar pago</button>}
              {['payment_confirmed','awaiting_review'].includes(item.status) && <button className="admin-text-button" onClick={() => review(item, 'publish', 'Aprobar y publicar')}>Aprobar y publicar</button>}
              {!['approved','rejected'].includes(item.status) && <button className="admin-icon admin-danger" onClick={() => review(item, 'reject', 'Rechazar propuesta')} aria-label="Rechazar propuesta"><X size={16} /></button>}
            </div></td>
          </tr>)}</tbody>
        </table>
        {!items.length && <Empty icon={FileText}>{submissions.length ? 'No hay propuestas con estos filtros.' : 'Todavía no hay propuestas.'}</Empty>}
      </div>
    </section>
    <InquiriesPanel inquiries={inquiries} />
  </>;
}
