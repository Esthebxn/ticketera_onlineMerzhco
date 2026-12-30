import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { constants, copyFile, mkdir, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { pool, checkDatabase, usePostgres } from './db.js';
import { requireAuth, requireAdmin, requireRegistered } from './auth.js';
import { installSocialAuth } from './socialAuth.js';
import { ensureSocialAccounts } from './socialAccounts.js';
import {
  publishedEvents, updatePlacement, writeEvent, listPageEvents, findPageEvent,
  adminPageEvents, savePageEvent, setPageEventVisibility, saveHomeCard, createHomeCard, homeCatalog,
  ticketSettings, parseTicketZones,
} from './eventCatalog.js';
import { readBanners, saveBanner } from './banners.js';
import { pagesWithLayouts, publishCategoryCard, saveCategoryLayout } from './categoryLayout.js';
import { categoryCards, categoryListings } from '../../shared/categoryLayout.js';
import { eventImages } from '../../shared/eventImages.js';
import { defaultAdminImageMB, imageExtensions, imageFormatError, imageSizeError } from '../../shared/imageUpload.js';
import { searchMetadata } from './searchCatalog.js';
import { parseContactRequest } from './contactRequests.js';
import { culqiAmount, culqiPublicKey, culqiReady, culqiRequest, parseBuyer } from './culqi.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const uploadDir = path.resolve(here, '..', process.env.UPLOAD_DIR || 'uploads');
export const app = express();
const port = Number(process.env.PORT || 4000);
const jwtSecret = process.env.JWT_SECRET || '';
const configuredCommissionPercent = Number(process.env.EVENT_PUBLICATION_COMMISSION_PERCENT ?? 5);
const commissionPercent = Number.isFinite(configuredCommissionPercent) ? Math.min(100, Math.max(0, configuredCommissionPercent)) : 5;

if (jwtSecret.length < 32) throw new Error('JWT_SECRET debe tener al menos 32 caracteres.');
if (!usePostgres) {
  await mkdir(uploadDir, { recursive: true });
  for (const url of Object.values(eventImages)) {
    const filename = path.basename(url);
    try {
      await copyFile(path.resolve(here, '../../src/assets', filename), path.join(uploadDir, filename), constants.COPYFILE_EXCL);
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }
}

app.disable('x-powered-by');
if (process.env.VERCEL) app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
const allowedOrigins = (process.env.PUBLIC_ORIGIN || 'http://localhost:5173,http://localhost:5174,http://localhost:5175').split(',').map((origin) => origin.trim());
app.use(cors({ origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin)), methods: ['GET','POST','PUT','PATCH','DELETE'], allowedHeaders: ['Content-Type','Authorization'] }));
app.use(express.json({ limit: '1mb' }));
if (usePostgres) {
  app.get('/uploads/:name', async (req, res) => {
    const [[image]] = await pool.execute('SELECT mime_type,content FROM images WHERE file_name=?', [req.params.name]);
    if (!image) return res.status(404).end();
    res.type(image.mime_type).set('Cache-Control', 'public, max-age=86400, s-maxage=604800');
    res.write(image.content);
    res.end();
  });
} else app.use('/uploads', express.static(uploadDir, { fallthrough: false, maxAge: '7d' }));
app.use('/maps', express.static(path.resolve(here, '../../public/maps'), { fallthrough: false }));

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 12, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Demasiados intentos. Espera unos minutos y vuelve a intentar.' } });
const issueToken = (user) => jwt.sign({ sub: String(user.id), email: user.email, role: user.role }, jwtSecret, { expiresIn: process.env.JWT_EXPIRES_IN || '12h' });
const publicUser = (user) => ({ id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.created_at });
const slugify = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

app.get('/api/health', async (_req, res) => {
  await checkDatabase();
  res.json(usePostgres ? { ok: true } : { ok: true, database: process.env.DB_NAME || 'Merz_anuncios' });
});

installSocialAuth(app, { pool, issueToken, publicUser, limiter: authLimiter });

app.post('/api/auth/register', authLimiter, async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (name.length < 2 || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 72) {
    return res.status(400).json({ error: 'Ingresa un nombre, correo y contraseña válida (8 a 72 caracteres).' });
  }
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const [result] = await pool.execute('INSERT INTO users (name,email,password_hash) VALUES (?,?,?)', [name, email, passwordHash]);
    const user = { id: result.insertId, name, email, role: 'user' };
    res.status(201).json({ token: issueToken(user), user });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Ya existe una cuenta con ese correo.' });
    throw error;
  }
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const [rows] = await pool.execute('SELECT id,name,email,password_hash,role,created_at FROM users WHERE email = ? LIMIT 1', [email]);
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
  res.json({ token: issueToken(user), user: publicUser(user) });
});

app.get('/api/auth/me', requireAuth, async (req, res) => {
  const [rows] = await pool.execute('SELECT id,name,email,role,created_at FROM users WHERE id = ? LIMIT 1', [req.user.sub]);
  if (!rows[0]) return res.status(401).json({ error: 'La cuenta ya no existe.' });
  res.set('Cache-Control', 'no-store').json({ user: publicUser(rows[0]) });
});

app.patch('/api/auth/me', requireRegistered, async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim().replace(/\s+/g, ' ') : '';
  if (name.length < 2 || name.length > 120) return res.status(400).json({ error: 'Escribe un nombre de 2 a 120 caracteres.' });
  await pool.execute('UPDATE users SET name=? WHERE id=?', [name, req.user.sub]);
  res.set('Cache-Control', 'no-store').json({ name });
});

app.get('/api/auth/me/orders', requireRegistered, async (req, res) => {
  const [rows] = await pool.execute(`SELECT o.id,o.status,o.total,o.currency,o.created_at AS createdAt,
    i.id AS lineId,i.item_type AS itemType,i.title_snapshot AS title,i.ticket_zone AS ticketZone,i.quantity
    FROM orders o JOIN order_items i ON i.order_id=o.id
    WHERE o.user_id=? ORDER BY o.created_at DESC,o.id DESC,i.id`, [req.user.sub]);
  const orders = new Map();
  for (const { id, status, total, currency, createdAt, ...line } of rows) {
    if (!orders.has(id)) orders.set(id, { id, status, total, currency, createdAt, items: [] });
    orders.get(id).items.push(line);
  }
  res.set('Cache-Control', 'no-store').json({ orders: [...orders.values()] });
});

