import { pool } from './db.js';

export async function publishedEvents({ slug, featured, id } = {}, db = pool) {
  const clauses = ['e.is_published = TRUE'];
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
    SELECT e.id,e.title,e.image_url AS image,e.seat_map_url AS seatMap,
      DATE_FORMAT(e.event_date,'%Y-%m-%d') AS date,TIME_FORMAT(e.event_time,'%H:%i') AS time,
      c.id AS categoryId,c.name AS category,c.slug AS categorySlug,
      (SELECT JSON_ARRAYAGG(x.category_id) FROM event_extra_categories x WHERE x.event_id=e.id) AS extraCategoryIds,
      e.location,e.price,e.currency,e.is_featured AS isFeatured,e.is_on_home AS isOnHome,
      e.is_in_collections AS isInCollections
    FROM events e LEFT JOIN categories c ON c.id=e.category_id
    WHERE ${clauses.join(' AND ')} ORDER BY e.event_date,e.event_time,e.id`, params);
  return rows.map(({ extraCategoryIds, ...event }) => ({
    ...event,
    isOnHome: Boolean(event.isOnHome),
    isInCollections: Boolean(event.isInCollections),
    extraCategoryIds: typeof extraCategoryIds === 'string' ? JSON.parse(extraCategoryIds) : extraCategoryIds ?? [],
  }));
}

function invalid(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

// A placement switch must never overwrite edits to the event or its categories.
export async function updatePlacement(db, id, field, value) {
  const column = new Map([
    ['isOnHome', 'is_on_home'], ['isFeatured', 'is_featured'], ['isInCollections', 'is_in_collections'],
  ]).get(field);
  if (!column || typeof value !== 'boolean') throw invalid('Indica si el evento debe mostrarse en esta sección.');
  const [result] = await db.execute(`UPDATE events SET ${column}=? WHERE id=? AND is_published=TRUE`, [value, id]);
  if (!result.affectedRows) throw invalid('Evento no encontrado.', 404);
}

// Use the caller's transaction so an event and its categories always change together.
export async function writeEvent(db, body, userId, id) {
  const { title, image, seatMap, date, time, categoryId, category, location, price,
    currency = 'PEN', isFeatured = false, isPublished = true, extraCategoryIds } = body;
  if (!String(title || '').trim() || !date || !String(location || '').trim() || !Number.isFinite(Number(price)) || Number(price) < 0) {
    throw invalid('Completa el nombre, fecha, lugar y precio válido.');
  }
  if (extraCategoryIds !== undefined && !Array.isArray(extraCategoryIds)) {
    throw invalid('Revisa las categorías adicionales.');
  }
  const [categories] = await db.execute('SELECT id,name FROM categories');
  const primary = categories.find((item) => categoryId ? item.id === Number(categoryId) : item.name === category);
  if (!primary && (categoryId || category || !id)) throw invalid('Selecciona una categoría principal válida.');
  const extras = [...new Set((extraCategoryIds ?? []).map(Number))].filter((value) => value !== primary?.id);
  if (extras.some((value) => !categories.some((item) => item.id === value))) {
    throw invalid('Una de las categorías seleccionadas ya no existe.');
  }
  const fields = [String(title).trim(), image || null, seatMap || null, date, time || null, primary?.id ?? null,
    String(location).trim(), Number(price), currency, Boolean(isFeatured), Boolean(isPublished)];
  let eventId = id;
  if (id !== undefined) {
    const [result] = await db.execute(`UPDATE events SET title=?,image_url=?,seat_map_url=?,event_date=?,
      event_time=?,category_id=?,location=?,price=?,currency=?,is_featured=?,is_published=? WHERE id=?`, [...fields, id]);
    if (!result.affectedRows) throw invalid('Evento no encontrado.', 404);
    if (extraCategoryIds !== undefined) {
      await db.execute('DELETE FROM event_extra_categories WHERE event_id=?', [id]);
    } else if (primary) {
      await db.execute('DELETE FROM event_extra_categories WHERE event_id=? AND category_id=?', [id, primary.id]);
    }
  } else {
    const [result] = await db.execute(`INSERT INTO events (title,image_url,seat_map_url,event_date,event_time,
      category_id,location,price,currency,is_featured,is_published,is_on_home,is_in_collections,created_by)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [...fields, body.isOnHome === true, body.isInCollections === true, userId]);
    eventId = result.insertId;
  }
  if (extras.length) {
    await db.query('INSERT INTO event_extra_categories (event_id,category_id) VALUES ?', [extras.map((extra) => [eventId, extra])]);
  }
  return eventId;
}
