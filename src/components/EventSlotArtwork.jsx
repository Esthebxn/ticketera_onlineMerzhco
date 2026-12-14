import { eventImages } from '../../shared/eventImages.js';

export default function EventSlotArtwork({ slot, className }) {
  const index = slot - 1;
  const position = `${(index % 4) * 100 / 3}% ${(Math.floor(index / 4) % 3) * 50}%`;
  return <span className={className} aria-hidden="true"
    style={{ backgroundImage: `url("${eventImages.catalog}")`, backgroundPosition: position }} />;
}
