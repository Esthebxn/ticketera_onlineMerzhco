import { normalizeSearch } from './eventService.js';

export const dateFilters = [
  ['all', 'Todas las fechas'],
  ['today', 'Hoy'],
  ['tomorrow', 'Mañana'],
  ['weekend', 'Este fin de semana'],
];

export function readHomeSearch(params) {
  const query = params.get('q')?.trim() || '';
  const city = normalizeSearch(params.get('ciudad') || '');
  const date = params.get('fecha');
  const page = Number(params.get('pagina'));
  return {
    query, city,
    dateFilter: dateFilters.some(([key]) => key === date) ? date : 'all',
    page: query && Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}

export function changeHomeSearch(params, changes) {
  const next = new URLSearchParams(params);
  const { query, city, dateFilter, page = 1 } = changes;
  if (query !== undefined) {
    if (query.trim()) next.set('q', query.trim());
    else next.delete('q');
  }
  if (city !== undefined) {
    if (city) next.set('ciudad', city);
    else next.delete('ciudad');
  }
  if (dateFilter !== undefined) {
    if (dateFilter !== 'all') next.set('fecha', dateFilter);
    else next.delete('fecha');
  }
  if (page > 1 && next.has('q')) next.set('pagina', String(page));
  else next.delete('pagina');
  return next;
}

export function eventBackLink(state) {
  if (typeof state?.homeSearch === 'string') return { pathname: '/', search: state.homeSearch };
  if (typeof state?.catalogSearch === 'string') return { pathname: '/eventos', search: state.catalogSearch };
  return state?.categoryBack || '/';
}
