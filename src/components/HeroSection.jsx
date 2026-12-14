import SearchBar from './SearchBar';
import './HeroSection.css';

export default function HeroSection({ search }) {
  return (
    <section className="hero-section" aria-label="Buscador de eventos">
      <div className="hero-content">
        <SearchBar {...search} />
      </div>
    </section>
  );
}

