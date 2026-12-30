import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { JSDOM } from 'jsdom';
import { act, createElement, StrictMode } from 'react';
import { createServer } from 'vite';
import { changeHomeSearch, eventBackLink, readHomeSearch } from '../src/services/homeSearch.js';

const { window } = new JSDOM('<div id="root"></div>', { url: 'http://localhost/', pretendToBeVisual: true });
const { document, location, history } = window;
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' }).format(new Date());
const events = Array.from({ length: 12 }, (_, i) => ({
  id: i + 1, title: 'Música ' + (i + 1), date: today, price: 20, category: 'Jazz',
  location: 'Teatro, ' + (i === 11 ? 'Cusco' : 'Lima'), isFeatured: i === 0, isOnHome: false,
}));
const matches = [{ id: 1, homeTeam: 'Leones', awayTeam: 'Tigres', date: today, city: 'Lima', stadium: 'El Sol', price: 22 }];
const poster = { image: '/uploads/test.jpg', alt: 'Fiesta Milenio', format: 'square', x: 50, y: 50, fit: 'contain' };
const search = { details: {}, posters: [{ slug: 'jazz', category: 'Jazz', position: 20, poster }] };
const catalog = { events, matches, search };
const responses = {
  '/api/auth/social/providers': { google: true, facebook: false },
  '/api/search-catalog': catalog, '/api/categories': { categories: [] }, '/api/football': { matches },
  '/api/settings': { content: {} }, '/api/banners': { banners: {} },
  '/api/category-pages/jazz': {
    page: { name: 'Jazz', layout: { columns: 3 } },
    cards: Array.from({ length: 21 }, (_, id) => ({ type: 'poster', id, poster })),
  },
};

let vite, App, createRoot, root;
before(async () => {
  vite = await createServer({
    configFile: false, appType: 'custom', optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  });
  // Node runs this file in its own process. Set up the DOM before loading React's client.
  Object.assign(globalThis, {
    window, document, FormData: window.FormData, IS_REACT_ACT_ENVIRONMENT: true,
    ResizeObserver: class { observe() {} disconnect() {} },
    fetch: async (path, options) => {
      if (typeof responses[path] === 'function') return responses[path](options);
      if (path.startsWith('/api/events/')) return Response.json({ event: events[Number(path.split('/').at(-1)) - 1] });
      return Response.json(responses[path] ?? {}, { status: responses[path] ? 200 : 404 });
    },
  });
  window.scrollTo = () => {};
  window.HTMLElement.prototype.scrollIntoView = function () { this.scrolled = true; };
  // jsdom exposes <dialog> but does not implement its native open/close methods.
  window.HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
  window.HTMLDialogElement.prototype.close ??= function () {
    this.open = false;
    this.dispatchEvent(new window.Event('close'));
  };
  ({ createRoot } = await import('react-dom/client'));
  ({ default: App } = await vite.ssrLoadModule('/src/App.jsx'));
});
beforeEach(() => {
  catalog.events = events;
  catalog.search = search;
  root = createRoot(document.getElementById('root'));
});
afterEach(async () => { await act(async () => root.unmount()); });
after(async () => { window.close(); await vite.close(); });

const open = async (path = '/') => {
  history.replaceState(null, '', path);
  await act(async () => root.render(createElement(StrictMode, null, createElement(App))));
};
const find = (selector) => {
  const element = document.querySelector(selector);
  assert.ok(element, selector + ' en ' + location.href);
  return element;
};
const input = () => find('input[type=search]');
const click = (selector) => act(async () => find(selector).click());
const key = (key) => act(async () => {
  input().dispatchEvent(new window.KeyboardEvent('keydown', { bubbles: true, key, cancelable: true }));
});
const type = async (value) => {
  await act(async () => input().focus());
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(input(), value);
    input().dispatchEvent(new window.Event('input', { bubbles: true }));
  });
};