app.get('/api/users', requireAuth, requireAdmin, async (_req, res) => {
  const [rows] = await pool.execute('SELECT id,name,email,role,created_at FROM users ORDER BY created_at DESC');
  res.json({ users: rows.map(publicUser) });
});
app.patch('/api/users/:id/role', requireAuth, requireAdmin, async (req, res) => {
  const role = req.body.role;
  if (!['admin','user'].includes(role)) return res.status(400).json({ error: 'Perfil de usuario inválido.' });
  if (String(req.params.id) === String(req.user.sub)) return res.status(400).json({ error: 'No puedes cambiar tu propio perfil desde esta sesión.' });
  const [result] = await pool.execute('UPDATE users SET role=? WHERE id=?', [role, req.params.id]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Usuario no encontrado.' });
  res.status(204).end();
});

const validCategorySlug = (slug) => slug && slug.length <= 100 && !['todas', 'todos', 'todas-las-categorias'].includes(slug);

app.get('/api/categories', async (_req, res) => {
  const [rows] = await pool.execute('SELECT id,slug,name,is_in_nav AS isInNav FROM categories ORDER BY name');
  res.json({ categories: rows.map((item) => ({ ...item, isInNav: Boolean(item.isInNav) })) });
});
app.post('/api/categories', requireAuth, requireAdmin, async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (name.length < 2 || name.length > 120) return res.status(400).json({ error: 'El nombre de categoría debe tener entre 2 y 120 caracteres.' });
  const slug = slugify(name);
  if (!validCategorySlug(slug)) {
    return res.status(400).json({ error: 'Elige un nombre de categoría más específico.' });
  }
  try {
    const [result] = await pool.execute('INSERT INTO categories (slug,name) VALUES (?,?)', [slug, name]);
    res.status(201).json({ id: result.insertId, slug, name });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'La categoría ya existe.' });
    throw error;
  }
});
app.patch('/api/categories/:id', requireAuth, requireAdmin, async (req, res) => {
  const { name, isInNav } = req.body ?? {};
  const rename = typeof name === 'string' && isInNav === undefined;
  if (rename && (name.trim().length < 2 || name.trim().length > 120)) {
    return res.status(400).json({ error: 'El nombre de categoría debe tener entre 2 y 120 caracteres.' });
  }
  if (!rename && (name !== undefined || typeof isInNav !== 'boolean')) {
    return res.status(400).json({ error: 'Indica el nombre o la visibilidad de la categoría.' });
  }
  try {
    // Keep existing links and category artwork when changing the menu label.
    const [result] = rename
      ? await pool.execute('UPDATE categories SET name=? WHERE id=?', [name.trim(), req.params.id])
      : await pool.execute('UPDATE categories SET is_in_nav=? WHERE id=?', [isInNav, req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Categoría no encontrada.' });
    res.status(204).end();
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'La categoría ya existe.' });
    throw error;
  }
});
app.delete('/api/categories/:id', requireAuth, requireAdmin, async (req, res) => {
  await pool.execute('DELETE FROM categories WHERE id = ?', [req.params.id]);
  res.status(204).end();
});

const allCategoriesPage = { slug: 'todas', name: 'Todas las categorías' };

app.get('/api/category-pages', requireAuth, requireAdmin, async (_req, res) => {
  const [pages] = await pool.execute('SELECT c.id AS categoryId,c.slug,c.name,cp.hero_title AS heroTitle,cp.hero_description AS heroDescription,cp.banner_image AS bannerImage FROM categories c LEFT JOIN category_pages cp ON cp.category_id=c.id ORDER BY c.name');
  res.set('Cache-Control', 'no-store').json({ pages: await pagesWithLayouts(pool, [allCategoriesPage, ...pages]) });
});
async function categoryPage(slug) {
  if (slug === 'todas') return allCategoriesPage;
  const [pages] = await pool.execute(`SELECT c.id AS categoryId,c.slug,c.name,cp.hero_title AS heroTitle,
    cp.hero_description AS heroDescription,cp.banner_image AS bannerImage
    FROM categories c LEFT JOIN category_pages cp ON cp.category_id=c.id WHERE c.slug=? LIMIT 1`, [slug]);
  if (!pages[0]) throw Object.assign(new Error('Página de categoría no encontrada.'), { status: 404 });
  return pages[0];
}
async function linkedListings(slug, items) {
  if (!Array.isArray(items) || !items.some((item) => item?.link)) return new Map();
  const [events, matches] = await Promise.all([
    publishedEvents({ slug }),
    slug === 'todas' || slug === 'futbol' ? publishedMatches() : [],
  ]);
  return categoryListings(events, matches);
}
app.get('/api/category-pages/:slug', async (req, res) => {
  const [page] = await pagesWithLayouts(pool, [await categoryPage(req.params.slug)]);
  const listings = await linkedListings(page.slug, page.layout.items);
  const cards = categoryCards(listings, page.layout);
  res.set('Cache-Control', 'no-store').json({ page: { ...page, layout: { columns: page.layout.columns } }, cards });
});
app.put('/api/category-pages/:slug/layout', requireAuth, requireAdmin, async (req, res) => {
  const page = await categoryPage(req.params.slug);
  const listings = await linkedListings(page.slug, req.body?.items);
  const layout = await saveCategoryLayout(pool, page, listings, req.body);
  res.json({ layout });
});
app.put('/api/category-pages/:categoryId', requireAuth, requireAdmin, async (req, res) => {
  const categoryId = Number(req.params.categoryId);
  const heroTitle = String(req.body.heroTitle || '').trim();
  const heroDescription = String(req.body.heroDescription || '').trim();
  const bannerImage = String(req.body.bannerImage || '').trim();
  if (!Number.isInteger(categoryId) || categoryId < 1 || heroTitle.length > 180 || heroDescription.length > 500 || bannerImage.length > 500) return res.status(400).json({ error: 'Revisa el título, descripción e imagen de portada.' });
  const [categories] = await pool.execute('SELECT id,slug,name FROM categories WHERE id=? LIMIT 1', [categoryId]);
  if (!categories[0]) return res.status(404).json({ error: 'La categoría no existe.' });
  await pool.execute('INSERT INTO category_pages (category_id,hero_title,hero_description,banner_image) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE hero_title=VALUES(hero_title),hero_description=VALUES(hero_description),banner_image=VALUES(banner_image)', [categoryId, heroTitle || null, heroDescription || null, bannerImage || null]);
  res.json({ page: { ...categories[0], categoryId, heroTitle: heroTitle || null, heroDescription: heroDescription || null, bannerImage: bannerImage || null } });
});

app.get('/api/banners', async (_req, res) => {
  res.json({ banners: await readBanners(pool) });
});
app.put('/api/banners/:placement', requireAuth, requireAdmin, async (req, res) => {
  res.json({ banner: await saveBanner(pool, req.params.placement, req.body) });
});

const footerLinks = ['instagramUrl', 'youtubeUrl', 'facebookUrl', 'tiktokUrl', 'complaintsUrl'];

app.get('/api/settings', async (_req, res) => {
  const [rows] = await pool.execute('SELECT setting_value AS value FROM site_settings WHERE setting_key=?', ['public-content']);
  const value = rows[0]?.value;
  const saved = typeof value === 'string' ? JSON.parse(value) : value;
  const defaults = {
    heroTitle: 'Encuentra un evento en tu ciudad',
    heroSubtitle: 'Descubre los mejores eventos, conciertos y espectáculos cerca de ti',
    footerDescription: "Habla, vao'?",
    footerCopyright: `© ${new Date().getFullYear()}\nTodos los derechos reservados`,
  };
  const content = { ...defaults, ...saved };
  // Replace the former template copy without changing custom text or writing to the database.
  if (content.footerDescription === 'La plataforma de eventos más completa. Descubre, crea y comparte experiencias inolvidables.' ||
      content.footerDescription === 'Descubre, crea y comparte experiencias inolvidables.') {
    content.footerDescription = defaults.footerDescription;
  }
  if (content.footerCopyright === '© 2026 Merz Publicidad. Todos los derechos reservados.') {
    content.footerCopyright = defaults.footerCopyright;
  }
  res.json({ content });
});
app.put('/api/settings', requireAuth, requireAdmin, async (req, res) => {
  const allowed = ['heroTitle','heroSubtitle','footerDescription','footerCopyright'];
  const content = Object.fromEntries(allowed.map((key) => [key, String(req.body[key] || '').trim().slice(0, 500)]));
  for (const key of footerLinks) {
    const value = String(req.body[key] || '').trim();
    if (!value) continue;
    if (value.length > 2048 || !URL.canParse(value) || new URL(value).protocol !== 'https:') {
      return res.status(400).json({ error: 'Usa enlaces HTTPS válidos en el pie de página.' });
    }
    content[key] = value;
  }
  await pool.execute('INSERT INTO site_settings (setting_key,setting_value) VALUES (?,?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)', ['public-content', JSON.stringify(content)]);
  res.json({ content });
});

