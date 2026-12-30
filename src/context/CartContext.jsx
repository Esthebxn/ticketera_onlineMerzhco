import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CartContext = createContext(null);
const storageKey = 'merz-event-cart';
export const MAX_TICKET_QUANTITY = 10;
export const MAX_ORDER_ITEMS = 30;
const loadCart = () => {
  try {
    return JSON.parse(window.localStorage.getItem(storageKey) || '[]')
      .filter((item) => item?.id != null)
      .map((item) => {
        const type = item.type || (item.homeTeam ? 'football' : 'event');
        const limit = type === 'publication_fee' ? 1 : MAX_TICKET_QUANTITY;
        return { ...item, type, quantity: Math.max(1, Math.min(limit, Math.trunc(Number(item.quantity)) || 1)) };
      });
  }
  catch { return []; }
};
const itemKey = (item) => `${item.type || 'event'}:${item.id}:${item.ticketZone || ''}`;

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart);
  useEffect(() => {
    try { window.localStorage.setItem(storageKey, JSON.stringify(items)); }
    catch { /* Keep the in-memory cart available when browser storage is blocked. */ }
  }, [items]);
  const addItem = (event) => setItems((current) => {
    const normalized = { ...event, type: event.type || (event.homeTeam ? 'football' : 'event'), title: event.title || `${event.homeTeam} vs ${event.awayTeam}`, location: event.location || `${event.stadium}, ${event.city}` };
    const key = itemKey(normalized);
    const existing = current.find((item) => itemKey(item) === key);
    if (!existing) return current.length >= MAX_ORDER_ITEMS ? current : [...current, { ...normalized, quantity: 1 }];
    if (existing.type === 'publication_fee' || existing.quantity >= MAX_TICKET_QUANTITY) return current;
    return current.map((item) => itemKey(item) === key ? { ...normalized, quantity: item.quantity + 1 } : item);
  });
  const removeItem = (item) => setItems((current) => current.filter((currentItem) => itemKey(currentItem) !== itemKey(item)));
  const setQuantity = (item, quantity) => {
    if (quantity < 1) return removeItem(item);
    if (!Number.isInteger(quantity) || quantity > MAX_TICKET_QUANTITY || item.type === 'publication_fee') return;
    setItems((current) => current.map((currentItem) => itemKey(currentItem) === itemKey(item) ? { ...currentItem, quantity } : currentItem));
  };
  const clearCart = () => setItems([]);
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const total = items.reduce((sum, item) => sum + Number(item.price || 0) * item.quantity, 0);
  const value = useMemo(() => ({ items, count, total, addItem, removeItem, setQuantity, clearCart }), [items, count, total]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

// oxlint-disable-next-line react/only-export-components
export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart debe usarse dentro de CartProvider');
  return context;
}
