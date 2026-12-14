import CatalogCard, { EventArtwork } from './CatalogCard';
import FeaturedEvents from './FeaturedEvents';
import CollectionArtwork from '../../shared/CollectionArtwork';
import { groupHomeCollections } from '../../shared/homeCollections';
import './HomeCollections.css';

const rowSize = 4;

export function CollectionPoster({ event, useCategoryFallback = false }) {
  return <CollectionArtwork event={event} fallback={(demo) =>
    <EventArtwork event={useCategoryFallback && demo ? { ...event, image: null } : event} />} />;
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
