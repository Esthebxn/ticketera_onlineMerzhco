import assert from 'node:assert/strict';
import test from 'node:test';
import { pool } from '../src/db.js';
import { publishedEvents, writeEvent } from '../src/eventCatalog.js';
import { saveCategoryLayout } from '../src/categoryLayout.js';
import { searchMetadata } from '../src/searchCatalog.js';
import { categoryListings } from '../../shared/categoryLayout.js';
import { matchingItems, searchItems } from '../../src/services/eventSearch.js';

test('el buscador refleja eventos, partidos y afiches publicados en cualquier categoría', async (t) => {
  const db = await pool.getConnection();
  t.after(async () => { db.destroy(); await pool.end(); });
  for (const table of ['categories', 'events', 'event_extra_categories', 'site_settings']) {
    await db.query(`CREATE TEMPORARY TABLE stub_${table} LIKE ${table}`);
    await db.query(`CREATE TEMPORARY TABLE ${table} LIKE stub_${table}`);
  }
  await db.query('CREATE TEMPORARY TABLE images (file_name VARCHAR(100) PRIMARY KEY)');
  await db.query("INSERT INTO images VALUES ('uno.jpg'), ('dos.png')");
  await db.query("INSERT INTO categories (id,slug,name) VALUES (1,'cumbia','Cumbia'),(2,'jazz','Jazz')");
  const event = {
    title: 'Noche del Pacífico', categoryId: 1, extraCategoryIds: [2], date: '2027-06-01', price: 20,
    location: 'Anfiteatro, Trujillo', image: '/uploads/slider.jpg', isOnHome: false, isFeatured: false,
  };
  const id = await writeEvent(db, event, null);
  await writeEvent(db, { ...event, title: 'Borrador', isPublished: false }, null);
  const matches = [{ id, homeTeam: 'Águilas', awayTeam: 'Leones', stadium: 'Central', city: 'Lima' }];
  const read = async () => {
    const events = await publishedEvents({}, db);
    return searchItems(events, matches, await searchMetadata(db, events, matches), true);
  };
  let items = await read();
  assert.equal(matchingItems(items, 'pACIFICO trujillo')[0].href, '/evento/' + id);
  assert.equal(matchingItems(items, 'Cumbia').length, 1);
  assert.equal(matchingItems(items, 'jazz anfiteatro').length, 1);
  assert.equal(matchingItems(items, 'borrador').length, 0);
  assert.equal(matchingItems(items, 'futbol aguilas')[0].href, '/partido/' + id);

  const page = { categoryId: 2, slug: 'jazz' };
  await saveCategoryLayout(db, page, categoryListings(await publishedEvents({}, db)), {
    columns: 3, items: [
      { image: '/uploads/uno.jpg', alt: 'Orquesta Azul', link: 'event:' + id },
      { image: '/uploads/dos.png', alt: 'Concurso de saxofón' },
    ],
  });
  items = await read();
  assert.equal(matchingItems(items, 'orquesta azul')[0].image, '/uploads/uno.jpg');
  assert.equal(matchingItems(items, 'pacifico').length, 1);
  assert.equal(matchingItems(items, 'saxofon')[0].href, '/categoria/jazz#afiche-1');
  await writeEvent(db, { ...event, title: 'Encuentro', extraCategoryIds: [] }, null, id);
  items = await read();
  assert.equal(matchingItems(items, 'orquesta').length, 0);
  assert.equal(matchingItems(items, 'pacifico').length, 0);
  assert.equal(matchingItems(items, 'encuentro')[0].image, event.image);
  assert.equal(matchingItems(items, 'saxofon')[0].href, '/categoria/jazz#afiche-0');
  await writeEvent(db, { ...event, isPublished: false }, null, id);
  assert.equal(matchingItems(await read(), 'cumbia').length, 0);
});
