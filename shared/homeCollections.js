import { asFootballEvent } from './categoryLayout.js';

export const musicPosters = new Map([['cumbia', 0], ['salsa', 1], ['rock', 2], ['folklore', 3]]);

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
