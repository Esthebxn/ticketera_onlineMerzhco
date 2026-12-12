import { useEffect, useRef, useState } from 'react';
import { ShoppingCart, Check } from 'lucide-react';
import { MAX_ORDER_ITEMS, MAX_TICKET_QUANTITY, useCart } from '../context/CartContext';

export default function AddToCartButton({ event, className = '', label = 'Añadir al carrito' }) {
  const { addItem, items } = useCart();
  const [added, setAdded] = useState(false);
  const timer = useRef(null);
  const type = event.type || (event.homeTeam ? 'football' : 'event');
  const existing = items.find((item) => item.type === type && String(item.id) === String(event.id));
  const atLimit = existing ? existing.quantity >= MAX_TICKET_QUANTITY : items.length >= MAX_ORDER_ITEMS;
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const onClick = (clickEvent) => {
    clickEvent.preventDefault();
    clickEvent.stopPropagation();
    addItem(event);
    setAdded(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAdded(false), 1100);
  };
  return <button type="button" className={className} onClick={onClick} disabled={atLimit}>{added ? <Check size={16} /> : <ShoppingCart size={16} />}{atLimit ? 'Límite alcanzado' : added ? 'Añadido' : label}</button>;
}
