import assert from 'node:assert/strict';
import test from 'node:test';
import { pool } from '../src/db.js';
import { publishedEvents, updatePlacement, writeEvent } from '../src/eventCatalog.js';

test('Publicación de eventos en MariaDB', async (t) => {
  const db = await pool.getConnection();
  t.after(async () => {
    db.destroy();
    await pool.end();
  });

  // The connection sees empty temporary copies. Destroying it discards all fixtures.
  for (const table of ['categories', 'events', 'event_extra_categories']) {
    await db.query(`CREATE TEMPORARY TABLE stub_${table} LIKE ${table}`);
    await db.query(`CREATE TEMPORARY TABLE ${table} LIKE stub_${table}`);
  }
  await db.query(`INSERT INTO categories (id,slug,name) VALUES
    (1,'cumbia','Cumbia'), (2,'rock','Rock'), (3,'futbol','Fútbol')`);
  const draft = {
    title: 'Festival', location: 'Lima', categoryId: 1, extraCategoryIds: [1, 2, 2, 3],
    price: 28.5, date: '2027-01-03', time: '20:00', image: '/uploads/afiche.jpg',
  };
  const id = await writeEvent(db, draft, null);
  const byId = async () => (await publishedEvents({ id }, db))[0];

  await t.test('solo se incluyen las categorías elegidas, sin agrupaciones automáticas', async () => {
    for (const slug of ['todas', 'cumbia', 'rock', 'futbol']) {
      assert.deepEqual((await publishedEvents({ slug }, db)).map((item) => item.id), [id]);
    }
    assert.deepEqual(await publishedEvents({ slug: 'conciertos' }, db), []);
    assert.deepEqual(await publishedEvents({ slug: 'deportes' }, db), []);
    assert.deepEqual(await publishedEvents({ slug: 'teatro' }, db), []);
    assert.deepEqual((await byId()).extraCategoryIds.toSorted(), [2, 3]);
  });

  await t.test('los interruptores solo cambian la ubicación elegida', async () => {
    const original = await byId();
    assert.equal(original.isOnHome, false);
    assert.equal(original.isInCollections, false);
    assert.equal(Boolean(original.isFeatured), false);
    await updatePlacement(db, id, 'isOnHome', true);
    await updatePlacement(db, id, 'isFeatured', true);
    assert.deepEqual(await byId(), { ...original, isOnHome: true, isFeatured: 1 });
    await updatePlacement(db, id, 'isOnHome', false);
    assert.deepEqual(await byId(), { ...original, isFeatured: 1 });
    await updatePlacement(db, id, 'isFeatured', false);
    assert.deepEqual(await byId(), original);
    await updatePlacement(db, id, 'isInCollections', true);
    assert.deepEqual(await byId(), { ...original, isInCollections: true });
  });

  await t.test('un cambio de categorías conserva la selección de inicio', async () => {
    await updatePlacement(db, id, 'isOnHome', true);
    await writeEvent(db, { ...draft, categoryId: 2, extraCategoryIds: [] }, null, id);
    assert.equal((await byId()).isOnHome, true);
    assert.equal((await byId()).isInCollections, true);
    assert.deepEqual(await publishedEvents({ slug: 'deportes' }, db), []);
    assert.deepEqual(await publishedEvents({ slug: 'conciertos' }, db), []);
    assert.equal((await publishedEvents({ slug: 'rock' }, db)).length, 1);
  });

  await t.test('rechaza opciones inválidas y eventos sin publicar', async () => {
    await assert.rejects(updatePlacement(db, id, 'isPublished', false), { status: 400 });
    await assert.rejects(updatePlacement(db, id, 'isFeatured', 'false'), { status: 400 });
    const hidden = await writeEvent(db, { ...draft, isPublished: false }, null);
    await assert.rejects(updatePlacement(db, hidden, 'isFeatured', true), { status: 404 });
    assert.equal((await publishedEvents({}, db)).length, 1);
  });
});
