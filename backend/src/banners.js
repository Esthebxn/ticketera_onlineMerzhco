import { bannerDefaults } from '../../shared/bannerDefaults.js';

const placements = Object.keys(bannerDefaults);
const settingKey = (placement) => 'home-banner-' + placement;

function invalid(message) {
  throw Object.assign(new Error(message), { status: 400 });
}

function validUrl(value, image) {
  if (value.length > 2048 || /[\s\\\p{Cc}]/u.test(value)) return false;
  if (value.startsWith('/')) {
    if (image) return /^\/(uploads|banners)\/[\w-]+\.(jpe?g|png|webp|gif)$/i.test(value);
    return !value.startsWith('//');
  }
  if (!/^https:\/\//i.test(value) || !URL.canParse(value)) return false;
  const url = new URL(value);
  return !url.username && !url.password;
}

export function validateBanner(input) {
  if (typeof input?.enabled !== 'boolean' || !Array.isArray(input.slides)) invalid('Revisa los datos del banner.');
  if (!Number.isInteger(input.seconds) || input.seconds < 2 || input.seconds > 60) {
    invalid('El intervalo debe ser de 2 a 60 segundos.');
  }
  if (input.enabled && !input.slides.length) invalid('Agrega al menos una imagen para mostrar el banner.');
  const slides = input.slides.map((item, index) => {
    const read = (key) => typeof item?.[key] === 'string' ? item[key].trim() : '';
    const desktop = read('desktop');
    const mobile = read('mobile');
    const label = read('label');
    const href = read('href');
    if (!label || label.length > 220) invalid(`Escribe una descripción para el anuncio ${index + 1}.`);
    if (!validUrl(desktop, true) || (mobile && !validUrl(mobile, true))) {
      invalid(`Revisa las imágenes del anuncio ${index + 1}. Usa la biblioteca o un enlace HTTPS.`);
    }
    if (href && !validUrl(href, false)) invalid(`El enlace del anuncio ${index + 1} debe empezar con / o https://.`);
    return { desktop, mobile, label, href };
  });
  return { enabled: input.enabled, seconds: input.seconds, slides };
}

export async function readBanners(db) {
  const [rows] = await db.query('SELECT setting_key,setting_value FROM site_settings WHERE setting_key IN (?)',
    [placements.map(settingKey)]);
  const banners = { ...bannerDefaults };
  for (const placement of placements) {
    const value = rows.find((row) => row.setting_key === settingKey(placement))?.setting_value;
    if (value) banners[placement] = typeof value === 'string' ? JSON.parse(value) : value;
  }
  return banners;
}

export async function saveBanner(db, placement, body) {
  if (!placements.includes(placement)) invalid('La ubicación del banner no existe.');
  const banner = validateBanner(body);
  await db.execute(`INSERT INTO site_settings (setting_key,setting_value) VALUES (?,?)
    ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)`, [settingKey(placement), JSON.stringify(banner)]);
  return banner;
}
