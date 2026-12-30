import { access, readFile, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import mysql from 'mysql2/promise';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import { parse } from 'dotenv';
import { connectionOptions } from './postgres.js';
import { ensureSocialAccounts } from './socialAccounts.js';
import { eventImages } from '../../shared/eventImages.js';

// One-time import. Do not replicate local users, orders, inquiries, or unsent drafts.
const local = parse(await readFile(new URL('../.env', import.meta.url)));
const destination = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!destination || !new URL(destination).hostname.endsWith('.neon.tech')) throw new Error('Falta la conexión a Neon.');
const db = new pg.Client(connectionOptions(destination));
const source = await mysql.createConnection({
  host: local.DB_HOST, port: Number(local.DB_PORT || 3306), database: local.DB_NAME,
  user: local.DB_USER, password: local.DB_PASSWORD, dateStrings: true, decimalNumbers: true,
});
const media = new Set(Object.values(eventImages).map((name) => name.slice('/uploads/'.length)));
const tables = [
  ['categories', 'id,slug,name,is_in_nav'],
  ['category_pages', 'category_id,hero_title,hero_description,banner_image'],
  ['events', 'id,title,image_url,seat_map_url,ticket_zones,event_date,event_time,category_id,location,price,currency,is_featured,is_on_home,home_card,is_home_only,is_in_collections,is_page_event,page_category', 'is_published=TRUE'],
  ['event_extra_categories', 'event_id,category_id', 'event_id IN (SELECT id FROM events WHERE is_published=TRUE)'],
  ['football_matches', 'id,home_team,away_team,image_url,seat_map_url,ticket_zones,match_date,match_time,stadium,city,price,currency,is_in_collections', 'is_published=TRUE'],
  ['site_settings', 'setting_key,setting_value', "setting_key='public-content' OR setting_key LIKE 'home-banner-%' OR setting_key LIKE 'category-layout-%'"],
];

try {
  await db.connect();
  await db.query('BEGIN');
  await db.query(await readFile(new URL('../sql/postgres.sql', import.meta.url), 'utf8'));
  await ensureSocialAccounts(db, true);
  const populated = await db.query('SELECT 1 FROM users UNION ALL SELECT 1 FROM events UNION ALL SELECT 1 FROM categories LIMIT 1');
  if (populated.rowCount) throw new Error('La base ya contiene datos. Se canceló la importación.');
  for (const [table, names, condition = 'TRUE'] of tables) {
    const fields = names.split(',');
    const [rows] = await source.query('SELECT ' + names + ' FROM ' + table + ' WHERE ' + condition);
    const params = fields.map((_, index) => '$' + (index + 1)).join(',');
    for (const row of rows) {
      if (table === 'category_pages' && /^\/uploads\/[\w-]+\.\w+$/.test(row.banner_image)) {
        try {
          await access(new URL('..' + row.banner_image, import.meta.url));
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
          row.banner_image = eventImages.music;
          console.log('Portada de respaldo para la categoría', row.category_id);
        }
      }
      for (const value of Object.values(row)) {
        if (typeof value !== 'string') continue;
        for (const match of value.matchAll(/\/uploads\/([\w-]+\.(?:jpg|jpeg|png|webp|gif))\b/gi)) media.add(match[1]);
      }
      await db.query('INSERT INTO ' + table + ' (' + names + ') VALUES (' + params + ')',
        fields.map((field) => row[field]));
    }
    if (fields.includes('id') && rows.length) {
      await db.query("SELECT setval(pg_get_serial_sequence($1,'id'), $2)", [table, Math.max(...rows.map((row) => row.id))]);
    }
    console.log(table, rows.length);
  }
  const types = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };
  for (const name of media) {
    const data = await readFile(new URL('../uploads/' + name, import.meta.url));
    const mime = types[name.split('.').at(-1).toLowerCase()];
    await db.query('INSERT INTO images (file_name,original_name,mime_type,file_size,content) VALUES ($1,$1,$2,$3,$4)',
      [name, mime, data.length, data]);
  }
  console.log('Imágenes públicas', media.size);
  const email = 'admin@merz.invalid';
  const password = randomBytes(24).toString('base64url');
  await db.query("INSERT INTO users (name,email,password_hash,role) VALUES ('Merz Publicidad',$1,$2,'admin')",
    [email, await bcrypt.hash(password, 12)]);
  await writeFile(new URL('../../.vercel/acceso-panel.local', import.meta.url),
    'Panel de Merz Publicidad en Vercel\nCorreo: ' + email + '\nContraseña: ' + password + '\n',
    { flag: 'wx', mode: 0o600 });
  await db.query('COMMIT');
  console.log('Importación confirmada.');
} catch (error) {
  await db.query('ROLLBACK').catch(() => {});
  console.error('Importación cancelada.', error.code || error.name, error.table, error.column, error.position);
  if (error.code === 'ENOENT') console.error(error.path);
  if (!error.code) console.error(error.message);
  process.exitCode = 1;
} finally {
  await source.end();
  await db.end();
}
