import { posterRatios } from './categoryLayout';
import './CategoryArtwork.css';

export default function CategoryArtwork({ poster }) {
  const { image, alt, format, fit, x, y } = poster;
  return (
    <span className="category-artwork" style={{ aspectRatio: posterRatios[format] }}>
      {fit === 'contain' && <img className="category-artwork__backdrop" src={image} alt="" loading="lazy" aria-hidden="true" />}
      <img src={image} alt={alt} loading="lazy" style={{ objectFit: fit, objectPosition: `${x}% ${y}%` }} />
    </span>
  );
}
