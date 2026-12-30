import { asFootballEvent } from './categoryLayout.js';

export const musicPosters = new Map([['cumbia', 0], ['salsa', 1], ['rock', 2], ['folklore', 3]]);

// Only the first "Eventos" grid and its dashboard preview use this copy.
export function homeEventCard(event, card = event.homeCard) {
  if (!card) return event;
  return {
    ...event, title: card.title, date: card.date, time: card.time, category: card.category,
    location: card.description, price: event.ticketZones?.length ? event.price : card.price, currency: 'PEN', image: card.image,
    customImage: Boolean(card.image && card.image !== event.image),
  };
}

// Keep the dashboard groups in the same order as the public rows.
export function groupHomeCollections(events, matches) {
  const sports = matches.map(asFootballEvent);
  const music = [];
  const other = [];
  for (const event of events) {
    if (['deportes', 'futbol'].includes(event.categorySlug)) sports.push(event);
    else if (musicPosters.has(event.categorySlug)) music.push(event);
    else other.push(event);
  }
  return [
    { title: 'Fútbol y deportes', items: sports },
    { title: 'Otros eventos', items: [...music, ...other] },
  ];
}
