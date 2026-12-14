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

// A card created with its event follows the event image until a custom poster is chosen.
export function appendListing(layout, link) {
  if (layout.items.some((item) => item.link === link)) return layout;
  return { ...layout, items: [...layout.items, { ...emptyPoster, format: 'square', link }] };
}

// Category membership alone never publishes artwork. An unlinked poster has no ticket action.
export function categoryCards(listings, layout = defaultLayout) {
  return layout.items.filter((poster) => !poster.link || listings.has(poster.link))
    .map((poster, index) => {
      if (!poster.link) return { type: 'poster', id: index, poster };
      const event = listings.get(poster.link);
      const image = poster.image || event.image;
      if (!image) return event;
      return { ...event, image, poster: { ...poster, image, alt: poster.alt || event.title } };
    });
}
