import { pool } from './db.js';
import { publishCategoryCard } from './categoryLayout.js';
import { maxTicketZones } from '../../shared/ticketZones.js';

export function parseTicketZones(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string' || !value) return [];
  try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed : []; }
  catch { return []; }
}

export async function publishedEvents({ slug, featured, id, withHomeCards = false } = {}, db = pool) {
  const clauses = ['e.is_published = TRUE', 'e.is_page_event = FALSE'];
  if (!withHomeCards && id === undefined) clauses.push('e.is_home_only = FALSE');
  const params = [];
  if (featured) clauses.push('e.is_featured = TRUE');
  if (id !== undefined) {
    clauses.push('e.id = ?');
    params.push(id);
  }
  if (slug && slug !== 'todas') {
    clauses.push(`(c.slug = ? OR EXISTS (
      SELECT 1 FROM event_extra_categories x JOIN categories extra ON extra.id=x.category_id
      WHERE x.event_id=e.id AND extra.slug = ?
    ))`);
    params.push(slug, slug);
  }
  const [rows] = await db.execute(`
    SELECT e.id,e.title,e.image_url AS image,e.seat_map_url AS seatMap,e.ticket_zones AS ticketZones,
      DATE_FORMAT(e.event_date,'%Y-%m-%d') AS date,TIME_FORMAT(e.event_time,'%H:%i') AS time,
      c.id AS categoryId,c.name AS category,c.slug AS categorySlug,
      (SELECT JSON_ARRAYAGG(x.category_id) FROM event_extra_categories x WHERE x.event_id=e.id) AS extraCategoryIds,
      e.location,e.price,e.currency,e.is_featured AS isFeatured,e.is_on_home AS isOnHome,
      e.is_in_collections AS isInCollections, e.is_home_only AS homeOnly,
      CASE WHEN e.is_home_only ${withHomeCards ? 'OR e.is_on_home' : ''} THEN e.home_card END AS homeCard
    FROM events e LEFT JOIN categories c ON c.id=e.category_id
    WHERE ${clauses.join(' AND ')} ORDER BY e.event_date,e.event_time,e.id`, params);
  return rows.map(({ extraCategoryIds, homeCard, homeOnly, ...event }) => {
    const card = typeof homeCard === 'string' ? JSON.parse(homeCard) : homeCard;
    return {
      ...event,
      ticketZones: parseTicketZones(event.ticketZones),
      ...(card && { homeCard: card }),
      ...(homeOnly && { homeOnly: true, category: card.category, location: card.description, image: card.image }),
      isOnHome: Boolean(event.isOnHome),
      isInCollections: Boolean(event.isInCollections),
      extraCategoryIds: typeof extraCategoryIds === 'string' ? JSON.parse(extraCategoryIds) : extraCategoryIds ?? [],
    };
  });
}

export async function homeCatalog(db = pool) {
  const rows = await publishedEvents({ withHomeCards: true }, db);
  return {
    events: rows.filter((item) => !item.homeOnly).map(({ homeCard: _homeCard, ...event }) => event),
    homeCards: rows.filter((item) => item.isOnHome).sort((a, b) => a.id - b.id),
  };
}

function invalid(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

function validPrice(value) {
  return ['number', 'string'].includes(typeof value) && /^\d{1,8}(\.\d{1,2})?$/.test(String(value));
}

function normalizeTicketZones(value) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > maxTicketZones) throw invalid('Revisa las zonas de entrada configuradas.');
  const names = new Set();
  return value.map((zone) => {
    const name = typeof zone?.name === 'string' ? zone.name.trim().normalize() : '';
    const key = name.toLocaleLowerCase('es');
    if (!name || name.length > 100 || names.has(key) || !validPrice(zone?.price)) {
      throw invalid('Cada zona necesita un nombre único y un precio válido.');
    }
    names.add(key);
    return { name, price: Number(zone.price) };
  });
}

export function ticketSettings(body) {
  const zones = normalizeTicketZones(body.ticketZones);
  if (!zones.length && !validPrice(body.price)) throw invalid('Escribe un precio con hasta dos decimales.');
  const seatMap = String(body.seatMap ?? '').trim();
  if (seatMap && (seatMap.length > 500 || !(
    /^\/(uploads|maps)\/[\w-]+\.(png|jpe?g|webp|gif)$/i.test(seatMap) ||
    (URL.canParse(seatMap) && ['https:', 'http:'].includes(new URL(seatMap).protocol))
  ))) throw invalid('Elige un mapa del evento desde la biblioteca o indica una URL válida.');
  return {
    seatMap: seatMap || null,
    ticketZones: zones.length ? JSON.stringify(zones) : null,
    price: zones.length ? Math.min(...zones.map((zone) => zone.price)) : Number(body.price),
  };
}