app.get('/api/search-catalog', async (_req, res) => {
  const [{ events, homeCards }, matches] = await Promise.all([homeCatalog(), publishedMatches()]);
  const search = await searchMetadata(pool, events, matches);
  res.set('Cache-Control', 'no-store').json({ events, homeCards, matches, search });
});

app.get('/api/page-events', async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await listPageEvents(pool, req.query.pagina));
});
app.get('/api/page-events/:id', async (req, res) => {
  res.json({ event: await findPageEvent(pool, req.params.id) });
});
app.get('/api/admin/page-events', requireAuth, requireAdmin, async (_req, res) => {
  res.set('Cache-Control', 'no-store').json({ events: await adminPageEvents(pool) });
});
app.post('/api/admin/page-events', requireAuth, requireAdmin, async (req, res) => {
  const id = await savePageEvent(pool, req.body, req.user.sub);
  res.status(201).json({ id });
});
app.put('/api/admin/page-events/:id', requireAuth, requireAdmin, async (req, res) => {
  await savePageEvent(pool, req.body, req.user.sub, req.params.id);
  res.status(204).end();
});
app.patch('/api/admin/page-events/:id/visibility', requireAuth, requireAdmin, async (req, res) => {
  await setPageEventVisibility(pool, req.params.id, req.body?.isPublished);
  res.status(204).end();
});

app.get('/api/events', async (req, res) => {
  if (req.query.homeCards === 'true') return res.set('Cache-Control', 'no-store').json(await homeCatalog());
  const events = await publishedEvents({ featured: req.query.featured === 'true', slug: String(req.query.category || '') });
  res.json({ events });
});
app.get('/api/events/:id', async (req, res) => {
  const [event] = await publishedEvents({ id: req.params.id });
  if (!event) return res.status(404).json({ error: 'No encontramos este evento.' });
  res.json({ event });
});
async function inTransaction(write) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await write(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
async function saveEvent(req, res) {
  try {
    const id = await inTransaction((db) => writeEvent(db, req.body, req.user.sub, req.params.id));
    if (req.params.id) return res.status(204).end();
    res.status(201).json({ id });
  } catch (error) {
    if (error.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ error: 'Revisa las categorías del evento.' });
    throw error;
  }
}
app.post('/api/events', requireAuth, requireAdmin, saveEvent);
app.put('/api/events/:id', requireAuth, requireAdmin, saveEvent);
app.post('/api/events/home-card', requireAuth, requireAdmin, async (req, res) => {
  const id = await createHomeCard(pool, req.body, req.user.sub);
  res.status(201).json({ id });
});
app.put('/api/events/:id/home-card', requireAuth, requireAdmin, async (req, res) => {
  const homeCard = await saveHomeCard(pool, req.params.id, req.body);
  res.json({ homeCard });
});
for (const [path, field] of [['home', 'isOnHome'], ['featured', 'isFeatured'], ['collections', 'isInCollections']]) {
  app.patch(`/api/events/:id/${path}`, requireAuth, requireAdmin, async (req, res) => {
    await updatePlacement(pool, req.params.id, field, req.body?.[field]);
    res.status(204).end();
  });
}
app.delete('/api/events/:id', requireAuth, requireAdmin, async (req, res) => {
  await pool.execute('DELETE FROM events WHERE id=? AND is_page_event=FALSE AND is_home_only=FALSE', [req.params.id]);
  res.status(204).end();
});

const inquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 10,
  message: { error: 'Has enviado varias solicitudes. Espera unos minutos antes de volver a intentarlo.' },
});

app.post('/api/contact-requests', inquiryLimiter, async (req, res) => {
  const { value, error } = parseContactRequest(req.body);
  if (error) return res.status(400).json({ error });
  const [result] = await pool.execute(
    `INSERT INTO contact_requests (request_type,document_number,subject,first_name,last_name,email,phone,message)
      VALUES (?,?,?,?,?,?,?,?)`,
    [value.requestType, value.document, value.subject, value.firstName, value.lastName,
      value.email, value.phone, value.message],
  );
  res.status(201).json({ id: result.insertId });
});

app.get('/api/contact-requests', requireAuth, requireAdmin, async (_req, res) => {
  const [rows] = await pool.execute(`SELECT id,request_type AS requestType,document_number AS document,
    subject,first_name AS firstName,last_name AS lastName,email,phone,message,created_at AS createdAt
    FROM contact_requests ORDER BY id DESC`);
  res.json({ requests: rows });
});

app.post('/api/event-inquiries', inquiryLimiter, async (req, res) => {
  const body = req.body ?? {};
  const text = (field) => typeof body[field] === 'string' ? body[field].trim() : '';
  const name = text('name');
  const email = text('email').toLowerCase();
  const phone = text('phone');
  const category = text('category');
  const date = text('date');
  const location = text('location');
  const services = body.services ?? [];
  const parsedDate = new Date(`${date}T00:00:00Z`);
  if (name.length < 2 || name.length > 120 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      || !/^\+?[\d ()-]{7,30}$/.test(phone) || phone.length > 30 || !/^\d{7,15}$/.test(phone.replace(/\D/g, ''))) {
    return res.status(400).json({ error: 'Revisa tus nombres, teléfono y correo electrónico.' });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date
      || !location || location.length > 240 || category.length > 120) {
    return res.status(400).json({ error: 'Revisa la fecha y la ubicación del evento.' });
  }
  if (!Array.isArray(services) || services.length > 5 || services.some((service) => typeof service !== 'string' || service.length > 90)) {
    return res.status(400).json({ error: 'Revisa los servicios seleccionados.' });
  }
  if (body.accepted !== true) return res.status(400).json({ error: 'Acepta los términos y la política de privacidad para continuar.' });
  const [result] = await pool.execute(
    'INSERT INTO event_inquiries (contact_name, contact_phone, contact_email, category, event_date, location, services) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [name, phone, email, category || null, date, location, [...new Set(services)].join(', ')],
  );
  res.status(201).json({ id: result.insertId });
});

