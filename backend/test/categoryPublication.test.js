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
    'football_matches', 'site_settings']) {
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
});
