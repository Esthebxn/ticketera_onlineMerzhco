import assert from 'node:assert/strict';
import test from 'node:test';
import { pool } from '../src/db.js';
import { pagesWithLayouts, publishCategoryCard, saveCategoryLayout } from '../src/categoryLayout.js';
import { categoryCards, categoryListings, defaultLayout } from '../../shared/categoryLayout.js';
import {
  publishedEvents, updatePlacement, writeEvent, listPageEvents, findPageEvent,
  adminPageEvents, savePageEvent, setPageEventVisibility, saveHomeCard, createHomeCard, homeCatalog, ticketSettings,
} from '../src/eventCatalog.js';

test('las zonas requieren nombres distintos y precios con hasta dos decimales', () => {
  const zone = { name: 'VIP', price: '15.50' };
  for (const ticketZones of [[zone, { ...zone, name: ' vip ' }], [{ ...zone, name: ' ' }],
    ...['', -1, '14.001', true, null].map((price) => [{ ...zone, price }]),
    Array.from({ length: 21 }, (_, i) => ({ name: String(i), price: 1 }))]) {
    assert.throws(() => ticketSettings({ ticketZones }), { status: 400 });
  }
  assert.equal(ticketSettings({ ticketZones: [zone, { name: 'General', price: '0' }] }).price, 0);
  assert.throws(() => ticketSettings({ seatMap: 'file:///img', price: 10 }), { status: 400 });
});