app.get('/api/event-submissions/config', (_req, res) => {
  res.json({ commissionPercent });
});
app.post('/api/event-submissions', requireAuth, async (req, res) => {
  const title = String(req.body.title || '').trim();
  const date = String(req.body.date || '');
  const location = String(req.body.location || '').trim();
  const contactPhone = String(req.body.contactPhone || '').trim();
  const image = String(req.body.image || '').trim();
  const seatMap = String(req.body.seatMap || '').trim();
  const price = Number(req.body.price);
  const categoryId = req.body.categoryId ? Number(req.body.categoryId) : null;
  const customCategory = String(req.body.customCategory || '').trim();
  const parsedDate = new Date(`${date}T00:00:00Z`);
  if (title.length < 3 || title.length > 220 || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date || !location || location.length > 240 || !Number.isFinite(price) || price < 0 || price > 99999999 || image.length > 500 || seatMap.length > 500 || contactPhone.length > 40) return res.status(400).json({ error: 'Revisa el nombre, fecha, lugar, precio y enlaces de imágenes.' });
  if (req.body.categoryId && (!Number.isInteger(categoryId) || categoryId < 1)) return res.status(400).json({ error: 'Selecciona una categoría válida.' });
  let categoryLabel = customCategory;
  if (categoryId) {
    const [categories] = await pool.execute('SELECT name FROM categories WHERE id=? LIMIT 1', [categoryId]);
    if (!categories[0]) return res.status(400).json({ error: 'La categoría seleccionada ya no existe.' });
    categoryLabel = categories[0].name;
  }
  if (!categoryLabel || categoryLabel.length > 120 || (!categoryId && !validCategorySlug(slugify(categoryLabel)))) {
    return res.status(400).json({ error: 'Selecciona una categoría o escribe un tipo de evento específico.' });
  }
  const fee = Number((price * commissionPercent / 100).toFixed(2));
  const status = fee > 0 ? 'awaiting_payment' : 'awaiting_review';
  const [result] = await pool.execute('INSERT INTO event_submissions (user_id,title,category_id,category_label,image_url,seat_map_url,event_date,event_time,location,contact_phone,base_price,commission_amount,currency,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [req.user.sub, title, categoryId, categoryLabel, image || null, seatMap || null, date, req.body.time || null, location, contactPhone || null, price, fee, 'PEN', status]);
  res.status(201).json({ id: result.insertId, title, commissionAmount: fee, commissionPercent, currency: 'PEN', status });
});
app.get('/api/event-submissions', requireAuth, requireAdmin, async (_req, res) => {
  const [submissions] = await pool.execute("SELECT s.id,s.title,s.category_label AS category,s.image_url AS image,s.seat_map_url AS seatMap,DATE_FORMAT(s.event_date,'%Y-%m-%d') AS date,TIME_FORMAT(s.event_time,'%H:%i') AS time,s.location,s.contact_phone AS contactPhone,s.base_price AS basePrice,s.commission_amount AS commissionAmount,s.currency,s.status,s.created_at AS createdAt,u.name AS organizerName,u.email AS organizerEmail FROM event_submissions s JOIN users u ON u.id=s.user_id ORDER BY s.created_at DESC");
  const [inquiries] = await pool.execute(`SELECT id, contact_name AS name, contact_phone AS phone, contact_email AS email,
    category, DATE_FORMAT(event_date, '%Y-%m-%d') AS date, location, services
    FROM event_inquiries ORDER BY id DESC`);
  res.json({ submissions, inquiries });
});
app.post('/api/event-submissions/:id/review', requireAuth, requireAdmin, async (req, res) => {
  const { action } = req.body;
  if (!['confirm-payment','publish','reject'].includes(action)) return res.status(400).json({ error: 'Acción de revisión inválida.' });
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute('SELECT * FROM event_submissions WHERE id=? FOR UPDATE', [req.params.id]);
    const submission = rows[0];
    if (!submission) throw Object.assign(new Error('La solicitud no existe.'), { status: 404 });
    if (action === 'reject') {
      if (submission.status === 'approved') throw Object.assign(new Error('El evento ya fue publicado.'), { status: 409 });
      await connection.execute("UPDATE event_submissions SET status='rejected' WHERE id=?", [submission.id]);
      await connection.commit();
      return res.json({ status: 'rejected' });
    }
    if (action === 'confirm-payment') {
      if (submission.status !== 'payment_pending') throw Object.assign(new Error('Primero debe existir un pedido de comisión pendiente.'), { status: 409 });
      await connection.execute("UPDATE event_submissions SET status='payment_confirmed' WHERE id=?", [submission.id]);
      await connection.commit();
      return res.json({ status: 'payment_confirmed' });
    }
    const isFreeReview = Number(submission.commission_amount) === 0 && submission.status === 'awaiting_review';
    if (submission.status !== 'payment_confirmed' && !isFreeReview) throw Object.assign(new Error('Confirma primero el pago de la comisión antes de publicar.'), { status: 409 });
    let categoryId = submission.category_id;
    if (!categoryId) {
      const [knownCategory] = await connection.execute('SELECT id FROM categories WHERE name=? LIMIT 1', [submission.category_label]);
      categoryId = knownCategory[0]?.id;
      if (!categoryId) {
        const slug = slugify(submission.category_label);
        await connection.execute('INSERT IGNORE INTO categories (slug,name) VALUES (?,?)', [validCategorySlug(slug) ? slug : `evento-${submission.id}`, submission.category_label]);
        const [createdCategory] = await connection.execute('SELECT id FROM categories WHERE name=? LIMIT 1', [submission.category_label]);
        categoryId = createdCategory[0]?.id || null;
      }
    }
    const [eventResult] = await connection.execute('INSERT INTO events (title,image_url,seat_map_url,event_date,event_time,category_id,location,price,currency,is_featured,is_published,created_by) VALUES (?,?,?,?,?,?,?,?,?,FALSE,TRUE,?)', [submission.title, submission.image_url, submission.seat_map_url, submission.event_date, submission.event_time, categoryId, submission.location, submission.base_price, submission.currency, submission.user_id]);
    await connection.execute("UPDATE event_submissions SET status='approved',published_event_id=? WHERE id=?", [eventResult.insertId, submission.id]);
    await connection.commit();
    res.json({ status: 'approved', eventId: eventResult.insertId });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally { connection.release(); }
});

async function publishedMatches() {
  const [rows] = await pool.execute("SELECT id,home_team AS homeTeam,away_team AS awayTeam,image_url AS image,seat_map_url AS seatMap,ticket_zones AS ticketZones,DATE_FORMAT(match_date,'%Y-%m-%d') AS date,TIME_FORMAT(match_time,'%H:%i') AS time,stadium,city,price,currency,is_in_collections AS isInCollections FROM football_matches WHERE is_published=TRUE ORDER BY match_date,match_time,id");
  return rows.map((item) => ({ ...item, ticketZones: parseTicketZones(item.ticketZones), isInCollections: Boolean(item.isInCollections) }));
}

app.get('/api/football', async (_req, res) => {
  res.json({ matches: await publishedMatches() });
});
app.post('/api/football', requireAuth, requireAdmin, async (req, res) => {
  const { homeTeam, awayTeam, date, time, stadium, city, currency = 'PEN', image } = req.body;
  if (![homeTeam, awayTeam, date, stadium, city].every((value) => String(value || '').trim())) return res.status(400).json({ error: 'Completa los datos del partido.' });
  const { seatMap, ticketZones, price } = ticketSettings(req.body);
  const target = req.body.publishCategory;
  if (target && !['futbol', 'todas'].includes(target)) return res.status(400).json({ error: 'Revisa la categoría del partido.' });
  const page = target && await categoryPage(target);
  const id = await inTransaction(async (db) => {
    const [result] = await db.execute('INSERT INTO football_matches (home_team,away_team,image_url,seat_map_url,ticket_zones,match_date,match_time,stadium,city,price,currency,is_in_collections) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      [homeTeam, awayTeam, image || null, seatMap, ticketZones, date, time || null, stadium, city, price, currency, !page]);
    if (page) await publishCategoryCard(db, page, 'football:' + result.insertId);
    return result.insertId;
  });
  res.status(201).json({ id });
});
app.put('/api/football/:id', requireAuth, requireAdmin, async (req, res) => {
  const { homeTeam, awayTeam, date, time, stadium, city, currency = 'PEN', image } = req.body;
  if (![homeTeam, awayTeam, date, stadium, city].every((value) => String(value || '').trim())) return res.status(400).json({ error: 'Completa los datos del partido.' });
  const { seatMap, ticketZones, price } = ticketSettings(req.body);
  const [result] = await pool.execute('UPDATE football_matches SET home_team=?,away_team=?,image_url=?,seat_map_url=?,ticket_zones=?,match_date=?,match_time=?,stadium=?,city=?,price=?,currency=? WHERE id=?', [homeTeam, awayTeam, image || null, seatMap, ticketZones, date, time || null, stadium, city, price, currency, req.params.id]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Partido no encontrado.' });
  res.status(204).end();
});
app.patch('/api/football/:id/collections', requireAuth, requireAdmin, async (req, res) => {
  const value = req.body?.isInCollections;
  if (typeof value !== 'boolean') return res.status(400).json({ error: 'Indica la visibilidad del partido.' });
  const [result] = await pool.execute('UPDATE football_matches SET is_in_collections=? WHERE id=? AND is_published=TRUE', [value, req.params.id]);
  if (!result.affectedRows) return res.status(404).json({ error: 'Partido no encontrado.' });
  res.status(204).end();
});
app.delete('/api/football/:id', requireAuth, requireAdmin, async (req, res) => {
  await pool.execute('DELETE FROM football_matches WHERE id=?', [req.params.id]);
  res.status(204).end();
});

const publicImageMB = usePostgres ? 4 : Number(process.env.MAX_IMAGE_MB || 8);
const adminImageMB = usePostgres ? 4 : Number(process.env.MAX_ADMIN_IMAGE_MB || Math.max(defaultAdminImageMB, publicImageMB));
const storage = usePostgres ? multer.memoryStorage() : multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, uploadDir),
  filename: (_req, file, callback) => callback(null, `${randomUUID()}.${imageExtensions.get(file.mimetype)}`),
});
function receiveImage(limitMB) {
  if (!Number.isFinite(limitMB) || limitMB <= 0) throw new Error('El límite de subida de imágenes debe ser positivo.');
  const single = multer({
    storage,
    limits: { fileSize: limitMB * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, done) => imageExtensions.has(file.mimetype)
      ? done(null, true) : done(Object.assign(new Error(imageFormatError), { status: 415 })),
  }).single('image');
  return (req, res, next) => single(req, res, (error) => {
    if (error?.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: imageSizeError(limitMB) });
    if (error instanceof multer.MulterError) return res.status(400).json({ error: 'Envía una sola imagen en el campo «image».' });
    next(error);
  });
}

