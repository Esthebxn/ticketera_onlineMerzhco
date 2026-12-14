import CatalogCard, { EventArtwork } from './CatalogCard';
import FeaturedEvents from './FeaturedEvents';
import { normalizeSearch } from '../services/eventService';
import { groupHomeCollections, musicPosters } from '../../shared/homeCollections';
import './HomeCollections.css';

const rowSize = 4;

export function CollectionPoster({ event, useCategoryFallback = false }) {
  // Keep uploaded posters. Use square artwork for fixtures, demo photos and panoramic slides.
  if (event.image && !/^https:\/\/(picsum\.photos\/|cdn-r2\.vaope\.com\/vaope\/public\/sliders\/)/i.test(event.image)) {
    return <EventArtwork event={event} />;
  }
  const match = event.type === 'football';
  const race = event.categorySlug === 'deportes' && /maraton|carrera/.test(normalizeSearch(event.title));
  const slot = match ? (event.id - 1) % 3 : race ? 3 : musicPosters.get(event.categorySlug);
  if (slot === undefined) {
    return <EventArtwork event={useCategoryFallback ? { ...event, image: null } : event} />;
  }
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
      <CollectionPoster event={event} />
    </CatalogCard>
  );
}

export function HomeCollection({ title, items, pageSize = rowSize }) {
  if (!items.length) return null;
  return (
    <FeaturedEvents className="home-collection" catalog cardComponent={HomeCard}
      title={title} subtitle="" events={items} pageSize={pageSize} showPagination={false} />
  );
}

export default function HomeCollections({ events, matches }) {
  if (!events.length && !matches.length) return null;
  return (
    <div className="home-collections">
      {groupHomeCollections(events, matches).map(({ title, items }) =>
        <HomeCollection key={title} title={title} items={items} />)}
    </div>
  );
}
