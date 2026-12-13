import assert from 'node:assert/strict';
import test from 'node:test';
import { bannerDefaults, giveawayPath } from '../../shared/bannerDefaults.js';
import { readBanners, saveBanner, validateBanner } from '../src/banners.js';
import { pool } from '../src/db.js';

const slide = { label: 'Concierto', desktop: '/uploads/concierto.jpg', mobile: '', href: '/eventos' };
const config = { enabled: true, seconds: 7, slides: [slide] };

test('las dos imágenes del sorteo abren la página interna de Merz', () => {
  const { slides } = validateBanner(bannerDefaults.giveaway);
  assert.equal(giveawayPath, '/sorteos/iphone-18-pro');
  assert.deepEqual(slides.map(({ href }) => href), [giveawayPath, giveawayPath]);
});

test('acepta una imagen fija y permite ocultar un espacio vacío', () => {
  assert.deepEqual(validateBanner(config), config);
  assert.deepEqual(validateBanner({ ...config, enabled: false, slides: [] }).slides, []);
  assert.throws(() => validateBanner({ ...config, slides: [] }), { status: 400 });
});

test('rechaza intervalos inválidos y enlaces no permitidos', () => {
  for (const seconds of [0, 1.5, 61, '5']) {
    assert.throws(() => validateBanner({ ...config, seconds }), { status: 400 });
  }
  for (const changes of [{ desktop: '' }, { label: ' ' }, { mobile: '/eventos' },
    { href: '//example.org' }, { href: 'javascript:void(0)' }, { href: 'http://example.org' }]) {
    assert.throws(() => validateBanner({ ...config, slides: [{ ...slide, ...changes }] }), { status: 400 });
  }
});

test('guardar, reordenar y ocultar un banner conserva los demás y los textos del sitio', async (t) => {
  const db = await pool.getConnection();
  t.after(async () => {
    db.destroy();
    await pool.end();
  });
  await db.query('CREATE TEMPORARY TABLE stub_settings LIKE site_settings');
  await db.query('CREATE TEMPORARY TABLE site_settings LIKE stub_settings');
  await db.execute('INSERT INTO site_settings (setting_key,setting_value) VALUES (?,?)', ['public-content', '{}']);
  assert.deepEqual(await readBanners(db), bannerDefaults);
  await saveBanner(db, 'top', config);
  const reordered = { ...config, slides: [slide, ...bannerDefaults.middle.slides.toReversed()] };
  await saveBanner(db, 'middle', reordered);
  await saveBanner(db, 'top', { ...config, enabled: false });
  await assert.rejects(saveBanner(db, 'slider', config), { status: 400 });
  assert.deepEqual(await readBanners(db), {
    top: { ...config, enabled: false }, middle: reordered, giveaway: bannerDefaults.giveaway,
  });
  const [rows] = await db.query('SELECT setting_key FROM site_settings ORDER BY setting_key');
  assert.deepEqual(rows.map((row) => row.setting_key), ['home-banner-middle', 'home-banner-top', 'public-content']);
});
