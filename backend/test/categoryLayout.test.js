import assert from 'node:assert/strict';
import test from 'node:test';
import { categoryCards, categoryListings, defaultLayout, emptyPoster } from '../../shared/categoryLayout.js';
import { pagesWithLayouts, saveCategoryLayout } from '../src/categoryLayout.js';
import { pool } from '../src/db.js';

const cumbia = { categoryId: 1, slug: 'cumbia' };
const conciertos = { categoryId: 2, slug: 'conciertos' };
const todas = { slug: 'todas' };
const gallery = { ...emptyPoster, image: '/uploads/uno.jpg', alt: 'Festival' };
const linked = { ...gallery, image: '/uploads/dos.png', link: 'event:5', format: 'square', fit: 'cover', x: 25 };
const listings = categoryListings([{ id: 5, title: 'Cumbia', image: 'slider.jpg' }, { id: 6, title: 'Otro' }]);

test('los eventos y partidos nunca generan afiches automáticos ni sustituyen imágenes retiradas', () => {
  const mixed = categoryListings([{ id: 5 }], [{ id: 5, homeTeam: 'A', awayTeam: 'B' }]);
  assert.deepEqual(categoryCards(mixed), []);
  const layout = { items: [{ ...linked, link: 'football:5' }, gallery, linked] };
  assert.deepEqual(categoryCards(mixed, layout).map((card) => card.type || 'event'), ['football', 'poster', 'event']);
  assert.deepEqual(categoryCards(new Map(), layout).map((card) => card.poster), [gallery]);
});

test('los afiches, diseño y orden de cada categoría se guardan por separado', async (t) => {
  const db = await pool.getConnection();
  t.after(async () => { db.destroy(); await pool.end(); });
  await db.query('CREATE TEMPORARY TABLE stub_settings LIKE site_settings');
  await db.query('CREATE TEMPORARY TABLE site_settings LIKE stub_settings');
  await db.query('CREATE TEMPORARY TABLE images (file_name VARCHAR(100) PRIMARY KEY)');
  await db.query("INSERT INTO images VALUES ('uno.jpg'), ('dos.png')");
  const read = async () => (await pagesWithLayouts(db, [cumbia, conciertos, todas])).map(({ layout }) => layout);
  assert.deepEqual(await read(), [defaultLayout, defaultLayout, defaultLayout]);
  const first = { columns: 2, items: [gallery, linked] };
  const second = { columns: 1, items: [{ ...gallery, format: 'horizontal' }] };
  await saveCategoryLayout(db, cumbia, listings, first);
  assert.deepEqual(await read(), [first, defaultLayout, defaultLayout]);
  await saveCategoryLayout(db, conciertos, new Map(), second);
  assert.deepEqual(await read(), [first, second, defaultLayout]);
  const cards = categoryCards(listings, (await read())[0]);
  assert.deepEqual(cards.map((card) => card.poster), first.items);
  assert.equal(cards[1].image, linked.image);
  assert.equal(listings.get('event:5').image, 'slider.jpg');
  for (const invalid of [{ ...linked, x: -1 }, { ...linked, y: 110 }, { ...linked, format: 'test' },
    { ...gallery, image: 'https://example.org/a.png' }, { ...linked, link: 'event:800' }]) {
    await assert.rejects(saveCategoryLayout(db, cumbia, listings, { columns: 4, items: [invalid] }), { status: 400 });
  }
  await assert.rejects(saveCategoryLayout(db, conciertos, new Map(), first), { status: 400 });
  await assert.rejects(saveCategoryLayout(db, cumbia, listings, { ...first, items: [linked, linked] }), { status: 400 });
  await assert.rejects(saveCategoryLayout(db, cumbia, listings, { ...first, columns: 0 }), { status: 400 });
  await db.query("DELETE FROM images WHERE file_name='dos.png'");
  assert.deepEqual((await read())[0].items, [gallery]);
  await assert.rejects(saveCategoryLayout(db, cumbia, listings, first), { status: 409 });
  await saveCategoryLayout(db, cumbia, listings, defaultLayout);
  assert.deepEqual(await read(), [defaultLayout, second, defaultLayout]);
});
