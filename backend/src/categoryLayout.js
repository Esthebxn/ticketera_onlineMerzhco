import { appendListing, defaultLayout, emptyPoster, posterRatios } from '../../shared/categoryLayout.js';

// "Todas" is a virtual page. Real categories keep their own settings by database ID.
const layoutKey = (page) => 'category-layout-' + (page.categoryId ?? 'todas');
const parseLayout = (value) => typeof value === 'string' ? JSON.parse(value) : value;

// Use the event transaction and lock the layout so simultaneous publications keep their order.
export async function publishCategoryCard(db, page, link) {
  const key = layoutKey(page);
  await db.execute('INSERT IGNORE INTO site_settings (setting_key,setting_value) VALUES (?,?)',
    [key, JSON.stringify(defaultLayout)]);
  const [[row]] = await db.execute('SELECT setting_value FROM site_settings WHERE setting_key=? FOR UPDATE', [key]);
  const layout = appendListing(parseLayout(row.setting_value), link);
  await db.execute('UPDATE site_settings SET setting_value=? WHERE setting_key=?', [JSON.stringify(layout), key]);
}

async function uploadedImages(db, urls) {
  if (!urls.length) return new Set();
  const [rows] = await db.query('SELECT file_name FROM images WHERE file_name IN (?)',
    [urls.map((url) => url.slice('/uploads/'.length))]);
  return new Set(rows.map(({ file_name }) => '/uploads/' + file_name));
}

export async function pagesWithLayouts(db, pages) {
  const [rows] = await db.query('SELECT setting_key,setting_value FROM site_settings WHERE setting_key IN (?)',
    [pages.map(layoutKey)]);
  const layouts = new Map(rows.map(({ setting_key, setting_value }) =>
    [setting_key, parseLayout(setting_value)]));
  const urls = [...layouts.values()].flatMap(({ items }) => items.map(({ image }) => image).filter(Boolean));
  const covers = pages.map(({ bannerImage }) => bannerImage).filter((url) => url?.startsWith('/uploads/'));
  const images = await uploadedImages(db, [...urls, ...covers]);
  return pages.map((page) => {
    const layout = layouts.get(layoutKey(page)) ?? defaultLayout;
    const bannerImage = page.bannerImage?.startsWith('/uploads/') && !images.has(page.bannerImage) ? null : page.bannerImage;
    const items = layout.items.filter(({ image, link }) => (link && image === '') || images.has(image));
    return { ...page, bannerImage, layout: { ...layout, items } };
  });
}

export async function saveCategoryLayout(db, page, listings, input) {
  const { columns, items } = input ?? {};
  if (!Number.isInteger(columns) || columns < 1 || columns > 6) {
    throw Object.assign(new Error('Elige de 1 a 6 columnas.'), { status: 400 });
  }
  if (!Array.isArray(items)) throw Object.assign(new Error('Revisa los afiches.'), { status: 400 });
  const selected = new Set();
  const posters = items.map((item) => {
    const { image, alt, link, format, fit, x, y } = { ...emptyPoster, ...item };
    if (typeof format !== 'string' || !Object.hasOwn(posterRatios, format) || !['contain', 'cover'].includes(fit)
      || [x, y].some((value) => !Number.isInteger(value) || value < 0 || value > 100)) {
      throw Object.assign(new Error('Revisa el formato y el encuadre de cada afiche.'), { status: 400 });
    }
    const useListing = link && image === '';
    if (typeof image !== 'string' || (!useListing && !/^\/uploads\/[\w-]+\.(?:jpe?g|png|webp|gif)$/i.test(image))
      || typeof alt !== 'string' || (!useListing && !alt.trim()) || alt.length > 220) {
      throw Object.assign(new Error('Elige una imagen de la biblioteca y escribe una descripción.'), { status: 400 });
    }
    if (typeof link !== 'string' || (link && (!listings.has(link) || selected.has(link)))) {
      throw Object.assign(new Error('Selecciona un evento disponible en esta categoría y sin repetir.'), { status: 400 });
    }
    if (link) selected.add(link);
    return { image, alt: alt.trim(), link, format, fit, x, y };
  });
  const uploads = posters.map(({ image }) => image).filter(Boolean);
  const images = await uploadedImages(db, uploads);
  if (uploads.some((image) => !images.has(image))) {
    throw Object.assign(new Error('Una imagen ya no está en la biblioteca. Vuelve a subirla.'), { status: 409 });
  }
  const layout = { columns, items: posters };
  await db.execute(`INSERT INTO site_settings (setting_key,setting_value) VALUES (?,?)
    ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)`, [layoutKey(page), JSON.stringify(layout)]);
  return layout;
}
