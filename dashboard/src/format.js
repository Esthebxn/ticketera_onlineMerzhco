const dateOnly = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', year: 'numeric' });
const currency = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const price = (amount, unit) => `${unit && unit !== 'PEN' ? unit : 'S/'} ${currency.format(Number(amount))}`;
export function startingPrice({ ticketZones, price }) {
  if (!ticketZones?.length) return price;
  const amounts = ticketZones.filter((zone) => zone.price !== '').map((zone) => Number(zone.price));
  return amounts.length ? Math.min(...amounts) : '';
}
export const clean = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export function dateLabel(value) {
  if (!value) return 'Sin fecha';
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value + 'T12:00:00' : value);
  return Number.isNaN(date.getTime()) ? 'Sin fecha' : dateOnly.format(date).replaceAll('.', '');
}