test('Publicación de eventos en MariaDB', async (t) => {
  const db = await pool.getConnection();
  t.after(async () => {
    db.destroy();
    await pool.end();
  });

  // The connection sees empty temporary copies. Destroying it discards all fixtures.
  for (const table of ['categories', 'events', 'event_extra_categories', 'site_settings', 'images']) {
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

  await t.test('la tarjeta de Eventos se guarda sin alterar el evento, sus vínculos ni su precio', async () => {
    await updatePlacement(db, id, 'isOnHome', true);
    const original = await byId();
    const card = {
      date: '2027-08-16', time: '17:30', category: 'Música', title: 'Concierto de verano',
      description: 'En la playa', price: 39.5, image: '/uploads/rock.jpg',
    };
    await saveHomeCard(db, id, { ...card, isFeatured: true, categoryId: 3, id: 99 });
    assert.deepEqual((await publishedEvents({ id, withHomeCards: true }, db))[0], { ...original, homeCard: card });
    assert.deepEqual((await homeCatalog(db)).events, [original]);
    assert.deepEqual(await byId(), original);
    for (const wrong of [{ price: -1 }, { date: '2027-02-31' }, { time: '25:00' }, { title: ' ' }, { image: 'file:///logo' }]) {
      await assert.rejects(saveHomeCard(db, id, { ...card, ...wrong }), { status: 400 });
    }
    await updatePlacement(db, id, 'isOnHome', false);
    await assert.rejects(saveHomeCard(db, id, card), { status: 404 });
  });

  await t.test('una tarjeta nueva tiene su propia ficha y solo se lista en Eventos del inicio', async () => {
    const input = { title: 'Festival local', category: 'Jazz', price: 35, description: 'Teatro, Lima', date: '2027-01-12' };
    const cardId = await createHomeCard(db, input, null);
    const catalog = await homeCatalog(db);
    assert.deepEqual(catalog.events.map((item) => item.id), [id]);
    assert.equal(catalog.homeCards.at(-1).id, cardId);
    assert.deepEqual((await publishedEvents({ slug: 'todas' }, db)).map((item) => item.id), [id]);
    await assert.rejects(updatePlacement(db, cardId, 'isFeatured', true), { status: 404 });
    await saveHomeCard(db, cardId, { ...input, price: 55, title: 'Título nuevo' });
    const [detail] = await publishedEvents({ id: cardId }, db);
    assert.equal(detail.price, 55);
    assert.equal(detail.title, 'Título nuevo');
    assert.equal(detail.location, input.description);
    assert.equal(detail.category, 'Jazz');
  });

  await t.test('/eventos solo cuenta sus publicaciones y crea una página cada diez tarjetas', async () => {
    assert.deepEqual(await listPageEvents(db, 1), { events: [], page: 1, pageCount: 0, total: 0 });
    const ids = [];
    for (let number = 1; number <= 41; number++) {
      ids.push(await savePageEvent(db, {
        ...draft, title: 'Función ' + number, category: 'Independiente', isOnHome: true, isFeatured: true,
      }, null));
      if ([1, 10, 11, 20, 21, 30, 31, 40, 41].includes(number)) {
        const last = await listPageEvents(db, 999);
        assert.equal(last.pageCount, Math.ceil(number / 10));
        assert.equal(last.page, last.pageCount);
        assert.deepEqual(last.events.map((item) => item.id), ids.slice((last.page - 1) * 10));
      }
    }
    assert.deepEqual((await listPageEvents(db, 2)).events.map((item) => item.id), ids.slice(10, 20));
    assert.deepEqual((await publishedEvents({}, db)).map((item) => item.id), [id]);
    assert.deepEqual(await publishedEvents({ id: ids[0] }, db), []);
    await assert.rejects(findPageEvent(db, id), { status: 404 });
    await assert.rejects(updatePlacement(db, ids[0], 'isOnHome', true), { status: 404 });
    await assert.rejects(writeEvent(db, draft, null, ids[0]), { status: 404 });
    await assert.rejects(savePageEvent(db, draft, null, id), { status: 404 });
    await assert.rejects(setPageEventVisibility(db, id, false), { status: 404 });
    await savePageEvent(db, { ...draft, title: 'Editada' }, null, ids[0]);
    assert.equal((await findPageEvent(db, ids[0])).title, 'Editada');
    await setPageEventVisibility(db, ids[40], false);
    await assert.rejects(findPageEvent(db, ids[40]), { status: 404 });
    assert.equal((await listPageEvents(db, 5)).page, 4);
    assert.equal((await adminPageEvents(db)).at(-1).isPublished, false);
    await setPageEventVisibility(db, ids[40], true);
    assert.equal((await listPageEvents(db, 5)).events[0].id, ids[40]);
  });

  await t.test('publicar desde una categoría crea una tarjeta editable incluso sin imagen', async () => {
    await db.query("INSERT INTO categories (id,slug,name) VALUES (8,'conciertos','Conciertos')");
    const page = { categoryId: 8, slug: 'conciertos' };
    const read = async () => (await pagesWithLayouts(db, [page]))[0].layout;
    const listings = async () => categoryListings(await publishedEvents({ slug: page.slug }, db));
    const input = { ...draft, categoryId: 8, extraCategoryIds: [], image: '', publishCategory: 'conciertos' };
    const first = await writeEvent(db, input, null);
    const second = await writeEvent(db, { ...input, image: '/uploads/nuevo.jpg' }, null);
    await publishCategoryCard(db, page, 'event:' + first);
    const layout = await read();
    const cards = categoryCards(await listings(), layout);
    assert.deepEqual(cards.map((card) => card.id), [first, second]);
    assert.equal(cards[0].poster, undefined);
    assert.equal(cards[1].poster.image, '/uploads/nuevo.jpg');
    assert.equal(cards[1].poster.alt, input.title);
    await saveCategoryLayout(db, page, await listings(), { columns: 3, items: layout.items.toReversed() });
    await writeEvent(db, { ...input, publishCategory: undefined, title: 'Actualizado', image: '/uploads/otro.jpg' }, null, first);
    const updated = categoryCards(await listings(), await read());
    assert.deepEqual(updated.map((card) => card.id), [second, first]);
    assert.equal(updated[1].poster.image, '/uploads/otro.jpg');
    assert.equal(updated[1].title, 'Actualizado');
    assert.deepEqual((await pagesWithLayouts(db, [{ slug: 'todas' }, { categoryId: 1 }])).map((item) => item.layout), [defaultLayout, defaultLayout]);
    await assert.rejects(writeEvent(db, { ...input, publishCategory: 'rock' }, null), { status: 400 });
    await saveCategoryLayout(db, page, await listings(), defaultLayout);
    assert.deepEqual(await read(), defaultLayout);
    await writeEvent(db, { ...input, publishCategory: 'todas' }, null);
    assert.equal((await pagesWithLayouts(db, [{ slug: 'todas' }]))[0].layout.items.length, 1);
    assert.deepEqual(await read(), defaultLayout);
  });
});