test('el registro y el inicio de sesión mantienen la barra superior sin montar el pie de página', async () => {
  const checkAuth = (registering) => {
    assert.equal(find('.navbar__logo').textContent, 'Merz');
    assert.equal(find('.mobile-menu__logo').textContent, 'Merz');
    assert.ok(find('main.auth-page form'));
    const google = find('button.auth-provider');
    assert.equal(google.disabled, false);
    assert.equal(google.textContent, 'Continuar con Google');
    const back = find('main.auth-page > a.auth-home:first-child');
    assert.equal(back.getAttribute('href'), '/');
    assert.equal(back.textContent, 'Volver al inicio');
    assert.ok(back.querySelector('svg'));
    assert.equal(document.querySelector('footer'), null);
    assert.equal(Boolean(document.querySelector('input[name="name"]')), registering);
  };
  await open();
  assert.ok(find('footer'));
  await click('.navbar__cta');
  checkAuth(true);
  await click('.auth-switch a');
  checkAuth(false);
  await click('.auth-home');
  assert.equal(location.pathname, '/');
  assert.ok(find('footer'));
  await click('.navbar__login');
  checkAuth(false);
  await click('.auth-switch a');
  checkAuth(true);
  await click('.auth-home');
  assert.equal(location.pathname, '/');
  assert.ok(find('.home'));
  await click('.navbar__cta');
  await click('button.auth-provider');
  assert.equal(document.activeElement, find('.auth-terms input'));
  assert.match(find('.auth-social [role=alert]').textContent, /Acepta los términos/);
  assert.deepEqual([...document.querySelectorAll('.auth-terms a')].map((link) => [link.pathname, link.target]),
    [['/terminos', '_blank'], ['/privacidad', '_blank']]);
  assert.equal(location.pathname, '/registro');
});

test('la portada separa catálogo y colecciones sin añadir paginación a las filas', async () => {
  catalog.events = Array.from({ length: 27 }, (_, i) => ({
    ...events[0], id: i + 1, title: 'Función ' + (i + 1), isOnHome: i > 0, isInCollections: i !== 1,
  }));
  responses['/api/categories'].categories = [
    { slug: 'oculta', name: 'Oculta', isInNav: false }, { slug: 'jazz', name: 'Jazz', isInNav: true },
  ];
  try {
    await open();
    const titles = (selector) => [...document.querySelectorAll(selector + ' .catalog-card__title')].map((e) => e.textContent);
    assert.equal(titles('.home__events > .home-collection').length, 26);
    assert.equal(titles('.home__events > .home-collection')[0], 'Función 2');
    assert.deepEqual(titles('.home-collections [aria-label="Otros eventos"]'), ['Función 1', 'Función 3', 'Función 4', 'Función 5']);
    assert.equal(document.querySelector('nav.featured-events__pagination'), null);
    assert.ok(find('.category-nav a[href="/categoria/jazz"]'));
    assert.equal(document.querySelector('.category-nav a[href="/categoria/oculta"]'), null);
  } finally { responses['/api/categories'].categories = []; }
});

test('los fondos de eventos se cargan desde uploads y el afiche personalizado tiene prioridad', async () => {
  catalog.events = [{ ...events[0], categorySlug: 'rock', isOnHome: true },
    { ...events[1], categorySlug: 'salsa', isOnHome: true, image: '/uploads/afiche.jpg' },
    { ...events[2], categorySlug: 'teatro', isOnHome: true }];
  await open();
  assert.match(find('.collection-poster--sports').style.backgroundImage, /\/uploads\/deportes-inicio\.jpg/);
  assert.match(find('.collection-poster--music').style.backgroundImage, /\/uploads\/musica-inicio\.jpg/);
  assert.match(find('.catalog-card__slot').style.backgroundImage, /\/uploads\/eventos-disponibles\.jpg/);
  assert.ok(find('.home-collection img[src="/uploads/afiche.jpg"]'));
});

