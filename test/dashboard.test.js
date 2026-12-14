import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';

test('el panel solo ofrece cuatro secciones y guarda cada ubicación por separado', async (t) => {
  const { window } = new JSDOM('<div id="root"></div>', { url: 'http://localhost/panel-anuncios/?seccion=users' });
  const { document } = window;
  const requests = [];
  const records = {
    '/api/auth/me': { user: { name: 'Admin', role: 'admin' } },
    '/api/events': { events: [{ id: 1, title: 'Concierto', categoryId: 1, isOnHome: true, isInCollections: true, isFeatured: false, price: 20 }] },
    '/api/football': { matches: [{ id: 1, homeTeam: 'Local', awayTeam: 'Visitante', isInCollections: true, price: 15 }] },
    '/api/categories': { categories: [{ id: 1, name: 'Rock', slug: 'rock', isInNav: true }] },
    '/api/images': { images: [] },
  };
  window.scrollTo = () => {};
  Object.assign(globalThis, {
    window, document, sessionStorage: window.sessionStorage, localStorage: window.localStorage,
    IS_REACT_ACT_ENVIRONMENT: true,
    fetch: async (path, options) => {
      requests.push([path, options.method, options.body && JSON.parse(options.body)]);
      return options.method ? new Response(null, { status: 204 }) : Response.json(records[path]);
    },
  });
  const vite = await createServer({
    root: 'dashboard', configFile: false, appType: 'custom', optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  });
  const requirePanel = createRequire(new URL('../dashboard/package.json', import.meta.url));
  const { act } = requirePanel('react');
  t.after(async () => { window.close(); await vite.close(); });
  await act(async () => { await vite.ssrLoadModule('/src/main.jsx'); });
  const click = async (label) => {
    const button = document.querySelector('button[aria-label="' + label + '"]');
    assert.ok(button, label);
    await act(async () => button.click());
  };
  assert.deepEqual([...document.querySelectorAll('#admin-navigation button')].map((el) => el.textContent),
    ['Colecciones', 'Categorías', 'Catálogo de eventos', 'Slider']);
  assert.equal(document.querySelector('h1').textContent, 'Colecciones');
  assert.deepEqual(new Set(requests.map(([path]) => path)), new Set(Object.keys(records)));
  await click('Mostrar Local vs Visitante en Colecciones');
  assert.deepEqual(requests.at(-1), ['/api/football/1/collections', 'PATCH', { isInCollections: false }]);
  await click('Mostrar Concierto en Colecciones');
  assert.deepEqual(requests.at(-1), ['/api/events/1/collections', 'PATCH', { isInCollections: false }]);
  await click('Catálogo de eventos');
  await click('Mostrar Concierto en Catálogo de eventos');
  assert.deepEqual(requests.at(-1), ['/api/events/1/home', 'PATCH', { isOnHome: false }]);
  await click('Slider');
  await click('Mostrar Concierto en Slider');
  assert.deepEqual(requests.at(-1), ['/api/events/1/featured', 'PATCH', { isFeatured: true }]);
  await click('Categorías');
  await click('Mostrar Rock en la barra de categorías');
  assert.deepEqual(requests.at(-1), ['/api/categories/1', 'PATCH', { isInNav: false }]);
  await click('Editar Rock');
  assert.equal(document.querySelector('.admin-add-category input').value, 'Rock');
});
