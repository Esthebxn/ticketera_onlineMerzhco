import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, Trash2, TicketCheck, ShoppingBag, ShieldCheck, BadgePercent } from 'lucide-react';
import { MAX_ORDER_ITEMS, MAX_TICKET_QUANTITY, useCart } from '../context/CartContext';
import { formatDate, formatPrice } from '../services/eventService';
import './CartPage.css';
import { apiRequest, getAuthToken } from '../services/api';

export default function CartPage() {
  const { items, total, setQuantity, removeItem, clearCart } = useCart();
  const navigate = useNavigate();
  const checkoutInFlight = useRef(false);
  const [order, setOrder] = useState(null);
  const [checkoutError, setCheckoutError] = useState('');
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const hasPublicationFees = items.some((item) => item.type === 'publication_fee');
  const ticketCount = items.filter((item) => item.type !== 'publication_fee').reduce((sum, item) => sum + item.quantity, 0);
  const currencies = new Set(items.map(({ currency }) => !currency || currency === 'S/' ? 'PEN' : currency));
  const currency = currencies.values().next().value;
  const validationMessage = currencies.size > 1 ? 'Registra un pedido por moneda. Quita los artículos de otra moneda para continuar.'
    : items.length > MAX_ORDER_ITEMS ? `Quita algunos artículos. Cada pedido admite hasta ${MAX_ORDER_ITEMS}.` : '';

  const signIn = () => {
    sessionStorage.setItem('merz-return-to', '/carrito');
    navigate('/iniciar-sesion');
  };

  const submitOrder = async (event) => {
    event.preventDefault();
    if (checkoutInFlight.current || validationMessage || items.length === 0) return;
    if (!getAuthToken()) return signIn();
    checkoutInFlight.current = true;
    setCheckoutLoading(true); setCheckoutError('');
    try {
      const result = await apiRequest('/api/orders', { method: 'POST', body: JSON.stringify({ items: items.map(({ id, type, quantity }) => ({ id, type, quantity })) }) });
      setOrder({ number: `ME-${result.id}`, containsPublication: hasPublicationFees }); clearCart();
    } catch (error) {
      if (error.status === 401) {
        localStorage.removeItem('merz-auth-token');
        localStorage.removeItem('merz-user');
        signIn();
      } else setCheckoutError(error.message);
    } finally {
      checkoutInFlight.current = false;
      setCheckoutLoading(false);
    }
  };

  if (order) return <main className="cart-page"><section className="cart-success"><span><TicketCheck size={36} /></span><p className="cart-eyebrow">SOLICITUD REGISTRADA</p><h1>Tu pedido quedó registrado</h1><p>Tu solicitud <strong>{order.number}</strong> quedó registrada y está pendiente de pago.</p>{order.containsPublication && <p>La comisión quedó asociada a tu propuesta. El evento se publicará después de confirmar el pago y aprobar la información.</p>}<p className="cart-demo-note">El pago en línea todavía no está conectado. El equipo debe verificar el pago de forma manual antes de publicar.</p><Link className="cart-primary" to="/">Seguir explorando</Link></section></main>;

  return <main className="cart-page">
    <div className="cart-heading"><Link to="/" className="cart-back"><ArrowLeft size={17} /> Seguir explorando</Link><p className="cart-eyebrow">TUS ENTRADAS</p><h1>Carrito de compras</h1><p>Revisa tus eventos y continúa cuando estés listo.</p></div>
    {items.length === 0 ? <section className="cart-empty"><span><ShoppingBag size={30} /></span><h2>Tu carrito está vacío</h2><p>Añade entradas desde las tarjetas de eventos.</p><Link to="/" className="cart-primary">Explorar eventos</Link></section> : <div className="cart-layout">
      <section className="cart-items"><div className="cart-items__top"><strong>{items.length} {hasPublicationFees ? (items.length === 1 ? 'artículo' : 'artículos') : (items.length === 1 ? 'evento' : 'eventos')}</strong><button onClick={clearCart} disabled={checkoutLoading}>Vaciar carrito</button></div>
        {items.map((item) => { const publicationFee = item.type === 'publication_fee'; const detailLink = publicationFee ? null : `/${item.isPageEvent ? 'eventos' : item.type === 'football' ? 'partido' : 'evento'}/${item.id}`; return <article className={`cart-item ${publicationFee ? 'cart-item--publication' : ''}`} key={`${item.type}:${item.id}`}>{detailLink ? <Link to={detailLink} className="cart-item__image">{item.image ? <img src={item.image} alt="" /> : <TicketCheck size={28} />}</Link> : <span className="cart-item__image">{item.image ? <img src={item.image} alt="" /> : <BadgePercent size={28} />}</span>}<div className="cart-item__info"><span>{item.category || (item.type === 'football' ? 'Fútbol' : 'Evento')}</span>{detailLink ? <Link to={detailLink}><h2>{item.title}</h2></Link> : <h2>{item.title}</h2>}<p>{publicationFee ? 'Se confirma después de verificar el pago.' : `${formatDate(item.date)}${item.location ? ` · ${item.location}` : ''}`}</p><div className="cart-item__actions">{!publicationFee && <div className="cart-quantity"><button onClick={() => setQuantity(item, item.quantity - 1)} disabled={checkoutLoading} aria-label="Quitar una unidad"><Minus size={14} /></button><span>{item.quantity}</span><button onClick={() => setQuantity(item, item.quantity + 1)} disabled={checkoutLoading || item.quantity >= MAX_TICKET_QUANTITY} aria-label="Añadir una unidad"><Plus size={14} /></button></div>}<button className="cart-remove" onClick={() => removeItem(item)} disabled={checkoutLoading}><Trash2 size={15} /> Quitar</button></div></div><strong className="cart-item__price">{formatPrice(Number(item.price || 0) * item.quantity, item.currency)}</strong></article>; })}
      </section>
      <aside className="cart-summary"><h2>Resumen de compra</h2><div className="cart-summary__row"><span>Entradas</span><span>{ticketCount}</span></div>{hasPublicationFees && <div className="cart-summary__row"><span>Comisión de publicación</span><span>{items.filter((item) => item.type === 'publication_fee').length}</span></div>}<div className="cart-summary__row"><span>Subtotal</span><span>{currencies.size > 1 ? '—' : formatPrice(total, currency)}</span></div><div className="cart-summary__total"><span>Total</span><strong>{currencies.size > 1 ? '—' : formatPrice(total, currency)}</strong></div><form onSubmit={submitOrder} className="cart-checkout"><p>El pedido quedará asociado a tu cuenta.</p>{validationMessage && <p className="auth-message" role="status">{validationMessage}</p>}{checkoutError && <p className="auth-message" role="alert">{checkoutError}</p>}<button className="cart-primary" disabled={checkoutLoading || Boolean(validationMessage)}>{checkoutLoading ? 'Registrando pedido…' : 'Continuar con el pedido'}</button></form><p className="cart-secure"><ShieldCheck size={16} /> Tu pedido se guarda en Merz_anuncios.</p><p className="cart-demo-note">El pedido queda pendiente; el pago en línea requiere conectar una pasarela.</p></aside>
    </div>}
  </main>;
}
