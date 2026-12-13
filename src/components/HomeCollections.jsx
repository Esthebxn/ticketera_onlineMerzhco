import CatalogCard from './CatalogCard';
import FeaturedEvents from './FeaturedEvents';
import { asFootballEvent, normalizeSearch } from '../services/eventService';
import './HomeCollections.css';

const rowSize = 4;
const musicPosters = new Map([['cumbia', 0], ['salsa', 1], ['rock', 2], ['folklore', 3]]);
const isSport = (event) => ['deportes', 'futbol'].includes(event.categorySlug);

function collectionPoster(event) {
  // Keep uploaded posters. Use square artwork for fixtures, demo photos and panoramic slides.
  if (event.image && !/^https:\/\/(picsum\.photos\/|cdn-r2\.vaope\.com\/vaope\/public\/sliders\/)/i.test(event.image)) return null;
  const match = event.type === 'football';
  const race = event.categorySlug === 'deportes' && /maraton|carrera/.test(normalizeSearch(event.title));
  const slot = match ? (event.id - 1) % 3 : race ? 3 : musicPosters.get(event.categorySlug);
  if (slot === undefined) return null;
  return (
    <span aria-hidden="true" className={`collection-poster collection-poster--${match || race ? 'sports' : 'music'}`}
      style={{ backgroundPosition: `${(slot % 2) * 100}% ${Math.floor(slot / 2) * 100}%` }}>
      {match ? (
        <span className="collection-poster__teams">
          <strong>{event.homeTeam}</strong>
          <span>vs. {event.awayTeam}</span>
        </span>
      ) : <strong className="collection-poster__name">{event.title}</strong>}
      <small>{event.stadium || event.location}</small>
    </span>
  );
}

function HomeCard({ event }) {
  return (
    <CatalogCard event={event} framed linkToTickets>
      {collectionPoster(event)}
    </CatalogCard>
  );
}

export function HomeCollection({ title, items, pageSize = rowSize, showPagination = false }) {
  if (!items.length) return null;
  return (
    <FeaturedEvents className="home-collection" catalog cardComponent={HomeCard}
      title={title} subtitle="" events={items} pageSize={pageSize} showPagination={showPagination} />
  );
}

export default function HomeCollections({ events, matches }) {
  const sports = [...matches.map(asFootballEvent), ...events.filter(isSport)];
  const others = events.filter((event) => !isSport(event));
  const music = others.filter((event) => musicPosters.has(event.categorySlug));
  const remaining = others.filter((event) => !musicPosters.has(event.categorySlug));
  return (
    <div className="home-collections">
      <HomeCollection title="Fútbol y deportes" items={sports} />
      <HomeCollection title="Otros eventos" items={[...music, ...remaining]} />
    </div>
  );
}