async function saveImage(req, res) {
  const file = req.file;
  if (!file) return res.status(400).json({ error: 'Selecciona una imagen.' });
  if (!file.size) {
    if (file.path) await unlink(file.path);
    return res.status(400).json({ error: 'La imagen está vacía. Selecciona otro archivo.' });
  }
  if (usePostgres) {
    const filename = `${randomUUID()}.${imageExtensions.get(file.mimetype)}`;
    const [result] = await pool.execute('INSERT INTO images (user_id,file_name,original_name,mime_type,file_size,content) VALUES (?,?,?,?,?,?)',
      [req.user.sub, filename, file.originalname, file.mimetype, file.size, file.buffer]);
    return res.status(201).json({ id: result.insertId, url: '/uploads/' + filename, name: file.originalname, size: file.size });
  }
  const [result] = await pool.execute('INSERT INTO images (user_id,file_name,original_name,mime_type,file_size) VALUES (?,?,?,?,?)',
    [req.user.sub, file.filename, file.originalname, file.mimetype, file.size]).catch(async (error) => {
      await unlink(file.path);
      throw error;
    });
  res.status(201).json({ id: result.insertId, url: `/uploads/${file.filename}`, name: file.originalname, size: file.size });
}
app.post('/api/event-submissions/images', requireAuth, receiveImage(publicImageMB), saveImage);
app.post('/api/images', requireAuth, requireAdmin, receiveImage(adminImageMB), saveImage);
app.get('/api/images', requireAuth, requireAdmin, async (_req, res) => {
  const [rows] = await pool.execute('SELECT id,file_name AS fileName,original_name AS originalName,mime_type AS mimeType,file_size AS size,created_at AS createdAt FROM images ORDER BY created_at DESC');
  res.json({ maxImageMB: adminImageMB, images: rows.map((image) => ({ ...image, url: `/uploads/${image.fileName}` })) });
});
app.delete('/api/images/:id', requireAuth, requireAdmin, async (req, res) => {
  const [rows] = await pool.execute('SELECT file_name FROM images WHERE id=?', [req.params.id]);
  if (rows[0]) {
    if (!usePostgres) await unlink(path.join(uploadDir, rows[0].file_name)).catch(() => {});
    await pool.execute('DELETE FROM images WHERE id=?', [req.params.id]);
  }
  res.status(204).end();
});

app.post('/api/orders', requireRegistered, async (req, res) => {
  const items = req.body?.items;
  if (!Array.isArray(items) || items.length < 1 || items.length > 30) return res.status(400).json({ error: 'El pedido debe incluir entre 1 y 30 productos.' });
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const priced = [];
    const publicationSubmissionIds = [];
    const seenItems = new Set();
    for (const item of items) {
      if (!item || !Number.isSafeInteger(Number(item.id)) || Number(item.id) < 1) throw Object.assign(new Error('El pedido contiene un artículo inválido.'), { status: 400 });
      const quantity = Number(item.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) throw Object.assign(new Error('Cada entrada debe tener una cantidad entre 1 y 10.'), { status: 400 });
      const ticketZone = typeof item.ticketZone === 'string' ? item.ticketZone.trim() : '';
      if (item.type === 'publication_fee' && ticketZone) throw Object.assign(new Error('La comisión de publicación no admite zonas.'), { status: 400 });
      const itemKey = `${item.type}:${Number(item.id)}:${ticketZone}`;
      if (seenItems.has(itemKey)) throw Object.assign(new Error('El carrito contiene productos duplicados.'), { status: 400 });
      seenItems.add(itemKey);
      if (item.type === 'publication_fee') {
        if (quantity !== 1) throw Object.assign(new Error('La comisión de publicación se cobra una sola vez.'), { status: 400 });
        const [rows] = await connection.execute("SELECT id,title,commission_amount AS price,currency FROM event_submissions WHERE id=? AND user_id=? AND status='awaiting_payment' FOR UPDATE", [item.id, req.user.sub]);
        if (!rows[0]) throw Object.assign(new Error('Esta comisión ya fue enviada o no pertenece a tu cuenta.'), { status: 400 });
        priced.push({ ...rows[0], type: item.type, ticketZone: null, quantity });
        publicationSubmissionIds.push(rows[0].id);
        continue;
      }
      const table = item.type === 'football' ? 'football_matches' : item.type === 'event' ? 'events' : null;
      if (!table) throw Object.assign(new Error('Tipo de entrada inválido.'), { status: 400 });
      const [rows] = await connection.execute(`SELECT id,price,currency,ticket_zones AS ticketZones,${table === 'events' ? 'title' : "CONCAT(home_team,' vs ',away_team) AS title"} FROM ${table} WHERE id=? AND is_published=TRUE FOR UPDATE`, [item.id]);
      if (!rows[0]) throw Object.assign(new Error('Uno de los eventos ya no está disponible.'), { status: 400 });
      const configuredZones = parseTicketZones(rows[0].ticketZones);
      const selectedZone = ticketZone ? configuredZones.find((zone) => zone.name === ticketZone) : null;
      if (ticketZone && !selectedZone) throw Object.assign(new Error('La zona seleccionada ya no está disponible.'), { status: 409 });
      if (!ticketZone && configuredZones.length) throw Object.assign(new Error('Selecciona una zona para cada entrada.'), { status: 400 });
      const unitPrice = selectedZone ? selectedZone.price : rows[0].price;
      if (item.expectedPrice !== undefined && Number(item.expectedPrice) !== Number(unitPrice)) {
        throw Object.assign(new Error('El precio cambió. Quita la entrada del carrito y vuelve a elegirla.'), { status: 409 });
      }
      priced.push({ ...rows[0], price: unitPrice,
        type: item.type, ticketZone: selectedZone?.name || null, quantity });
    }
    const currency = priced[0].currency;
    if (priced.some((item) => item.currency !== currency)) throw Object.assign(new Error('Registra un pedido por moneda.'), { status: 400 });
    const total = priced.reduce((sum, item) => sum + Math.round(Number(item.price) * 100) * item.quantity, 0) / 100;
    const [order] = await connection.execute('INSERT INTO orders (user_id,total,currency) VALUES (?,?,?)', [req.user.sub, total, currency]);
    for (const item of priced) await connection.execute('INSERT INTO order_items (order_id,item_type,item_id,title_snapshot,ticket_zone,unit_price,quantity) VALUES (?,?,?,?,?,?,?)', [order.insertId, item.type, item.id, item.title, item.ticketZone, item.price, item.quantity]);
    for (const submissionId of publicationSubmissionIds) await connection.execute("UPDATE event_submissions SET status='payment_pending' WHERE id=?", [submissionId]);
    await connection.commit();
    res.status(201).json({ id: order.insertId, total, currency, status: 'pending' });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally { connection.release(); }
});
app.get('/api/orders', requireRegistered, async (req, res) => {
  const isAdmin = req.user.role === 'admin';
  const [rows] = await pool.execute(`SELECT o.id,o.user_id AS userId,u.name AS customerName,u.email AS customerEmail,o.status,o.total,o.currency,o.created_at AS createdAt FROM orders o JOIN users u ON u.id=o.user_id ${isAdmin ? '' : 'WHERE o.user_id=?'} ORDER BY o.created_at DESC`, isAdmin ? [] : [req.user.sub]);
  res.json({ orders: rows });
});

