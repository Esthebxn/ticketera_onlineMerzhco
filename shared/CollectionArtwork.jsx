import { musicPosters } from './homeCollections.js';
import { eventImages } from './eventImages.js';
import './CollectionArtwork.css';

export default function CollectionArtwork({ event, fallback }) {
  // Keep uploaded posters. Use square artwork for fixtures, demo photos and panoramic slides.
  if (event.customImage || (event.image && !/^https:\/\/(picsum\.photos\/|cdn-r2\.vaope\.com\/vaope\/public\/sliders\/)/i.test(event.image))) {
    return fallback(false);
  }
  const match = event.type === 'football';
  const race = event.categorySlug === 'deportes' && /marat[oó]n|carrera/i.test(event.title);
  const slot = match ? (event.id - 1) % 3 : race ? 3 : musicPosters.get(event.categorySlug);
  if (slot === undefined) {
    return fallback(true);
  }
  const type = match || race ? 'sports' : 'music';
  return (
    <span aria-hidden="true" className={`collection-poster collection-poster--${type}`}
      style={{ backgroundImage: `url("${eventImages[type]}")`, backgroundPosition: `${(slot % 2) * 100}% ${Math.floor(slot / 2) * 100}%` }}>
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