function validateHomeCard(body = {}) {
  const text = (key) => typeof body[key] === 'string' ? body[key].trim() : '';
  const tickets = ticketSettings(body);
  const card = {
    title: text('title'), category: text('category'), description: text('description'),
    date: text('date'), time: text('time'), price: tickets.price, image: text('image'),
  };
  if (!card.title || card.title.length > 220 || card.category.length > 120 || card.description.length > 500) {
    throw invalid('Revisa el título, la sección y la descripción de la tarjeta.');
  }
  const day = new Date(card.date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(card.date) || Number.isNaN(day.getTime()) ||
      day.toISOString().slice(0, 10) !== card.date || (card.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(card.time))) {
    throw invalid('Indica una fecha y hora válidas.');
  }
  if (card.image && (card.image.length > 2048 || !(
    /^\/uploads\/[\w-]+\.(png|jpe?g|webp|gif)$/i.test(card.image) ||
    (URL.canParse(card.image) && ['https:', 'http:'].includes(new URL(card.image).protocol))
  ))) throw invalid('Elige una imagen de la biblioteca o indica una URL válida.');
  return { card, tickets };
}

// Keep the purchase configuration on the event, separate from its display copy.
export async function createHomeCard(db, body, userId) {
  const { card, tickets } = validateHomeCard(body);
  const [result] = await db.execute(`INSERT INTO events
    (title,event_date,event_time,location,price,seat_map_url,ticket_zones,created_by,is_on_home,is_home_only,home_card)
    VALUES (?,?,?,?,?,?,?,?,TRUE,TRUE,?)`, [card.title, card.date, card.time || null, card.description.slice(0, 240),
    card.price, tickets.seatMap, tickets.ticketZones, userId, JSON.stringify(card)]);
  return result.insertId;
}

export async function saveHomeCard(db, id, body) {
  const { card, tickets } = validateHomeCard(body);
  // Linked cards only change ticket settings when those fields were edited explicitly.
  const changeZones = body.ticketZones !== undefined;
  const [result] = await db.execute(`UPDATE events SET home_card=?,
    title=CASE WHEN is_home_only THEN ? ELSE title END,
    event_date=CASE WHEN is_home_only THEN ? ELSE event_date END,
    event_time=CASE WHEN is_home_only THEN ? ELSE event_time END,
    location=CASE WHEN is_home_only THEN ? ELSE location END,
    seat_map_url=CASE WHEN ? THEN ? ELSE seat_map_url END,
    price=CASE WHEN ? OR (is_home_only AND ticket_zones IS NULL) THEN ? ELSE price END,
    ticket_zones=CASE WHEN ? THEN ? ELSE ticket_zones END
    WHERE id=? AND is_on_home=TRUE AND is_page_event=FALSE AND is_published=TRUE`,
    [JSON.stringify(card), card.title, card.date, card.time || null, card.description.slice(0, 240),
      body.seatMap !== undefined, tickets.seatMap, changeZones, card.price, changeZones, tickets.ticketZones, id]);
  if (!result.affectedRows) throw invalid('La tarjeta ya no está disponible en el inicio.', 404);
  return card;
}

// A placement switch must never overwrite edits to the event or its categories.
export async function updatePlacement(db, id, field, value) {
  const column = new Map([
    ['isOnHome', 'is_on_home'], ['isFeatured', 'is_featured'], ['isInCollections', 'is_in_collections'],
  ]).get(field);
  if (!column || typeof value !== 'boolean') throw invalid('Indica si el evento debe mostrarse en esta sección.');
  const [result] = await db.execute(`UPDATE events SET ${column}=? WHERE id=? AND is_published=TRUE AND is_page_event=FALSE AND is_home_only=FALSE`, [value, id]);
  if (!result.affectedRows) throw invalid('Evento no encontrado.', 404);
}

function validateEvent({ title, date, location }) {
  if (!String(title || '').trim() || !date || !String(location || '').trim()) {
    throw invalid('Completa el nombre, fecha, lugar y precio válido.');
  }
}

