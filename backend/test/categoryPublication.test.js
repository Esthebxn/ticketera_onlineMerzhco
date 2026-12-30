import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { app } from '../src/server.js';
import { pool } from '../src/db.js';

test('Publicar desde el panel en cada categoría de la web', async (t) => {
  // Use the real category list and isolate all publications in a single MariaDB session.
  const db = await pool.getConnection();
  t.after(async () => { db.destroy(); await pool.end(); });
  const [categories] = await db.query('SELECT id,slug,name FROM categories ORDER BY name');
  assert.ok(categories.length);
  for (const table of ['users', 'images', 'categories', 'category_pages', 'events', 'event_extra_categories',
    'football_matches', 'site_settings', 'orders', 'order_items']) {
    await db.query(`CREATE TEMPORARY TABLE stub_${table} LIKE ${table}`);
    await db.query(`CREATE TEMPORARY TABLE ${table} LIKE stub_${table}`);
  }
  await db.query('INSERT INTO categories (id,slug,name) VALUES ?', [categories.map((c) => [c.id, c.slug, c.name])]);
  await db.query("INSERT INTO users (name,email,password_hash,role) VALUES ('Panel','panel@example.invalid','','admin')");
  await db.query("INSERT INTO images (user_id,file_name,original_name,mime_type,file_size) VALUES (1,'afiche.jpg','afiche.jpg','image/jpeg',1)");
  t.mock.method(pool, 'getConnection', async () => db);
  t.mock.method(pool, 'query', db.query.bind(db));
  t.mock.method(pool, 'execute', db.execute.bind(db));
  t.mock.method(db, 'release', () => {});
  process.env.NODE_ENV = 'development';
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port;
  const request = async (path, method = 'GET', body) => {
    const response = await fetch(base + '/api/' + path, {
      method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const result = response.status === 204 ? null : await response.json();
    assert.ok(response.ok, method + ' ' + path + ' ' + (result?.error ?? response.status));
    return result;
  };
  await t.test('el panel guarda una imagen mayor de 8 MB y devuelve su URL de uploads', async () => {
    const original = await readFile(new URL('../../src/assets/musica-inicio.jpg', import.meta.url));
    const image = new Blob([original, new Uint8Array(9 * 1024 * 1024 - original.length)], { type: 'image/jpeg' });
    const body = new FormData();
    body.append('image', image, 'prueba.jpg');
    const { maxImageMB } = await request('images');
    const upload = await fetch(base + '/api/images', { method: 'POST', body });
    const result = await upload.json();
    if (maxImageMB < 9) {
      assert.equal(upload.status, 413);
      assert.match(result.error, /MB/);
      return;
    }
    assert.equal(upload.status, 201, result.error);
    try {
      assert.equal(result.size, image.size);
      assert.match(result.url, /^\/uploads\/[\w-]+\.jpg$/);
      const response = await fetch(base + result.url);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('content-type'), 'image/jpeg');
      assert.deepEqual(await response.arrayBuffer(), await image.arrayBuffer());
      assert.ok((await request('images')).images.some((file) => file.url === result.url));
    } finally {
      await request('images/' + result.id, 'DELETE');
    }
    if (Number(process.env.MAX_IMAGE_MB || 8) < 9) {
      const rejected = await fetch(base + '/api/event-submissions/images', { method: 'POST', body });
      assert.equal(rejected.status, 413);
      assert.match((await rejected.json()).error, /MB/);
    }
  });
  const pages = [...categories, { slug: 'todas', name: 'Todas las categorías' }];
  for (const { id, slug, name } of pages) {
    await t.test(name, async () => {
      const path = 'category-pages/' + slug;
      const read = async () => (await request(path)).cards;
      assert.deepEqual(await read(), []);
      const event = { title: 'Prueba ' + name, categoryId: id ?? categories[0].id, date: '2027-04-20',
        time: '20:00', location: 'Teatro, Lima', price: 29.5 };
      const created = await request('events', 'POST', { ...event, publishCategory: slug });
      assert.deepEqual((await read()).map((card) => card.title), [event.title]);
      const updated = { ...event, title: name + ' editado', image: '/uploads/afiche.jpg' };
      await request('events/' + created.id, 'PUT', updated);
      const [card] = await read();
      assert.equal(card.id, created.id);
      assert.equal(card.poster.image, updated.image);
      assert.equal((await request('events/' + card.id)).event.title, updated.title);
      const { layout } = (await request('category-pages')).pages.find((page) => page.slug === slug);
      assert.deepEqual(layout.items.map((item) => item.link), ['event:' + created.id]);
      const poster = { image: '/uploads/afiche.jpg', alt: 'Afiche de ' + name };
      await request(path + '/layout', 'PUT', { columns: 3, items: [poster, ...layout.items] });
      assert.deepEqual((await read()).map((item) => item.poster.alt), [poster.alt, updated.title]);
      if (slug === 'futbol' || slug === 'todas') {
        const match = await request('football', 'POST', { homeTeam: 'A', awayTeam: 'B', date: event.date,
          stadium: 'Estadio', city: 'Lima', price: 20, publishCategory: slug });
        const last = (await read()).at(-1);
        assert.equal(last.type, 'football');
        assert.equal(last.id, match.id);
        assert.equal(last.isInCollections, false);
      }
      await request(path + '/layout', 'PUT', { columns: 4, items: [] });
      assert.deepEqual(await read(), []);
    });
  }
  assert.ok((await request('category-pages')).pages.every((page) => !page.layout.items.length));
  assert.equal((await request('search-catalog')).homeCards.length, 0);
  assert.equal((await request('page-events')).total, 0);

  await t.test('la ficha y el pedido usan el mismo mapa, zonas y precios de venta', async () => {
    const { token } = await request('auth/register', 'POST', {
      name: 'Comprador de prueba', email: 'buyer@example.invalid', password: 'solo-para-la-prueba',
    });
    const order = (items) => fetch(base + '/api/orders', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ items }),
    });
    const seatMap = '/maps/complejo-santa-rosa-2027.webp';
    const ticketZones = [{ name: 'VIP', price: 75.5 }, { name: 'General', price: 35 }];
    const config = { seatMap, ticketZones, date: '2027-05-21' };
    const card = { ...config, title: 'Festival', description: 'Teatro, Lima' };
    const { id } = await request('events/home-card', 'POST', card);
    const { event } = await request('events/' + id);
    assert.equal(event.price, 35);
    assert.deepEqual(event.ticketZones, ticketZones);
    assert.equal(event.seatMap, seatMap);

    const linked = await request('events', 'POST', {
      title: 'Concierto', location: 'Lima', categoryId: categories[0].id, date: config.date, price: 17, isOnHome: true,
    });
    await request('events/' + linked.id + '/home-card', 'PUT', card);
    await request('events/' + linked.id + '/home-card', 'PUT', { title: 'Otra portada', date: config.date, price: 99 });
    const shared = (await request('events/' + linked.id)).event;
    assert.equal(shared.title, 'Concierto');
    assert.deepEqual(shared.ticketZones, ticketZones);
    assert.equal(shared.seatMap, seatMap);
    assert.equal(shared.price, 35);
    const page = await request('admin/page-events', 'POST', { ...config, title: 'Teatro', location: 'Lima' });
    assert.deepEqual((await request('page-events/' + page.id)).event.ticketZones, ticketZones);
    const match = await request('football', 'POST', {
      ...config, stadium: 'Estadio', homeTeam: 'Local', awayTeam: 'Visita', city: 'Lima',
    });
    assert.deepEqual((await request('football')).matches.find((item) => item.id === match.id).ticketZones, ticketZones);

    const vip = { id, type: 'event', quantity: 2, ticketZone: 'VIP', expectedPrice: 75.5 };
    const general = { id, type: 'event', quantity: 1, ticketZone: 'General' };
    assert.equal((await order([{ ...vip, ticketZone: '' }])).status, 400);
    assert.equal((await order([{ ...vip, ticketZone: 'Inexistente' }])).status, 409);
    assert.equal((await order([{ ...vip, expectedPrice: 20 }])).status, 409);
    assert.equal((await order([vip, vip])).status, 400);
    assert.equal((await db.query('SELECT id FROM orders'))[0].length, 0);

    const sale = await order([vip, general, { ...general, id: linked.id }, { ...vip, id: page.id },
      { ...general, type: 'football', id: match.id }]);
    assert.equal(sale.status, 201);
    assert.equal((await sale.json()).total, 407);
    const [lines] = await db.query('SELECT ticket_zone,unit_price,quantity FROM order_items ORDER BY id');
    assert.deepEqual(lines.slice(0, 2), [
      { ticket_zone: 'VIP', unit_price: 75.5, quantity: 2 },
      { ticket_zone: 'General', unit_price: 35, quantity: 1 },
    ]);
    await request('events/' + id + '/home-card', 'PUT', { ...card, ticketZones: [], seatMap: '', price: 19 });
    const updated = (await request('events/' + id)).event;
    assert.deepEqual(updated.ticketZones, []);
    assert.equal(updated.seatMap, null);
    assert.equal(updated.price, 19);
    assert.equal((await order([vip])).status, 409);
    assert.equal((await order([{ id, type: 'event', quantity: 1 }])).status, 201);
  });

  await t.test('cada cuenta solo puede editar su nombre y consultar sus propios pedidos', async () => {
    const register = (name, email) => request('auth/register', 'POST', {
      name, email, password: 'solo-para-la-prueba',
    });
    const ana = await register('Ana Ruiz', 'ana@example.invalid');
    const juan = await register('Juan Díaz', 'juan@example.invalid');
    const account = (token, path = '', body) => fetch(base + '/api/auth/me' + path, {
      method: body ? 'PATCH' : 'GET',
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
      body: JSON.stringify(body),
    });
    assert.equal((await account(null, '/orders')).status, 401);
    assert.equal((await account(null, '', { name: 'Sin sesión' })).status, 401);
    for (const name of ['  ', 'A', 'a'.repeat(121), ['otro']]) {
      assert.equal((await account(ana.token, '', { name })).status, 400);
    }
    const update = await account(ana.token, '', {
      name: '  Ana   María  ', id: juan.user.id, email: 'otro@example.invalid', role: 'admin',
    });
    assert.equal(update.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await update.json(), { name: 'Ana María' });
    const { user } = await (await account(ana.token)).json();
    assert.equal(user.name, 'Ana María');
    assert.equal(user.role, 'user');
    assert.equal(user.email, ana.user.email);
    assert.equal((await (await account(juan.token)).json()).user.name, 'Juan Díaz');

    const [paid] = await db.execute("INSERT INTO orders (user_id,status,total) VALUES (?,'paid',65)", [ana.user.id]);
    const [pending] = await db.execute('INSERT INTO orders (user_id,total) VALUES (?,12)', [ana.user.id]);
    await db.query('INSERT INTO order_items (order_id,item_type,item_id,title_snapshot,ticket_zone,unit_price,quantity) VALUES ?', [[
      [paid.insertId, 'event', 42, 'Festival', 'VIP', 45, 1],
      [paid.insertId, 'event', 42, 'Festival', 'General', 10, 2],
      [pending.insertId, 'football', 1, 'Partido', null, 12, 1],
    ]]);
    const history = await account(ana.token, '/orders');
    assert.equal(history.headers.get('cache-control'), 'no-store');
    const { orders } = await history.json();
    assert.deepEqual(orders.map(({ id, status, total }) => [id, status, total]), [
      [pending.insertId, 'pending', 12], [paid.insertId, 'paid', 65],
    ]);
    assert.deepEqual(orders[1].items.map(({ itemType, title, ticketZone, quantity }) =>
      [itemType, title, ticketZone, quantity]), [['event', 'Festival', 'VIP', 1], ['event', 'Festival', 'General', 2]]);
    assert.deepEqual(await (await account(juan.token, '/orders?user_id=' + ana.user.id)).json(), { orders: [] });
  });
});
