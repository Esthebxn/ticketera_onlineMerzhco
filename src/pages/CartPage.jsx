import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Minus, Plus, Trash2, TicketCheck, ShoppingBag, ShieldCheck, BadgePercent } from 'lucide-react';
import { MAX_ORDER_ITEMS, MAX_TICKET_QUANTITY, useCart } from '../context/CartContext';
import { formatDate, formatPrice } from '../services/eventService';
import './CartPage.css';

export default function CartPage() {
  const { items, total, setQuantity, removeItem, clearCart } = useCart();
  const navigate = useNavigate();
  const hasPublicationFees = items.some((item) => item.type === 'publication_fee');
  const ticketCount = items.filter((item) => item.type !== 'publication_fee').reduce((sum, item) => sum + item.quantity, 0);
  const currencies = new Set(items.map(({ currency }) => !currency || currency === 'S/' ? 'PEN' : currency));
  const currency = currencies.values().next().value || 'PEN';
  const validationMessage = currencies.size > 1 ? 'Registra un pedido por moneda. Quita los artículos de otra moneda para continuar.'
    : currency !== 'PEN' ? 'El pago en línea está disponible para importes en soles.'
    : items.length > MAX_ORDER_ITEMS ? `Quita algunos artículos. Cada pedido admite hasta ${MAX_ORDER_ITEMS}.` : '';

  return <main className="cart-page">
    <div className="cart-heading"><Link to="/" className="cart-back"><ArrowLeft size={17} /> Seguir explorando</Link><p className="cart-eyebrow">TUS ENTRADAS</p><h1>Carrito de compras</h1><p>Revisa tus eventos y continúa cuando estés listo.</p></div>
    {items.length === 0 ? <section className="cart-empty"><span><ShoppingBag size={30} /></span><h2>Tu carrito está vacío</h2><p>Añade entradas desde las tarjetas de eventos.</p><Link to="/" className="cart-primary">Explorar eventos</Link></section> : <div className="cart-layout">
      <section className="cart-items"><div className="cart-items__top"><strong>{items.length} {items.length === 1 ? 'artículo' : 'artículos'}</strong><button onClick={clearCart}>Vaciar carrito</button></div>
        {items.map((item) => {
          const publicationFee = item.type === 'publication_fee';
          const detailLink = publicationFee ? null : `/${item.isPageEvent ? 'eventos' : item.type === 'football' ? 'partido' : 'evento'}/${item.id}`;
          return <article className={`cart-item ${publicationFee ? 'cart-item--publication' : ''}`} key={`${item.type}:${item.id}:${item.ticketZone || ''}`}>
            {detailLink ? <Link to={detailLink} className="cart-item__image">{item.image ? <img src={item.image} alt="" /> : <TicketCheck size={28} />}</Link> : <span className="cart-item__image">{item.image ? <img src={item.image} alt="" /> : <BadgePercent size={28} />}</span>}
            <div className="cart-item__info"><span>{item.ticketZone || item.category || (item.type === 'football' ? 'Fútbol' : 'Evento')}</span>{detailLink ? <Link to={detailLink}><h2>{item.title}</h2></Link> : <h2>{item.title}</h2>}<p>{publicationFee ? 'Se confirma después de verificar el pago.' : `${formatDate(item.date)}${item.location ? ' · ' + item.location : ''}`}</p><div className="cart-item__actions">{!publicationFee && <div className="cart-quantity"><button onClick={() => setQuantity(item, item.quantity - 1)} aria-label="Quitar una unidad"><Minus size={14} /></button><span>{item.quantity}</span><button onClick={() => setQuantity(item, item.quantity + 1)} disabled={item.quantity >= MAX_TICKET_QUANTITY} aria-label="Añadir una unidad"><Plus size={14} /></button></div>}<button className="cart-remove" onClick={() => removeItem(item)}><Trash2 size={15} /> Quitar</button></div></div>
            <strong className="cart-item__price">{formatPrice(Number(item.price || 0) * item.quantity, item.currency)}</strong>
          </article>;
        })}
      </section>
      <aside className="cart-summary"><h2>Resumen de compra</h2><div className="cart-summary__row"><span>Entradas</span><span>{ticketCount}</span></div>{hasPublicationFees && <div className="cart-summary__row"><span>Comisiones de publicación</span><span>{items.filter((item) => item.type === 'publication_fee').length}</span></div>}<div className="cart-summary__row"><span>Subtotal</span><span>{currencies.size > 1 ? '—' : formatPrice(total, currency)}</span></div><div className="cart-summary__total"><span>Total</span><strong>{currencies.size > 1 ? '—' : formatPrice(total, currency)}</strong></div><div className="cart-checkout">{validationMessage && <p className="auth-message" role="status">{validationMessage}</p>}<button className="cart-primary" onClick={() => navigate('/checkout')} disabled={Boolean(validationMessage)}>Continuar con la compra</button></div><p className="cart-secure"><ShieldCheck size={16} /> Compra disponible para usuarios registrados.</p></aside>
    </div>}
  </main>;
}