test('las ediciones y tarjetas nuevas de Home Collection aparecen solo en la primera sección Eventos', async () => {
  const source = { ...events[0], isOnHome: true, isInCollections: true };
  const card = { title: 'Noche en vivo', category: 'Acústico', description: 'Sala principal', price: 18.5,
    image: '/uploads/afiche.jpg', date: today, time: '19:00' };
  catalog.events = [source];
  catalog.homeCards = [{ ...source, homeCard: card },
    ...events.slice(1, 8), { id: 97, homeOnly: true, isFeatured: false, homeCard: { ...card, title: 'Novena' } }];
  try {
    await open('/?fecha=today');
    const main = find('.home__events > .home-collection');
    assert.equal(main.querySelectorAll('.catalog-card').length, 9);
    const first = main.querySelector('.catalog-card');
    assert.match(first.textContent, /7:00 PM/);
    assert.match(first.textContent, /Acústico/);
    assert.match(first.textContent, /Noche en vivo/);
    assert.match(first.textContent, /Sala principal/);
    assert.match(first.textContent, /Desde S\/ 18.50/);
    assert.equal(first.querySelector('img').getAttribute('src'), card.image);
    assert.equal(main.querySelector('.catalog-card:last-child a').getAttribute('href'), '/evento/97');
    assert.equal(find('.home-collections [aria-label="Otros eventos"] .catalog-card__title').textContent, source.title);
    assert.ok(find('.event-slider__link').getAttribute('aria-label').includes(source.title));
    assert.equal(document.querySelector('.featured-events__pagination'), null);
  } finally { delete catalog.homeCards; }
});

test('Conciertos recibe la publicación del panel sin recargar y muestra el evento sin afiche', async () => {
  const path = '/api/category-pages/conciertos';
  const page = { name: 'Conciertos', layout: { columns: 4 } };
  responses[path] = { page, cards: [] };
  await open('/categoria/conciertos');
  assert.match(find('.category-page__empty').textContent, /Aún no hay publicaciones/);
  responses[path].cards = [{ ...events[1], category: 'Conciertos', categorySlug: 'conciertos', image: null }];
  const channel = new BroadcastChannel('merz-catalog');
  try {
    await act(async () => {
      channel.postMessage('refresh');
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
    assert.equal(find('.category-page .catalog-card__title').textContent, events[1].title);
    assert.equal(find('.category-page .catalog-card__link').getAttribute('href'), '/evento/2');
    assert.ok(find('.category-page .catalog-card__slot'));
    assert.equal(document.querySelector('.category-page__empty'), null);
  } finally {
    channel.close();
    delete responses[path];
  }
});

test('/eventos no mezcla la portada, pagina de diez en diez y regresa a la página elegida', async () => {
  const exclusive = Array.from({ length: 11 }, (_, i) => ({
    id: 50 + i, title: 'Exclusivo ' + (i + 1), location: 'Lima', date: today, price: 15, isPageEvent: true,
  }));
  const first = { page: 1, pageCount: 1, total: 10, events: exclusive.slice(0, 10) };
  responses['/api/page-events?pagina=1'] = first;
  responses['/api/page-events?pagina=2'] = { page: 2, pageCount: 2, total: 11, events: exclusive.slice(10) };
  responses['/api/page-events/60'] = { event: exclusive[10] };
  const refresh = () => act(async () => { window.dispatchEvent(new window.Event('focus')); });
  await open('/eventos');
  assert.equal(document.querySelectorAll('.events-page__card').length, 10);
  assert.equal(document.querySelector('.events-page__pagination'), null);
  assert.equal(find('.events-page__title').textContent, 'Exclusivo 1');
  responses['/api/page-events?pagina=1'] = { ...first, total: 11, pageCount: 2 };
  await refresh();
  await click('.events-page__pagination [aria-label="Página 2"]');
  assert.equal(location.search, '?pagina=2');
  assert.equal(document.querySelectorAll('.events-page__card').length, 1);
  assert.equal(find('.events-page__title').textContent, 'Exclusivo 11');
  await click('.events-page__card-link');
  assert.equal(location.pathname, '/eventos/60');
  assert.equal(find('.event-details h1').textContent, 'Exclusivo 11');
  await click('.event-details__back');
  assert.equal(location.pathname + location.search, '/eventos?pagina=2');
  responses['/api/page-events?pagina=2'] = first;
  responses['/api/page-events?pagina=1'] = first;
  await refresh();
  assert.equal(location.search, '');
  assert.equal(document.querySelector('.events-page__pagination'), null);
  responses['/api/page-events?pagina=1'] = { page: 1, pageCount: 0, total: 0, events: [] };
  await refresh();
  assert.equal(document.querySelector('.events-page__card'), null);
  assert.ok(find('.events-page__empty'));
});

test('los filtros se pueden compartir, borrar y cambiar sin perder parámetros ajenos', () => {
  const params = new URLSearchParams('origen=boletin&fecha=otro&pagina=-1&ciudad=lima');
  assert.deepEqual(readHomeSearch(params), { query: '', page: 1, dateFilter: 'all' });
  const filters = { query: 'R&B + salsa', dateFilter: 'today', page: 2 };
  const next = changeHomeSearch(params, filters);
  assert.deepEqual(readHomeSearch(new URLSearchParams(next.toString())), filters);
  for (const change of [{ query: 'teatro' }, { dateFilter: 'all' }]) {
    assert.equal(changeHomeSearch(next, change).has('pagina'), false);
  }
  assert.equal(changeHomeSearch(next, { query: '', dateFilter: 'all' }).toString(), 'origen=boletin');
  assert.equal(eventBackLink({ categoryBack: '/futbol?pagina=2' }), '/futbol?pagina=2');
  assert.deepEqual(eventBackLink({ catalogSearch: '?pagina=3' }), { pathname: '/eventos', search: '?pagina=3' });
});

test('Inicio permite buscar una ciudad por texto y omite el filtro de enlaces antiguos', async () => {
  await open('/?ciudad=lima');
  assert.equal(document.querySelector('.search-bar select, .search-bar-city'), null);
  await type('cusco');
  assert.match(find('.search-result').textContent, /Teatro, Cusco/);
  await click('.search-bar-button');
  assert.equal(location.search, '?q=cusco');
  assert.equal(find('.event-card-title').textContent, 'Música 12');
});

test('se recuperan la consulta, la fecha y la página al volver de una ficha', async () => {
  await open('/?fecha=today');
  await type('musica');
  assert.equal(location.search, '?fecha=today');
  await click('.search-bar-button');
  await click('button[aria-label="Página 2"]');
  assert.equal(document.querySelectorAll('.event-card').length, 4);
  await click('.event-card-buy-button');
  assert.equal(location.pathname, '/evento/9');
  await click('.event-details__back');
  assert.equal(location.search, '?fecha=today&q=musica&pagina=2');
  assert.equal(input().value, 'musica');
  assert.equal(find('.event-card-title').textContent, 'Música 9');
  await click('.home__date-filters button:first-child');
  assert.equal(location.search, '?q=musica');
  await click('.event-card-link');
  assert.equal(location.pathname, '/evento-destacado/1');
  await click('.featured-event-back');
  assert.equal(input().value, 'musica');
  await type('');
  assert.equal(location.search, '');
});

test('una sugerencia de partido conserva los resultados en el historial', { timeout: 5000 }, async () => {
  await open();
  await type('leones');
  await click('.search-result');
  assert.equal(location.pathname, '/partido/1');
  await act(async () => {
    const popped = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }));
    history.back();
    await popped;
  });
  assert.equal(input().value, 'leones');
  await click('.football-card__teams');
  await click('.event-details__back');
  assert.equal(location.search, '?q=leones');
});

