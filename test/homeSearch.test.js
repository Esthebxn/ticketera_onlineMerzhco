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
    fetch: async (path) => {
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
    assert.ok(find('.navbar'));
    assert.ok(find('main.auth-page form'));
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
  await click('.auth-terms a');
  assert.ok(find('footer'));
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

test('los filtros se pueden compartir, borrar y cambiar sin perder parámetros ajenos', () => {
  const params = new URLSearchParams('origen=boletin&fecha=otro&pagina=-1');
  assert.deepEqual(readHomeSearch(params), { query: '', city: '', page: 1, dateFilter: 'all' });
  const filters = { query: 'R&B + salsa', city: 'lima', dateFilter: 'today', page: 2 };
  const next = changeHomeSearch(params, filters);
  assert.deepEqual(readHomeSearch(new URLSearchParams(next.toString())), filters);
  for (const change of [{ query: 'teatro' }, { city: 'cusco' }, { dateFilter: 'all' }]) {
    assert.equal(changeHomeSearch(next, change).has('pagina'), false);
  }
  assert.equal(changeHomeSearch(next, { query: '', city: '', dateFilter: 'all' }).toString(), 'origen=boletin');
  assert.equal(eventBackLink({ categoryBack: '/futbol?pagina=2' }), '/futbol?pagina=2');
  assert.deepEqual(eventBackLink({ catalogSearch: '?pagina=3' }), { pathname: '/eventos', search: '?pagina=3' });
});

test('se recuperan la consulta, la ciudad, la fecha y la página al volver de una ficha', async () => {
  await open('/?ciudad=lima&fecha=today');
  await type('musica');
  assert.equal(location.search, '?ciudad=lima&fecha=today');
  await click('.search-bar-button');
  await click('button[aria-label="Página 2"]');
  assert.equal(document.querySelectorAll('.event-card').length, 3);
  await click('.event-card-buy-button');
  assert.equal(location.pathname, '/evento/9');
  await click('.event-details__back');
  assert.equal(location.search, '?ciudad=lima&fecha=today&q=musica&pagina=2');
  assert.equal(input().value, 'musica');
  assert.equal(find('.search-bar-city select').value, 'lima');
  assert.equal(find('.event-card-title').textContent, 'Música 9');
  await click('.home__date-filters button:first-child');
  assert.equal(location.search, '?ciudad=lima&q=musica');
  await click('.event-card-link');
  assert.equal(location.pathname, '/evento-destacado/1');
  await click('.featured-event-back');
  assert.equal(input().value, 'musica');
  await type('');
  assert.equal(location.search, '?ciudad=lima');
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

test('cada fecha muestra su propio mapa y precio y añade la entrada correcta', async () => {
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
  await click('.featured-ticket-dialog__close');
  assert.equal(find('dialog').open, false);
  await click('.featured-show:first-child .featured-tickets');
  assert.equal(document.querySelector('dialog img'), null);
  assert.equal(find('dialog[open] strong').textContent, 'S/ 20.00');
});