app.get('/api/payments/culqi/config', (_req, res) => {
  res.json({ enabled: culqiReady, publicKey: culqiReady ? culqiPublicKey : null });
});

async function confirmPaidOrder(connection, orderId) {
  await connection.execute("UPDATE orders SET status='paid',culqi_charge_state=CASE WHEN culqi_charge_id IS NULL THEN culqi_charge_state ELSE 'paid' END WHERE id=? AND status='pending'", [orderId]);
  await connection.execute(`UPDATE event_submissions SET status='payment_confirmed'
    WHERE status='payment_pending' AND id IN (
      SELECT item_id FROM order_items WHERE item_type='publication_fee' AND order_id=?
    )`, [orderId]);
}

app.post('/api/orders/:id/culqi-order', requireRegistered, async (req, res) => {
  if (!culqiReady) return res.status(503).json({ error: 'Culqi aún no está configurado.' });
  const method = String(req.body?.method || '');
  if (!['yape', 'billetera', 'efectivo', 'cuotealo'].includes(method)) return res.status(400).json({ error: 'Medio de pago no válido.' });
  const buyer = parseBuyer(req.body?.buyer);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute('SELECT o.id,o.user_id,o.total,o.currency,o.status,o.culqi_order_id,o.culqi_method,o.culqi_charge_state,u.email FROM orders o JOIN users u ON u.id=o.user_id WHERE o.id=? FOR UPDATE', [req.params.id]);
    const order = rows[0];
    if (!order || String(order.user_id) !== String(req.user.sub)) { await connection.rollback(); return res.status(404).json({ error: 'Pedido no encontrado.' }); }
    if (order.status !== 'pending' || order.currency !== 'PEN') { await connection.rollback(); return res.status(409).json({ error: 'Este pedido no se puede pagar con Culqi.' }); }
    if (!['none'].includes(order.culqi_charge_state)) { await connection.rollback(); return res.status(409).json({ error: 'Ya hay un pago en proceso. Consulta el estado del pedido.' }); }
    if (order.culqi_order_id) {
      if (order.culqi_method !== method) { await connection.rollback(); return res.status(409).json({ error: 'Este pedido ya tiene otro medio de pago. Consulta su estado.' }); }
      await connection.commit();
      return res.json({ culqiOrderId: order.culqi_order_id });
    }
    const amount = culqiAmount(order.total);
    if (amount < 600 || amount > 700000) { await connection.rollback(); return res.status(400).json({ error: 'El importe está fuera del rango admitido por Culqi.' }); }
    const phone = buyer.phone.startsWith('+') ? buyer.phone : buyer.phone.length === 9 ? '+51' + buyer.phone : '+' + buyer.phone;
    const { result } = await culqiRequest('/orders', { method: 'POST', body: {
      amount, currency_code: 'PEN', description: 'Pedido Merz ' + order.id,
      order_number: 'ME-' + order.id,
      client_details: { first_name: buyer.firstName, last_name: buyer.lastName, email: order.email, phone_number: phone },
      expiration_date: Math.floor(Date.now() / 1000) + 24 * 60 * 60,
      confirm: false,
      metadata: { merz_order_id: String(order.id) },
    } });
    if (!/^ord_(test|live)_/.test(result.id || '')) throw Object.assign(new Error('Culqi no devolvió una orden válida.'), { status: 502 });
    await connection.execute('UPDATE orders SET culqi_order_id=?,culqi_method=? WHERE id=?', [result.id, method, order.id]);
    await connection.commit();
    res.json({ culqiOrderId: result.id });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally { connection.release(); }
});

async function syncCulqiOrder(orderId, providerId) {
  const { result } = await culqiRequest('/orders/' + encodeURIComponent(providerId));
  if (result.id !== providerId) throw Object.assign(new Error('Respuesta de Culqi no válida.'), { status: 502 });
  if (result.state === 'paid') {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.execute('SELECT id,total,currency,status,culqi_order_id FROM orders WHERE id=? FOR UPDATE', [orderId]);
      if (rows[0]?.culqi_order_id === providerId && rows[0].currency === result.currency_code && culqiAmount(rows[0].total) === result.amount) await confirmPaidOrder(connection, orderId);
      await connection.commit();
    } catch (error) { await connection.rollback(); throw error; }
    finally { connection.release(); }
  }
  return result;
}

app.get('/api/orders/:id/payment-status', requireRegistered, async (req, res) => {
  const [rows] = await pool.execute('SELECT id,user_id,status,culqi_order_id FROM orders WHERE id=?', [req.params.id]);
  const order = rows[0];
  if (!order || String(order.user_id) !== String(req.user.sub)) return res.status(404).json({ error: 'Pedido no encontrado.' });
  const providerOrder = order.status === 'pending' && order.culqi_order_id && culqiReady ? await syncCulqiOrder(order.id, order.culqi_order_id) : null;
  const [updated] = await pool.execute('SELECT status FROM orders WHERE id=?', [order.id]);
  res.json({ status: updated[0].status, paymentCode: providerOrder?.payment_code || null });
});