test('abrir la segunda página de afiches y volver mantiene la búsqueda', async () => {
  await open('/?q=fiesta');
  await click('.home__poster-result');
  assert.equal(location.pathname + location.search + location.hash, '/categoria/jazz?pagina=2#afiche-20');
  assert.ok(find('#afiche-20').scrolled);
  await click('.category-page__back');
  assert.equal(input().value, 'fiesta');
});

test('un afiche nuevo en la misma posición no hereda la selección anterior', async () => {
  await open();
  await type('fiesta');
  await key('ArrowDown');
  assert.ok(find('[aria-selected=true]'));
  const replacement = { ...poster, alt: 'Fiesta Jazz', image: '/uploads/jazz.jpg' };
  catalog.search = { details: {}, posters: [{ ...search.posters[0], poster: replacement }] };
  await act(async () => { window.dispatchEvent(new window.Event('focus')); });
  assert.equal(find('.search-result strong').textContent, 'Fiesta Jazz');
  assert.equal(document.querySelector('[aria-selected=true]'), null);
});

test('las flechas y Enter siguen el mismo evento tras actualizar el catálogo', async () => {
  await open();
  await type('musica');
  await key('ArrowUp');
  assert.equal(input().getAttribute('aria-activedescendant'), 'event-option-11');
  assert.ok(find('[aria-selected=true]').scrolled);
  await key('ArrowDown');
  await key('ArrowDown');
  assert.equal(find('[aria-selected=true] strong').textContent, 'Música 2');
  catalog.events = events.slice(1);
  await act(async () => { window.dispatchEvent(new window.Event('focus')); });
  assert.equal(input().getAttribute('aria-activedescendant'), 'event-option-0');
  await key('Enter');
  assert.equal(location.pathname, '/evento/2');
  await click('.event-details__back');
  await act(async () => input().focus());
  await key('ArrowDown');
  catalog.events = events.slice(2);
  await act(async () => { window.dispatchEvent(new window.Event('focus')); });
  assert.equal(document.querySelector('[aria-selected=true]'), null);
  await key('Escape');
  assert.equal(input().getAttribute('aria-expanded'), 'false');
  assert.equal(input().value, 'musica');
});

