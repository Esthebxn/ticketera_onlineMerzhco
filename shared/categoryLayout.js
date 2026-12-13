export const defaultLayout = { columns: 4, items: [] };
export const categoryPageSize = 20;
export const emptyPoster = { image: '', alt: '', link: '', format: 'vertical', fit: 'contain', x: 50, y: 50 };
export const posterRatios = { vertical: '4 / 5', square: '1 / 1', horizontal: '16 / 9' };

export function asFootballEvent(match) {
  return {
    ...match,
    type: 'football',
    title: `${match.homeTeam} vs ${match.awayTeam}`,
    category: 'Fútbol',
    location: [match.stadium, match.city].filter(Boolean).join(', '),
  };
}

export const cardKey = (item) => `${item.type || 'event'}:${item.id}`;

export function categoryListings(events, matches = []) {
  return new Map([...events, ...matches.map(asFootballEvent)].map((card) => [cardKey(card), card]));
}

// Category membership alone never publishes artwork. An unlinked poster has no ticket action.
export function categoryCards(listings, layout = defaultLayout) {
  return layout.items.filter((poster) => !poster.link || listings.has(poster.link))
    .map((poster, index) => poster.link
      ? { ...listings.get(poster.link), image: poster.image, poster }
      : { type: 'poster', id: index, poster });
}