app.post('/api/orders/:id/culqi-charge', requireRegistered, async (req, res) => {
  if (!culqiReady) return res.status(503).json({ error: 'Culqi aún no está configurado.' });
  const token = String(req.body?.token || '');
  const deviceId = String(req.body?.deviceId || '');
  const auth3DS = req.body?.authentication3DS;
  if (!/^[a-z]{3}_(test|live)_[a-zA-Z0-9]{8,80}$/.test(token) || !/^[a-f0-9-]{36}$/i.test(deviceId)) return res.status(400).json({ error: 'Datos de pago no válidos.' });
  const buyer = parseBuyer(req.body?.buyer);
  const connection = await pool.getConnection();
  let order;
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute('SELECT o.*,u.email FROM orders o JOIN users u ON u.id=o.user_id WHERE o.id=? FOR UPDATE', [req.params.id]);
    order = rows[0];
    if (!order || String(order.user_id) !== String(req.user.sub)) { await connection.rollback(); return res.status(404).json({ error: 'Pedido no encontrado.' }); }
    if (order.status === 'paid') { await connection.rollback(); return res.json({ status: 'paid' }); }
    if (order.status !== 'pending' || order.currency !== 'PEN') { await connection.rollback(); return res.status(409).json({ error: 'Este pedido no se puede pagar con Culqi.' }); }
    const tokenMethod = token.startsWith('ype_') ? 'yape' : null;
    if (tokenMethod ? ![null, 'yape'].includes(order.culqi_method) : order.culqi_method !== null) { await connection.rollback(); return res.status(409).json({ error: 'El token no corresponde al medio de pago elegido.' }); }
    const resuming = order.culqi_charge_state === '3ds_required' && order.culqi_source_id === token && order.culqi_device_id === deviceId;
    if (auth3DS && !resuming) { await connection.rollback(); return res.status(409).json({ error: 'La autenticación 3DS no corresponde al intento de pago.' }); }
    if (!auth3DS && order.culqi_charge_state !== 'none') { await connection.rollback(); return res.status(409).json({ error: 'Ya hay un pago en proceso. Consulta el estado del pedido.' }); }
    await connection.execute("UPDATE orders SET culqi_charge_state='processing',culqi_source_id=?,culqi_device_id=? WHERE id=?", [token, deviceId, order.id]);
    await connection.commit();
  } catch (error) { await connection.rollback(); throw error; }
  finally { connection.release(); }

  const amount = culqiAmount(order.total);
  const chargeBody = {
    amount, currency_code: 'PEN', email: order.email, source_id: token,
    description: 'Pedido Merz ' + order.id,
    antifraud_details: { first_name: buyer.firstName, last_name: buyer.lastName, phone_number: buyer.phone, device_finger_print_id: deviceId },
    metadata: { merz_order_id: String(order.id) },
  };
  if (auth3DS) {
    const fields = ['eci', 'xid', 'cavv', 'protocolVersion'];
    if (typeof auth3DS !== 'object' || fields.some((field) => typeof auth3DS[field] !== 'string' || !auth3DS[field] || auth3DS[field].length > 300)
      || (auth3DS.directoryServerTransactionId != null && (typeof auth3DS.directoryServerTransactionId !== 'string' || auth3DS.directoryServerTransactionId.length > 300))) {
      await pool.execute("UPDATE orders SET culqi_charge_state='3ds_required' WHERE id=?", [order.id]);
      return res.status(400).json({ error: 'Autenticación 3DS no válida.' });
    }
    chargeBody.authentication_3DS = Object.fromEntries(fields.map((field) => [field, auth3DS[field]]));
    if (auth3DS.directoryServerTransactionId) chargeBody.authentication_3DS.directoryServerTransactionId = auth3DS.directoryServerTransactionId;
  }
  let payment;
  try { payment = await culqiRequest('/charges', { method: 'POST', body: chargeBody }); }
  catch (error) {
    await pool.execute("UPDATE orders SET culqi_charge_state=? WHERE id=?", [error.status === 400 ? (auth3DS ? '3ds_required' : 'none') : 'unknown', order.id]);
    throw error;
  }
  if (payment.status === 200) {
    await pool.execute("UPDATE orders SET culqi_charge_state='3ds_required' WHERE id=?", [order.id]);
    return res.status(202).json({ status: '3ds_required' });
  }
  if (payment.status !== 201 || !/^chr_(test|live)_/.test(payment.result.id || '') || payment.result.amount !== amount || payment.result.currency_code !== 'PEN') {
    await pool.execute("UPDATE orders SET culqi_charge_state='unknown' WHERE id=?", [order.id]);
    return res.status(502).json({ error: 'Culqi respondió de forma inesperada. Consulta el estado del pedido antes de intentar otro pago.' });
  }
  const done = await pool.getConnection();
  try {
    await done.beginTransaction();
    await done.execute("UPDATE orders SET culqi_charge_id=?,culqi_charge_state='paid' WHERE id=?", [payment.result.id, order.id]);
    await confirmPaidOrder(done, order.id);
    await done.commit();
  } catch (error) { await done.rollback(); throw error; }
  finally { done.release(); }
  res.json({ status: 'paid' });
});

app.post('/api/orders/:id/culqi-charge/cancel-3ds', requireRegistered, async (req, res) => {
  const token = String(req.body?.token || '');
  const deviceId = String(req.body?.deviceId || '');
  if (!/^[a-z]{3}_(test|live)_[a-zA-Z0-9]{8,80}$/.test(token) || !/^[a-f0-9-]{36}$/i.test(deviceId)) return res.status(400).json({ error: 'Datos de pago no v\u00e1lidos.' });
  const [result] = await pool.execute("UPDATE orders SET culqi_charge_state='none',culqi_source_id=NULL,culqi_device_id=NULL WHERE id=? AND user_id=? AND status='pending' AND culqi_charge_state='3ds_required' AND culqi_source_id=? AND culqi_device_id=?", [req.params.id, req.user.sub, token, deviceId]);
  res.json({ released: Boolean(result.affectedRows) });
});

app.post('/api/payments/culqi/webhook', async (req, res) => {
  const body = req.body || {};
  const id = [body.data?.object?.id, body.data?.id, body.object?.id, body.id].find((value) => /^ord_(test|live)_[a-zA-Z0-9]+$/.test(value || ''));
  if (!id) return res.status(400).json({ error: 'Notificación no válida.' });
  const [rows] = await pool.execute('SELECT id FROM orders WHERE culqi_order_id=?', [id]);
  if (!rows[0]) return res.status(200).json({ received: true });
  await syncCulqiOrder(rows[0].id, id);
  res.json({ received: true });
});

app.use((error, _req, res, _next) => {
  const status = error.status || (error instanceof multer.MulterError ? 400 : 500);
  if (status >= 500) console.error(process.env.VERCEL ? error.code || error.name : error);
  res.status(status).json({ error: status === 500 ? 'Error interno del servidor.' : error.message });
});