test('el destacado separa las sugerencias y conserva el favorito al volver', async () => {
  catalog.search = { details: { 'event:1': { image: '/uploads/afiche.jpg' } }, posters: [] };
  await open('/evento-destacado/1');
  assert.equal(find('.featured-listings h1').textContent, 'Entradas para Música 1');
  assert.equal(find('.featured-listings__count').textContent, '1 evento en total');
  assert.equal(find('.featured-profile img').getAttribute('src'), '/uploads/afiche.jpg');
  assert.equal(find('.featured-shows').children.length, 1);
  assert.equal(find('.featured-listings > h2 + ul').children.length, 2);
  await click('.featured-favorite');
  assert.equal(find('.featured-favorite').getAttribute('aria-pressed'), 'true');
  await click('.featured-event-back');
  await click('.event-slider__link');
  assert.equal(find('.featured-favorite').getAttribute('aria-pressed'), 'true');
  await click('.featured-favorite');
  assert.equal(find('.featured-favorite').getAttribute('aria-pressed'), 'false');
});

test('elegir una fecha usa su mapa y precio y abre el checkout con esa entrada', async () => {
  const second = { ...events[0], id: 23, price: 35, seatMap: '/uploads/zonas.jpg', time: '20:00', location: 'Arena, Cusco' };
  catalog.events = [...events, second, { ...second, id: 24, time: '22:00' }, { ...second, id: 25, date: '2000-01-01' }];
  await open('/evento-destacado/1');
  assert.equal(find('.featured-listings__count').textContent, '3 eventos en total');
  assert.equal(document.querySelectorAll('.featured-show').length, 3);
  await click('.featured-show:nth-child(2) .featured-tickets');
  assert.equal(find('dialog[open] img').getAttribute('src'), second.seatMap);
  assert.match(find('dialog').textContent, /Arena, Cusco/);
  assert.equal(find('dialog strong').textContent, 'S/ 35.00');
  await click('dialog .featured-tickets');
  const cart = JSON.parse(window.localStorage.getItem('merz-event-cart'));
  assert.equal(cart.at(-1).id, second.id);
  assert.equal(location.pathname, '/checkout');
  assert.ok(find('.checkout-steps'));
  assert.match(find('.checkout-login').textContent, /Solo las personas registradas/);
});

test('dos zonas del mismo evento se distinguen en el resumen y se ajustan por separado', async () => {
  const original = events[0];
  const seatMap = '/maps/complejo-santa-rosa-2027.webp';
  const ticketZones = [{ name: 'VIP', price: 75.5 }, { name: 'General', price: 35 }];
  events[0] = { ...original, price: 35, seatMap, ticketZones };
  window.localStorage.setItem('merz-event-cart', JSON.stringify([
    { ...events[0], type: 'event', ticketZone: 'VIP', price: 75.5, quantity: 1 },
  ]));
  try {
    await open('/evento-destacado/1');
    assert.equal(find('.featured-expand').getAttribute('href'), seatMap);
    await click('.featured-purchase-zone input[value="General"]');
    await click('.featured-purchase-card__button');
    assert.equal(location.pathname, '/checkout');
    assert.match(find('.checkout-summary__items').textContent, /VIP.*General/);
    assert.match(find('.checkout-summary__total').textContent, /110\.50/);
    await click('.checkout-summary a');
    assert.equal(document.querySelectorAll('.cart-item').length, 2);
    await click('.cart-item:last-child .cart-quantity button:last-child');
    assert.deepEqual(JSON.parse(window.localStorage.getItem('merz-event-cart')).map(({ ticketZone, price, quantity }) =>
      [ticketZone, price, quantity]), [['VIP', 75.5, 1], ['General', 35, 2]]);
    await click('.cart-item:nth-child(2) .cart-remove');
    assert.equal(document.querySelectorAll('.cart-item').length, 1);
    assert.match(find('.cart-item').textContent, /General/);
  } finally {
    events[0] = original;
    window.localStorage.removeItem('merz-event-cart');
  }
});