// Use the caller's transaction so an event and its categories always change together.
export async function writeEvent(db, body, userId, id) {
  const { title, image, date, time, categoryId, category, location,
    currency = 'PEN', isFeatured = false, isPublished = true, extraCategoryIds } = body;
  validateEvent(body);
  const { seatMap, ticketZones, price } = ticketSettings(body);
  if (extraCategoryIds !== undefined && !Array.isArray(extraCategoryIds)) {
    throw invalid('Revisa las categorías adicionales.');
  }
  const [categories] = await db.execute('SELECT id,name,slug FROM categories');
  const primary = categories.find((item) => categoryId ? item.id === Number(categoryId) : item.name === category);
  if (!primary && (categoryId || category || !id)) throw invalid('Selecciona una categoría principal válida.');
  const extras = [...new Set((extraCategoryIds ?? []).map(Number))].filter((value) => value !== primary?.id);
  if (extras.some((value) => !categories.some((item) => item.id === value))) {
    throw invalid('Una de las categorías seleccionadas ya no existe.');
  }
  const target = body.publishCategory;
  if (target && (id !== undefined || !isPublished || (target !== 'todas' && target !== primary?.slug))) {
    throw invalid('Revisa la categoría en la que se publicará el evento.');
  }
  const fields = [String(title).trim(), image || null, seatMap, ticketZones,
    date, time || null, primary?.id ?? null, String(location).trim(), price, currency,
    Boolean(isFeatured), Boolean(isPublished)];
  let eventId = id;
  if (id !== undefined) {
    const [result] = await db.execute(`UPDATE events SET title=?,image_url=?,seat_map_url=?,ticket_zones=?,event_date=?,
      event_time=?,category_id=?,location=?,price=?,currency=?,is_featured=?,is_published=? WHERE id=? AND is_page_event=FALSE AND is_home_only=FALSE`, [...fields, id]);
    if (!result.affectedRows) throw invalid('Evento no encontrado.', 404);
    if (extraCategoryIds !== undefined) {
      await db.execute('DELETE FROM event_extra_categories WHERE event_id=?', [id]);
    } else if (primary) {
      await db.execute('DELETE FROM event_extra_categories WHERE event_id=? AND category_id=?', [id, primary.id]);
    }
  } else {
    const [result] = await db.execute(`INSERT INTO events (title,image_url,seat_map_url,ticket_zones,event_date,event_time,
      category_id,location,price,currency,is_featured,is_published,is_on_home,is_in_collections,created_by)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [...fields, body.isOnHome === true, body.isInCollections === true, userId]);
    eventId = result.insertId;
  }
  if (extras.length) {
    await db.execute('INSERT INTO event_extra_categories (event_id,category_id) VALUES ' +
      extras.map(() => '(?,?)').join(','), extras.flatMap((extra) => [eventId, extra]));
  }
  if (target) {
    const page = target === 'todas' ? { slug: target } : { categoryId: primary.id };
    await publishCategoryCard(db, page, 'event:' + eventId);
  }
  return eventId;
}

// /eventos has its own publications. Only ticket IDs and checkout use the same
// storage as the other events. Placement switches and category links never apply.
const pageSize = 10;
const pageFields = `SELECT id,title,image_url AS image,seat_map_url AS seatMap,ticket_zones AS ticketZones,
  DATE_FORMAT(event_date,'%Y-%m-%d') AS date,TIME_FORMAT(event_time,'%H:%i') AS time,
  page_category AS category,location,price,currency,is_published AS isPublished
  FROM events WHERE is_page_event=TRUE`;

export async function listPageEvents(db, requestedPage) {
  const [[{ total }]] = await db.query('SELECT COUNT(*) AS total FROM events WHERE is_page_event=TRUE AND is_published=TRUE');
  const pageCount = Math.ceil(total / pageSize);
  const number = Number(requestedPage);
  const page = Number.isSafeInteger(number) && number > 0 ? Math.min(number, pageCount || 1) : 1;
  const [events] = await db.query(`${pageFields} AND is_published=TRUE ORDER BY id LIMIT ? OFFSET ?`,
    [pageSize, (page - 1) * pageSize]);
  return { events: events.map((event) => ({ ...event, ticketZones: parseTicketZones(event.ticketZones) })), page, pageCount, total };
}

export async function findPageEvent(db, id) {
  const [[event]] = await db.execute(`${pageFields} AND is_published=TRUE AND id=?`, [id]);
  if (!event) throw invalid('Evento no encontrado.', 404);
  return { ...event, ticketZones: parseTicketZones(event.ticketZones), isPageEvent: true };
}

export async function adminPageEvents(db) {
  const [events] = await db.query(`${pageFields} ORDER BY id`);
  return events.map((event) => ({ ...event, ticketZones: parseTicketZones(event.ticketZones), isPublished: Boolean(event.isPublished) }));
}

export async function savePageEvent(db, body, userId, id) {
  validateEvent(body);
  const { title, image, date, time, location } = body;
  const { seatMap, ticketZones, price } = ticketSettings(body);
  const category = String(body.category ?? '').trim();
  if (category.length > 120) throw invalid('La categoría admite hasta 120 caracteres.');
  const fields = [String(title).trim(), image || null, seatMap, ticketZones,
    date, time || null, category || null, String(location).trim(), price];
  if (id !== undefined) {
    const [result] = await db.execute(`UPDATE events SET title=?,image_url=?,seat_map_url=?,ticket_zones=?,event_date=?,
      event_time=?,page_category=?,location=?,price=? WHERE id=? AND is_page_event=TRUE`, [...fields, id]);
    if (!result.affectedRows) throw invalid('Evento no encontrado.', 404);
    return id;
  }
  const [result] = await db.execute(`INSERT INTO events (title,image_url,seat_map_url,ticket_zones,event_date,event_time,
    page_category,location,price,created_by,is_page_event,is_published) VALUES (?,?,?,?,?,?,?,?,?,?,TRUE,TRUE)`,
    [...fields, userId]);
  return result.insertId;
}

export async function setPageEventVisibility(db, id, value) {
  if (typeof value !== 'boolean') throw invalid('Indica la visibilidad del evento.');
  const [result] = await db.execute('UPDATE events SET is_published=? WHERE id=? AND is_page_event=TRUE', [value, id]);
  if (!result.affectedRows) throw invalid('Evento no encontrado.', 404);
}
