import { asFootballEvent, cardKey, categoryPageSize } from '../../shared/categoryLayout.js';
import { eventDetailsPath, normalizeSearch } from './eventService.js';

const searchable = (text) => normalizeSearch(text).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function searchItems(events, matches, metadata, includePosters) {
  const items = [...events, ...matches.map(asFootballEvent)].map((item) => {
    const details = metadata?.details[cardKey(item)];
    return {
      ...item, type: item.type || 'event', image: details?.image || item.image,
      href: eventDetailsPath(item, true),
      searchText: searchable([item.title, item.category, item.location, item.city, ...(details?.terms ?? [])].join(' ')),
    };
  });
  if (includePosters) {
    for (const { slug, category, position, poster } of metadata?.posters ?? []) {
      const path = slug === 'futbol' ? '/futbol' : '/categoria/' + encodeURIComponent(slug);
      const page = Math.floor(position / categoryPageSize) + 1;
      items.push({
        type: 'poster', id: slug + '-' + position, title: poster.alt, category, poster, image: poster.image,
        href: path + (page > 1 ? '?pagina=' + page : '') + '#afiche-' + position,
        searchText: searchable([poster.alt, category].join(' ')),
      });
    }
  }
  return items;
}

export function matchingItems(items, query) {
  const term = searchable(query);
  if (!term) return [];
  const words = term.split(' ');
  return items.filter((item) => words.every((word) => item.searchText.includes(word)));
}
