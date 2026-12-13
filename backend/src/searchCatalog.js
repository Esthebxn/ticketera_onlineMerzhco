import { pagesWithLayouts } from './categoryLayout.js';
import { cardKey } from '../../shared/categoryLayout.js';

// The catalog already contains every published event and match. Only add search
// terms and artwork here, keeping the original event images and placements intact.
export async function searchMetadata(db, events, matches) {
  const [categories] = await db.execute('SELECT id AS categoryId,slug,name FROM categories ORDER BY name');
  const pages = await pagesWithLayouts(db, [...categories, { slug: 'todas', name: 'Todas las categorías' }]);
  const names = new Map(categories.map(({ categoryId, name }) => [categoryId, name]));
  const entries = new Map();
  for (const event of events) {
    const ids = [event.categoryId, ...event.extraCategoryIds];
    entries.set(cardKey(event), { ids, terms: ids.map((id) => names.get(id)).filter(Boolean) });
  }
  for (const match of matches) entries.set('football:' + match.id, { terms: ['Fútbol'] });
  const posters = [];
  for (const page of pages) {
    let position = 0;
    for (const poster of page.layout.items) {
      if (!poster.link) {
        posters.push({ slug: page.slug, category: page.name, position, poster });
      } else {
        const entry = entries.get(poster.link);
        if (!entry || (page.slug !== 'todas' && !(entry.ids ? entry.ids.includes(page.categoryId) : page.slug === 'futbol'))) continue;
        entry.terms.push(poster.alt);
        entry.image ||= poster.image;
      }
      position++;
    }
  }
  const details = Object.fromEntries([...entries].map(([key, { terms, image }]) => [key, { terms, image }]));
  return { details, posters };
}
