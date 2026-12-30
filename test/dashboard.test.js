import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';

test('el panel separa la página /eventos de las cuatro secciones de inicio', async (t) => {
  const { window } = new JSDOM('<div id="root"></div>', { url: 'http://localhost/panel-anuncios/?seccion=users' });
  const { document } = window;
  const requests = [];
  const authorizations = [];
  const records = {
    '/api/events?homeCards=true': { events: [
      { id: 1, title: 'Concierto', categoryId: 1, categorySlug: 'rock', isOnHome: true, isInCollections: true, isFeatured: false, price: 20 },
      { id: 5, title: 'Otro', categoryId: 1, isOnHome: false, price: 30 },
    ] },
    '/api/football': { matches: [{ id: 1, homeTeam: 'Local', awayTeam: 'Visitante', isInCollections: true, price: 15 }] },
    '/api/categories': { categories: [{ id: 1, name: 'Rock', slug: 'rock', isInNav: true }] },
    '/api/category-pages': { pages: ['todas', 'rock'].map((slug) => ({ slug, layout: { columns: 4, items: [] } })) },
    '/api/images': { maxImageMB: 1, images: [{ id: 9, url: '/uploads/rock.jpg', originalName: 'Rock.jpg' }] },
    '/api/admin/page-events': { events: [{ id: 3, title: 'Exclusivo', price: 25, isPublished: true }] },
    '/api/contact-requests': { requests: [{ id: 7, requestType: 'Necesito ayuda con mis boletos',
      document: '12345678', subject: 'Consulta de pedido', firstName: 'Ana', lastName: 'Pérez',
      email: 'ana@example.com', phone: '987654321', message: 'Necesito ayuda con mi pedido.', createdAt: '2026-12-19' }] },
  };
  window.scrollTo = () => {};
  window.HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
  window.HTMLDialogElement.prototype.close ??= function () { this.open = false; };
  window.sessionStorage.setItem('merz-panel-token', 'expired-panel-token');
  window.localStorage.setItem('merz-auth-token', 'expired-site-token');
  Object.assign(globalThis, {
    window, document, FormData: window.FormData, sessionStorage: window.sessionStorage, localStorage: window.localStorage,
    IS_REACT_ACT_ENVIRONMENT: true,
    fetch: async (path, options) => {
      authorizations.push(options.headers.get('Authorization'));
      if (path === '/api/images' && options.method === 'POST') {
        const file = options.body.get('image');
        assert.equal(options.headers.has('Content-Type'), false);
        requests.push([path, 'POST', file.name]);
        return Response.json({ id: 10, name: file.name, url: '/uploads/nuevo.jpg', size: file.size });
      }
      requests.push([path, options.method, options.body && JSON.parse(options.body)]);
      if (path === '/api/category-pages/rock/layout') {
        const layout = JSON.parse(options.body);
        records['/api/category-pages'].pages[1].layout = layout;
        return Response.json({ layout });
      }
      if (path === '/api/events' && options.method === 'POST') {
        records['/api/events?homeCards=true'].events.push({ ...JSON.parse(options.body), id: 20 });
        records['/api/category-pages'].pages[1].layout.items.push({ link: 'event:20', image: '', format: 'square' });
        return Response.json({ id: 20 });
      }
      if (path.endsWith('/home-card')) {
        const source = records['/api/events?homeCards=true'];
        const homeCard = JSON.parse(options.body);
        if (options.method === 'PUT') source.homeCards = [{ ...source.events[0], homeCard }];
        else source.homeCards.push({ id: 9, homeOnly: true, homeCard });
        return Response.json({ homeCard });
      }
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
  assert.equal(document.querySelector('.admin-login-card'), null);
  assert.deepEqual([...document.querySelectorAll('#admin-navigation button')].map((el) => el.textContent),
    ['Colecciones', 'Categorías', 'Home Collection', 'Slider', 'Página /eventos', 'Solicitudes']);
  assert.equal(document.querySelector('h1').textContent, 'Colecciones');
  assert.deepEqual(new Set(requests.map(([path]) => path)), new Set(Object.keys(records)));
  assert.ok(authorizations.every((authorization) => authorization === null));
  await click('Solicitudes');
  assert.match(document.querySelector('.contact-request-card').textContent, /MC-7 · Consulta de pedido/);
  assert.match(document.querySelector('.contact-request-card').textContent, /Necesito ayuda con mi pedido/);
  await click('Colecciones');
  await click('Mostrar Local vs Visitante en Colecciones');
  assert.deepEqual(requests.at(-1), ['/api/football/1/collections', 'PATCH', { isInCollections: false }]);
  await click('Mostrar Concierto en Colecciones');
  assert.deepEqual(requests.at(-1), ['/api/events/1/collections', 'PATCH', { isInCollections: false }]);
  await click('Home Collection');
  assert.equal(document.querySelector('h1').textContent, 'Eventos');
  assert.equal(document.querySelectorAll('.home-card-panel__edit').length, 1);
  assert.match(document.querySelector('.home-card-panel__edit .collection-poster').style.backgroundImage, /\/uploads\/musica-inicio\.jpg/);
  await click('Editar tarjeta Concierto');
  const chooseImage = async (type, bytes) => {
    const input = document.querySelector('.home-card-editor input[type=file]');
    const file = new window.File([new Uint8Array(bytes)], 'nuevo.jpg', { type });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    await act(async () => input.dispatchEvent(new window.Event('change', { bubbles: true })));
  };
  await chooseImage('image/jpeg', 1024 * 1024 + 1);
  assert.match(document.querySelector('.home-card-editor [role=alert]').textContent, /1 MB/);
  await chooseImage('image/jpeg', 0);
  assert.match(document.querySelector('.home-card-editor [role=alert]').textContent, /vacía/);
  await chooseImage('text/plain', 1024);
  assert.match(document.querySelector('.home-card-editor [role=alert]').textContent, /JPG/);
  assert.ok(!requests.some(([url, method]) => url === '/api/images' && method === 'POST'));
  await chooseImage('image/jpeg', 1024);
  assert.deepEqual(requests.at(-1), ['/api/images', 'POST', 'nuevo.jpg']);
  assert.equal(document.querySelector('.home-card-editor [name=image]').value, '/uploads/nuevo.jpg');
  const card = { date: '2027-08-16', time: '17:30', category: 'Música', title: 'Concierto de verano',
    description: 'En la playa', price: 39.5, image: '/uploads/rock.jpg' };
  const fillCard = async (values) => {
    for (const [key, value] of Object.entries(values)) {
      const input = document.querySelector('.home-card-editor [name="' + key + '"]');
      await act(async () => {
        Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value').set.call(input, String(value));
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
      });
    }
  };
  await fillCard(card);
  assert.match(document.querySelector('.home-card-editor__preview').textContent, /Concierto de verano/);
  assert.equal(document.querySelector('.admin-event-categories'), null);
  await act(async () => document.querySelector('.home-card-editor .admin-primary').click());
  assert.deepEqual(requests.find(([path]) => path === '/api/events/1/home-card'), ['/api/events/1/home-card', 'PUT', card]);
  assert.ok(document.querySelector('[aria-label="Editar tarjeta Concierto de verano"]'));
  await act(async () => document.querySelector('.home-card-panel .admin-primary').click());
  const second = { ...card, title: 'Tarjeta nueva' };
  await fillCard(second);
  await act(async () => document.querySelector('.home-card-editor .admin-primary').click());
  assert.deepEqual(requests.find(([path]) => path === '/api/events/home-card'), ['/api/events/home-card', 'POST', second]);
  assert.equal(document.querySelectorAll('.home-card-panel__edit').length, 2);
  await click('Editar tarjeta Tarjeta nueva');
  const preset = [...document.querySelectorAll('.home-card-editor button')].find((item) => item.textContent.includes('Complejo Santa Rosa'));
  await act(async () => preset.click());
  const seatMap = '/maps/complejo-santa-rosa-2027.webp';
  assert.equal(document.querySelector('.admin-ticket-zones img').getAttribute('src'), seatMap);
  await act(async () => document.querySelector('.admin-ticket-zones .admin-text-button').click());
  const prices = document.querySelectorAll('.admin-ticket-zone input[type=number]');
  assert.equal(prices.length, 2);
  assert.ok([...prices].every((input) => input.required && !input.value));
  for (const [index, amount] of ['70', '35.50'].entries()) {
    await act(async () => {
      Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(prices[index], amount);
      prices[index].dispatchEvent(new window.Event('input', { bubbles: true }));
    });
  }
  assert.equal(document.querySelector('.home-card-editor [name=price]').readOnly, true);
  assert.match(document.querySelector('.home-card-editor__preview').textContent, /Desde S\/ 35\.50/);
  await act(async () => document.querySelector('.home-card-editor .admin-primary').click());
  assert.deepEqual(requests.find(([path]) => path === '/api/events/9/home-card'), ['/api/events/9/home-card', 'PUT', {
    ...second, price: 35.5, seatMap, ticketZones: [{ name: 'Zona VIP', price: '70' }, { name: 'Zona General', price: '35.50' }],
  }]);
  await click('Slider');
  assert.doesNotMatch(document.querySelector('.admin-section').textContent, /Tarjeta nueva|Concierto de verano/);
  await click('Mostrar Concierto en Slider');
  assert.deepEqual(requests.at(-1), ['/api/events/1/featured', 'PATCH', { isFeatured: true }]);
  await click('Editar Concierto');
  assert.equal(document.querySelector('.admin-slider-preview'), null);
  await act(async () => document.querySelector('.admin-media-input .admin-upload-picker-grid button').click());
  const previews = [...document.querySelectorAll('.admin-slider-preview .slider-artwork > img')];
  assert.deepEqual(previews.map((img) => img.alt), ['Afiche en computadora', 'Afiche en celular']);
  assert.ok(previews.every((img) => img.getAttribute('src') === '/uploads/rock.jpg'));
  await click('Quitar Afiche del evento');
  assert.equal(document.querySelector('.admin-slider-preview'), null);
  await click('Categorías');
  assert.equal(document.querySelector('.admin-topbar, .admin-breadcrumb'), null);
  assert.equal(document.querySelector('h1').textContent, 'Categorías');
  assert.ok(document.querySelector('.admin-sidebar [aria-label="Ver sitio"]'));
  await click('Contraer menú');
  await click('Buscar en el panel');
  const search = document.querySelector('input[aria-label="Buscar en el panel"]');
  assert.equal(document.activeElement, search);
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(search, 'Rock');
    search.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
  assert.match(document.querySelector('.admin-finder__list').textContent, /Rock/);
  await act(async () => search.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
  assert.equal(document.querySelector('.admin-section').hidden, false);
  await click('Expandir menú');
  assert.equal(document.querySelector('.admin-add-category'), null);
  const links = [...document.querySelectorAll('.admin-category-list a.admin-text-button')];
  assert.equal(links.length, 2);
  for (const [index, slug] of ['todas', 'rock'].entries()) {
    assert.equal(links[index].target, '_blank');
    assert.equal(links[index].textContent.trim(), 'Ver contenido');
    assert.equal(links[index].getAttribute('href'), '/panel-anuncios/?seccion=categories&categoria=' + slug);
  }
  await click('Mostrar Rock en la barra de categorías');
  assert.deepEqual(requests.at(-1), ['/api/categories/1', 'PATCH', { isInNav: false }]);
  const openEditor = (index) => act(async () => {
    window.history.pushState(null, '', links[index].href);
    window.dispatchEvent(new window.PopStateEvent('popstate'));
  });
  await openEditor(1);
  assert.equal(document.querySelector('h1').textContent, 'Rock');
  assert.equal(document.querySelector('.admin-category-event-grid, .category-cards'), null);
  await act(async () => document.querySelector('.admin-category-boxes .admin-primary').click());
  await act(async () => document.querySelector('dialog[open] .admin-upload-picker-grid button').click());
  await act(async () => document.querySelector('dialog .admin-primary').click());
  assert.equal(document.querySelectorAll('.category-cards li').length, 1);
  await act(async () => document.querySelector('.category-design__actions .admin-primary').click());
  assert.deepEqual(requests.at(-1).slice(0, 2), ['/api/category-pages/rock/layout', 'PUT']);
  assert.equal(requests.at(-1)[2].items[0].image, '/uploads/rock.jpg');
  await act(async () => document.querySelector('.category-design__tools .admin-text-button').click());
  assert.equal(document.querySelector('.admin-editor select').value, '1');
  const eventForm = document.querySelector('.admin-editor');
  await act(async () => {
    const title = eventForm.querySelector('input');
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(title, 'Concierto sin afiche');
    title.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
  await act(async () => eventForm.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })));
  assert.equal(requests.find(([path]) => path === '/api/events')[2].publishCategory, 'rock');
  assert.equal(document.querySelectorAll('.category-cards li').length, 2);
  assert.equal(document.querySelector('.category-cards li:last-child h3').textContent, 'Concierto sin afiche');
  assert.match(document.querySelector('.admin-notice').textContent, /publicada en Rock/);
  await openEditor(0);
  assert.equal(document.querySelector('h1').textContent, 'Todas las categorías');
  assert.equal(document.querySelector('.category-cards'), null);
  await click('Página /eventos');
  assert.deepEqual([...document.querySelectorAll('.admin-slider-card h3')].map((el) => el.textContent), ['Exclusivo']);
  await click('Mostrar Exclusivo en Página /eventos');
  assert.deepEqual(requests.at(-1), ['/api/admin/page-events/3/visibility', 'PATCH', { isPublished: false }]);
  await click('Editar Exclusivo');
  assert.equal(document.querySelector('.admin-editor select'), null);
  assert.equal(document.querySelector('.admin-slider-preview'), null);
  await act(async () => document.querySelector('.admin-editor').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })));
  assert.ok(requests.some(([path, method]) => path === '/api/admin/page-events/3' && method === 'PUT'));
  await act(async () => document.querySelector('.admin-placement-actions .admin-primary').click());
  await act(async () => document.querySelector('.admin-editor').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })));
  assert.ok(requests.some(([path, method]) => path === '/api/admin/page-events' && method === 'POST'));
});