test('si fallan tanto el croquis como el afiche, sigue disponible la entrada general', async () => {
  const original = events[0];
  events[0] = { ...original, seatMap: '/uploads/mapa.png', image: '/uploads/afiche.png' };
  try {
    await open('/evento/1');
    for (const src of [events[0].seatMap, events[0].image]) {
      const image = find('.featured-event-details__art');
      assert.equal(image.getAttribute('src'), src);
      await act(async () => image.dispatchEvent(new window.Event('error')));
    }
    assert.equal(document.querySelector('.featured-event-details__art'), null);
    assert.match(find('.featured-purchase-zone').textContent, /Entrada general/);
    assert.equal(find('.featured-purchase-card__button').disabled, false);
  } finally { events[0] = original; }
});

test('la barra y el menú móvil muestran la cuenta registrada hasta que se cierre la sesión', async () => {
  window.localStorage.setItem('merz-auth-token', 'token-usuario');
  window.localStorage.setItem('merz-user', JSON.stringify({ name: 'Ana Pérez' }));
  try {
    await open();
    assert.equal(find('.navbar__account bdi').textContent, 'Ana');
    assert.equal(find('.navbar__account').title, 'Ana Pérez');
    assert.equal(find('.mobile-menu__account').textContent, 'Ana Pérez');
    assert.equal(document.querySelector('a[href="/registro"]'), null);
    await click('.navbar__account');
    assert.deepEqual([...document.querySelectorAll('.navbar__dropdown a')].map(({ pathname }) => pathname),
      ['/cuenta', '/favoritos', '/historial-compras', '/abonados', '/ajustes-cuenta']);
    assert.ok(find('.navbar__logout'));
    await act(async () => document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' })));
    assert.equal(find('.navbar__account').getAttribute('aria-expanded'), 'false');
    assert.equal(document.activeElement, find('.navbar__account'));
    window.localStorage.removeItem('merz-auth-token');
    await act(async () => window.dispatchEvent(new window.StorageEvent('storage', { key: 'merz-auth-token' })));
    assert.equal(document.querySelector('.navbar__account, .mobile-menu__account'), null);
    assert.ok(find('.navbar__cta'));
  } finally {
    window.localStorage.removeItem('merz-auth-token');
    window.localStorage.removeItem('merz-user');
  }
});

test('el menú de la cuenta separa las entradas pagadas, los pedidos y los favoritos', async () => {
  const user = { name: 'Ana Ruiz', email: 'ana@example.com' };
  window.localStorage.setItem('merz-auth-token', 'token-usuario');
  window.localStorage.setItem('merz-favorite-event:1', '1');
  responses['/api/auth/me'] = { user };
  const order = { createdAt: '2026-12-28', currency: 'PEN', total: 50 };
  responses['/api/auth/me/orders'] = { orders: [
    { ...order, id: 1, status: 'paid', items: [{ lineId: 1, itemType: 'event', title: 'Rock en Lima', quantity: 2 }] },
    { ...order, id: 2, status: 'pending', items: [{ lineId: 2, itemType: 'football', title: 'Partido', quantity: 1 }] },
    { ...order, id: 3, status: 'paid', items: [{ lineId: 3, itemType: 'publication_fee', title: 'Comisión', quantity: 1 }] },
  ] };
  const visit = async (path) => {
    await click('.navbar__account');
    await click('.navbar__dropdown a[href="' + path + '"]');
    assert.equal(document.querySelector('.navbar__dropdown'), null);
    return find('.account-page').textContent;
  };
  try {
    await open();
    assert.match(await visit('/cuenta'), /Rock en Lima/);
    assert.equal(document.querySelectorAll('.account-order').length, 1);
    assert.match(await visit('/historial-compras'), /Pendiente de pago/);
    assert.equal(document.querySelectorAll('.account-order').length, 3);
    assert.match(await visit('/favoritos'), /Música 1/);
    await click('.account-row button');
    assert.equal(window.localStorage.getItem('merz-favorite-event:1'), null);
    assert.match(await visit('/abonados'), /abonos/);
    await visit('/ajustes-cuenta');
    assert.equal(find('.account-settings input').value, user.name);
  } finally {
    window.localStorage.removeItem('merz-auth-token');
    window.localStorage.removeItem('merz-favorite-event:1');
    delete responses['/api/auth/me'];
    delete responses['/api/auth/me/orders'];
  }
});

function accountSession(t, user = { id: 7, name: 'Ana Ruiz', email: 'ana@example.com', role: 'user' }) {
  window.localStorage.setItem('merz-auth-token', 'cuenta-7');
  window.localStorage.setItem('merz-user', JSON.stringify(user));
  responses['/api/auth/me'] = { user };
  t.after(() => {
    for (const key of ['merz-auth-token', 'merz-user']) window.localStorage.removeItem(key);
    for (const key of ['merz-return-to', 'merz-last-checkout-order']) window.sessionStorage.removeItem(key);
    delete responses['/api/auth/me'];
    delete responses['/api/auth/me/orders'];
  });
  return user;
}

test('Favoritos abre la portada, los partidos y los eventos independientes y permite volver', async (t) => {
  accountSession(t);
  const keys = ['event:97', 'event:60', 'football:1', 'event:999'];
  for (const key of keys) window.localStorage.setItem('merz-favorite-' + key, '1');
  catalog.homeCards = [{ ...events[0], id: 97, homeOnly: true, title: 'Solo en portada' }];
  responses['/api/page-events/60'] = { event: { ...events[0], id: 60, title: 'Solo en Eventos' } };
  t.after(() => {
    for (const key of keys) window.localStorage.removeItem('merz-favorite-' + key);
    delete catalog.homeCards;
    delete responses['/api/page-events/60'];
  });
  await open('/favoritos');
  assert.match(find('.account-row a[href="/evento/97"]').textContent, /Solo en portada/);
  assert.match(find('.account-row a[href="/partido/1"]').textContent, /Leones vs Tigres/);
  assert.match(find('.account-page').textContent, /Evento no disponible/);
  await click('.account-row a[href="/eventos/60"]');
  assert.match(find('.featured-event-back').textContent, /Volver a favoritos/);
  await click('.featured-event-back');
  assert.equal(location.pathname, '/favoritos');
  await click('.account-row button[aria-label$="Evento no disponible"]');
  assert.equal(window.localStorage.getItem('merz-favorite-event:999'), null);
});

test('al vencer la sesión se limpia la cuenta y se conserva la sección para volver al ingresar', async (t) => {
  accountSession(t);
  responses['/api/auth/me/orders'] = () => Response.json({ error: 'Sesión vencida' }, { status: 401 });
  await open('/historial-compras');
  assert.equal(location.pathname, '/iniciar-sesion');
  assert.equal(window.sessionStorage.getItem('merz-return-to'), '/historial-compras');
  assert.equal(window.localStorage.getItem('merz-auth-token'), null);
  assert.equal(window.localStorage.getItem('merz-user'), null);
  assert.equal(document.querySelector('.navbar__account, .account-page'), null);
});

test('el enlace directo a la cuenta requiere iniciar sesión y recuerda el destino', async (t) => {
  t.after(() => window.sessionStorage.removeItem('merz-return-to'));
  await open('/cuenta');
  assert.equal(location.pathname, '/iniciar-sesion');
  assert.equal(window.sessionStorage.getItem('merz-return-to'), '/cuenta');
});

test('el menú móvil permite editar el nombre y cerrar sesión sin conservar el último pedido', async (t) => {
  const user = accountSession(t);
  responses['/api/auth/me'] = ({ method, body, headers }) => {
    if (method !== 'PATCH') return Response.json({ user });
    assert.equal(headers.get('Authorization'), 'Bearer cuenta-7');
    assert.deepEqual(JSON.parse(body), { name: 'Jazmín  López' });
    return Response.json({ name: 'Jazmín López' });
  };
  await open();
  await click('.navbar__hamburger');
  await click('.mobile-menu__link[href="/ajustes-cuenta"]');
  assert.equal(location.pathname, '/ajustes-cuenta');
  const name = find('.account-settings input');
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(name, 'Jazmín  López');
    name.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
  await click('.account-settings button');
  assert.equal(find('.navbar__account bdi').textContent, 'Jazmín');
  assert.equal(find('.mobile-menu__account').textContent, 'Jazmín López');
  assert.deepEqual(JSON.parse(window.localStorage.getItem('merz-user')), { ...user, name: 'Jazmín López' });
  window.sessionStorage.setItem('merz-last-checkout-order', '{"order":{"id":23}}');
  await click('.navbar__hamburger');
  await click('button.mobile-menu__link');
  assert.equal(location.pathname, '/');
  assert.equal(window.sessionStorage.getItem('merz-last-checkout-order'), null);
  assert.equal(window.sessionStorage.getItem('merz-return-to'), null);
  assert.ok(find('.navbar__login'));
});

test('el historial se actualiza al cambiar de cuenta en otra pestaña', async (t) => {
  accountSession(t);
  responses['/api/auth/me/orders'] = { orders: [{ id: 18, status: 'paid', total: 12, createdAt: '2026-12-28', items: [] }] };
  await open('/historial-compras');
  assert.match(find('.account-page').textContent, /ME-18/);
  responses['/api/auth/me'] = { user: { name: 'Pedro Torres' } };
  responses['/api/auth/me/orders'] = { orders: [] };
  window.localStorage.setItem('merz-auth-token', 'cuenta-8');
  await act(async () => window.dispatchEvent(new window.StorageEvent('storage', { key: 'merz-auth-token' })));
  assert.equal(location.pathname, '/historial-compras');
  assert.equal(find('.navbar__account bdi').textContent, 'Pedro');
  assert.match(find('.account-page').textContent, /Todavía no/);
  assert.equal(document.querySelector('.account-order'), null);
});

test('una cuenta registrada recorre entradas, adicionales y medios de pago', async () => {
  window.localStorage.setItem('merz-event-cart', JSON.stringify([{ ...events[0], type: 'event', currency: 'PEN', quantity: 1 }]));
  window.localStorage.setItem('merz-auth-token', 'sesion-de-prueba');
  responses['/api/auth/me'] = { user: { id: 7, name: 'Ana Ruiz', email: 'ana@example.com', role: 'user' } };
  responses['/api/payments/culqi/config'] = { enabled: false, publicKey: null };
  try {
    await open('/checkout');
    assert.equal(find('.navbar__account bdi').textContent, 'Ana');
    assert.equal(find('.navbar__account').title, 'Ana Ruiz');
    assert.equal(find('.checkout-fields input[autocomplete="given-name"]').value, 'Ana');
    const phone = find('.checkout-fields input[autocomplete="tel"]');
    await act(async () => {
      Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(phone, '987654321');
      phone.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
    await click('.checkout-buyer .checkout-button');
    assert.match(find('.checkout-panel h2').textContent, /Selecciona tus entradas/);
    await click('.checkout-quantity button:last-child');
    assert.match(find('.checkout-summary__total').textContent, /40.00/);
    await click('.checkout-actions .checkout-button');
    assert.match(find('.checkout-no-extras').textContent, /Sin adicionales/);
    await click('.checkout-actions .checkout-button');
    assert.equal(document.querySelectorAll('.checkout-method').length, 5);
    assert.match(find('.checkout-notice').textContent, /Culqi aún no está configurado/);
  } finally {
    window.localStorage.removeItem('merz-auth-token');
    delete responses['/api/auth/me'];
    delete responses['/api/payments/culqi/config'];
  }
});