async function ensureEventColumns() {
  const [columns] = await pool.query('SHOW COLUMNS FROM events');
  const names = new Set(columns.map(({ Field }) => Field));
  if (!names.has('home_card')) await pool.query('ALTER TABLE events ADD COLUMN home_card JSON NULL');
  if (!names.has('is_home_only')) await pool.query('ALTER TABLE events ADD COLUMN is_home_only BOOLEAN NOT NULL DEFAULT FALSE');
  if (!names.has('is_page_event')) {
    await pool.query(`ALTER TABLE events ADD COLUMN is_page_event BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN page_category VARCHAR(120) NULL, ADD INDEX idx_events_page (is_page_event,is_published,id)`);
  }
  if (!names.has('seat_map_url')) await pool.query('ALTER TABLE events ADD COLUMN seat_map_url VARCHAR(500) NULL AFTER image_url');
  if (!names.has('ticket_zones')) await pool.query('ALTER TABLE events ADD COLUMN ticket_zones JSON NULL AFTER seat_map_url');
  if (!names.has('is_on_home')) {
    // Keep the existing selection once. Future carousel and category edits never change it.
    await pool.query('ALTER TABLE events ADD COLUMN is_on_home BOOLEAN NOT NULL DEFAULT FALSE AFTER is_featured');
    await pool.query('UPDATE events SET is_on_home=TRUE WHERE is_published=TRUE AND is_featured=TRUE');
  }
  if (!names.has('is_in_collections')) {
    // Collections used to use the catalog selection. Copy it only on first upgrade.
    await pool.query('ALTER TABLE events ADD COLUMN is_in_collections BOOLEAN NOT NULL DEFAULT FALSE AFTER is_on_home');
    await pool.query('UPDATE events SET is_in_collections=TRUE WHERE is_on_home=TRUE');
  }
  const [matchColumns] = await pool.query("SHOW COLUMNS FROM football_matches LIKE 'is_in_collections'");
  if (!matchColumns.length) await pool.query('ALTER TABLE football_matches ADD COLUMN is_in_collections BOOLEAN NOT NULL DEFAULT TRUE');
  const [matchImage] = await pool.query("SHOW COLUMNS FROM football_matches LIKE 'image_url'");
  if (!matchImage.length) await pool.query('ALTER TABLE football_matches ADD COLUMN image_url VARCHAR(500) NULL AFTER away_team');
  const [matchMap] = await pool.query("SHOW COLUMNS FROM football_matches LIKE 'seat_map_url'");
  if (!matchMap.length) await pool.query('ALTER TABLE football_matches ADD COLUMN seat_map_url VARCHAR(500) NULL AFTER image_url');
  const [matchZones] = await pool.query("SHOW COLUMNS FROM football_matches LIKE 'ticket_zones'");
  if (!matchZones.length) await pool.query('ALTER TABLE football_matches ADD COLUMN ticket_zones JSON NULL AFTER seat_map_url');
  const [categoryColumns] = await pool.query("SHOW COLUMNS FROM categories LIKE 'is_in_nav'");
  if (!categoryColumns.length) await pool.query('ALTER TABLE categories ADD COLUMN is_in_nav BOOLEAN NOT NULL DEFAULT TRUE');
}

async function ensureEventSubmissionSchema() {
  await pool.query(`CREATE TABLE IF NOT EXISTS contact_requests (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    request_type VARCHAR(120) NOT NULL,
    document_number VARCHAR(20) NOT NULL,
    subject VARCHAR(160) NOT NULL,
    first_name VARCHAR(80) NOT NULL,
    last_name VARCHAR(80) NOT NULL,
    email VARCHAR(254) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    message VARCHAR(500) NOT NULL,
    accepted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_contact_requests_created (created_at)
  ) ENGINE=InnoDB`);
  await pool.query(`CREATE TABLE IF NOT EXISTS event_inquiries (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    contact_name VARCHAR(120) NOT NULL,
    contact_phone VARCHAR(30) NOT NULL,
    contact_email VARCHAR(254) NOT NULL,
    category VARCHAR(120) NULL,
    event_date DATE NOT NULL,
    location VARCHAR(240) NOT NULL,
    services VARCHAR(512) NOT NULL,
    accepted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB`);
  await pool.query(`CREATE TABLE IF NOT EXISTS event_submissions (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    title VARCHAR(220) NOT NULL,
    category_id BIGINT UNSIGNED NULL,
    category_label VARCHAR(120) NOT NULL,
    image_url VARCHAR(500) NULL,
    seat_map_url VARCHAR(500) NULL,
    event_date DATE NOT NULL,
    event_time TIME NULL,
    location VARCHAR(240) NOT NULL,
    contact_phone VARCHAR(40) NULL,
    base_price DECIMAL(10,2) NOT NULL DEFAULT 0,
    commission_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
    currency CHAR(3) NOT NULL DEFAULT 'PEN',
    status ENUM('awaiting_payment','payment_pending','payment_confirmed','awaiting_review','approved','rejected') NOT NULL DEFAULT 'awaiting_review',
    published_event_id BIGINT UNSIGNED NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_event_submissions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_event_submissions_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
    CONSTRAINT fk_event_submissions_event FOREIGN KEY (published_event_id) REFERENCES events(id) ON DELETE SET NULL,
    INDEX idx_event_submissions_status (status, created_at)
  ) ENGINE=InnoDB`);
  const [columns] = await pool.execute("SELECT COLUMN_TYPE AS columnType FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='order_items' AND COLUMN_NAME='item_type'");
  if (columns[0] && !columns[0].columnType.includes('publication_fee')) await pool.query("ALTER TABLE order_items MODIFY item_type ENUM('event','football','publication_fee') NOT NULL");
  const [ticketZone] = await pool.query("SHOW COLUMNS FROM order_items LIKE 'ticket_zone'");
  if (!ticketZone.length) await pool.query('ALTER TABLE order_items ADD COLUMN ticket_zone VARCHAR(100) NULL AFTER title_snapshot');
}

async function ensureCategoryPagesSchema() {
  await pool.query(`CREATE TABLE IF NOT EXISTS event_extra_categories (
    event_id BIGINT UNSIGNED NOT NULL,
    category_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (event_id, category_id),
    CONSTRAINT fk_extra_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
    CONSTRAINT fk_extra_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
  ) ENGINE=InnoDB`);
  await pool.query(`CREATE TABLE IF NOT EXISTS category_pages (
    category_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
    hero_title VARCHAR(180) NULL,
    hero_description VARCHAR(500) NULL,
    banner_image VARCHAR(500) NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_category_pages_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
  ) ENGINE=InnoDB`);
}

async function ensurePaymentSchema() {
  const [columns] = await pool.query('SHOW COLUMNS FROM orders');
  const names = new Set(columns.map(({ Field }) => Field));
  if (!names.has('culqi_order_id')) await pool.query('ALTER TABLE orders ADD COLUMN culqi_order_id VARCHAR(60) NULL UNIQUE');
  if (!names.has('culqi_method')) await pool.query('ALTER TABLE orders ADD COLUMN culqi_method VARCHAR(30) NULL');
  if (!names.has('culqi_charge_id')) await pool.query('ALTER TABLE orders ADD COLUMN culqi_charge_id VARCHAR(60) NULL UNIQUE');
  if (!names.has('culqi_source_id')) await pool.query('ALTER TABLE orders ADD COLUMN culqi_source_id VARCHAR(90) NULL');
  if (!names.has('culqi_device_id')) await pool.query('ALTER TABLE orders ADD COLUMN culqi_device_id VARCHAR(60) NULL');
  if (!names.has('culqi_charge_state')) await pool.query("ALTER TABLE orders ADD COLUMN culqi_charge_state ENUM('none','processing','3ds_required','unknown','paid') NOT NULL DEFAULT 'none'");
}

const startedDirectly = import.meta.main ?? (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url));
if (startedDirectly) {
  try {
    await checkDatabase();
    if (!usePostgres) {
      await ensureSocialAccounts(pool, false);
      await ensureEventColumns();
      await ensureEventSubmissionSchema();
      await ensureCategoryPagesSchema();
      await ensurePaymentSchema();
    }
    app.listen(port, '0.0.0.0', () => {
      console.log(`Merz API lista en http://localhost:${port} (DB ${process.env.DB_NAME || 'Merz_anuncios'})`);
    });
  } catch (error) {
    console.error(`No se pudo preparar MariaDB: ${error.message}`);
    await pool.end();
    process.exitCode = 1;
  }
}
