import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react';
import { featuredEvents } from '../services/eventService';
import './EventSlider.css';

export default function EventSlider({ events = featuredEvents }) {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [hovered, setHovered] = useState(false);
  const touchStart = useRef(null);
  const slides = events.slice(0, 8);
  const move = (direction) => setActive((index) => (index + direction + slides.length) % slides.length);

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => setPlaying(!motion.matches);
    syncMotion();
    motion.addEventListener('change', syncMotion);
    return () => motion.removeEventListener('change', syncMotion);
  }, []);

  useEffect(() => {
    if (!playing || hovered || slides.length < 2) return undefined;
    const timer = window.setTimeout(() => setActive((index) => (index + 1) % slides.length), 6500);
    return () => window.clearTimeout(timer);
  }, [active, playing, hovered, slides.length]);

  if (!slides.length) return null;
  const slideIndex = active % slides.length;
  const event = slides[slideIndex];
  return <div className="event-carousel" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onFocus={(event) => { if (!event.currentTarget.contains(event.relatedTarget) && !event.target.closest('[data-carousel-playback]')) setPlaying(false); }}>
    <section className="event-slider" aria-label="Eventos recomendados">
      <Link className="event-slider__link" to={`/evento-destacado/${event.id}`} aria-label={`Ver evento: ${event.title}`}
        onTouchStart={(input) => { touchStart.current = input.touches[0].clientX; }}
        onTouchEnd={(input) => {
          if (touchStart.current === null || slides.length < 2) return;
          const distance = input.changedTouches[0].clientX - touchStart.current;
          touchStart.current = null;
          if (Math.abs(distance) < 55) return;
          input.preventDefault();
          move(distance > 0 ? -1 : 1);
        }}>
        {event.image && <img className="event-slider__image" src={event.image} alt="" key={event.id} />}
      </Link>
    </section>
    <Link className="event-slider__copy" to={`/evento-destacado/${event.id}`}>
      {event.category && <span className="event-slider__category">{event.category}</span>}
      <h2>{event.title}</h2>
      <span className="event-slider__action">Ver evento <ArrowRight size={16} /></span>
    </Link>
    {slides.length > 1 && (
      <div className="event-slider__navigation">
        <div className="event-slider__pagination" role="group" aria-label="Elegir evento">
          {slides.map((slide, index) => <button key={slide.id} type="button" aria-current={index === slideIndex ? 'true' : undefined} aria-label={`Evento ${index + 1}: ${slide.title}`} onClick={() => setActive(index)} />)}
        </div>
        <div className="event-slider__controls">
          <button onClick={() => move(-1)} aria-label="Evento anterior"><ArrowLeft size={19} /></button>
          <span className="event-slider__count" aria-live={playing ? 'off' : 'polite'} aria-atomic="true">{slideIndex + 1} / {slides.length}</span>
          <button onClick={() => move(1)} aria-label="Siguiente evento"><ArrowRight size={19} /></button>
          <button data-carousel-playback onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pausar carrusel' : 'Reproducir carrusel'}>{playing ? <Pause size={16} /> : <Play size={16} />}</button>
        </div>
      </div>
    )}
  </div>;
}
