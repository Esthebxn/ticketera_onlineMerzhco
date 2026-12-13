import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft, ChevronRight, Clapperboard, Disc, Dumbbell, Gift, Guitar,
  LayoutGrid, Mic, Mountain, Music, Music2, Sparkles, Trophy,
} from 'lucide-react';
import { categoryPath, useCategories } from '../services/useCategories';
import './CategoryNav.css';

const icons = {
  todas: LayoutGrid, conciertos: Mic, cumbia: Disc, futbol: Trophy, folklore: Music,
  salsa: Music2, teatro: Clapperboard, deportes: Dumbbell, rock: Guitar,
  turismo: Mountain, sorteos: Gift,
};

export default function CategoryNav() {
  const categories = useCategories();
  const strip = useRef(null);
  const [arrows, setArrows] = useState({ left: false, right: false });
  useEffect(() => {
    const node = strip.current;
    const update = () => {
      const left = node.scrollLeft > 1;
      const right = node.scrollLeft + node.clientWidth < node.scrollWidth - 1;
      setArrows((prev) => prev.left === left && prev.right === right ? prev : { left, right });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    observer.observe(node.firstElementChild);
    node.addEventListener('scroll', update);
    return () => {
      observer.disconnect();
      node.removeEventListener('scroll', update);
    };
  }, []);
  const scroll = (direction) => strip.current.scrollBy({ left: direction * strip.current.clientWidth * .8 });
  return (
    <nav className="category-nav" aria-label="Categorías de eventos">
      <div className="category-nav-scroll" ref={strip}>
        <div className="category-nav__items">
          {categories.map(({ slug, name }) => {
            const Icon = icons[slug] || Sparkles;
            return (
              <Link key={slug} className={`category-chip${slug === 'todas' ? ' category-chip--active' : ''}`} to={categoryPath(slug)}>
                <Icon size={16} aria-hidden="true" />{name}
              </Link>
            );
          })}
        </div>
      </div>
      {arrows.left && <button className="category-nav__arrow category-nav__arrow--back" type="button"
        aria-label="Categorías anteriores" onClick={() => scroll(-1)}><ChevronLeft size={18} /></button>}
      {arrows.right && <button className="category-nav__arrow category-nav__arrow--next" type="button"
        aria-label="Más categorías" onClick={() => scroll(1)}><ChevronRight size={18} /></button>}
    </nav>
  );
}
