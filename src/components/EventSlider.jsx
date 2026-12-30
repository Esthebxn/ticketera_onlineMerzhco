import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import EventLink from './EventLink';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import SliderArtwork from '../../shared/SliderArtwork';
import { formatEventSchedule } from '../services/eventService';
import { nextSlide, slideIndexes } from './sliderNavigation';
import './EventSlider.css';

const previewMotion = import.meta.env.DEV && import.meta.env.VITE_PREVIEW_CAROUSEL_MOTION === 'true';
const slideDelay = 5000;
const reducedMotion = () => !previewMotion && typeof window !== 'undefined'
  && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

function SlideArtwork({ event, state }) {
  const [failed, setFailed] = useState(false);
  const className = `event-slider__image event-slider__image--${state}`;
  const frameClass = `event-slider__frame event-slider__frame--${state}`;
  if (event.image && !failed) {
    return <SliderArtwork frameClass={frameClass} className={className} src={event.image} onError={() => setFailed(true)}
      fetchPriority={state === 'current' ? 'high' : 'low'} />;
  }
  return <div className={`${frameClass} event-slider__fallback`}>
    <span>{formatEventSchedule(event.date, event.time)}</span>
    <strong>{event.title}</strong>
    <span>{event.location}</span>
  </div>;
}

export default function EventSlider({ events: slides = [] }) {
  const trackRef = useRef(null);
  const activeDot = useRef(null);
  const queuedSteps = useRef(0);
  const [paused, setPaused] = useState(reducedMotion);
  const [{ active, previous, direction }, setSlide] = useState({ active: 0, previous: null, direction: 1 });
  const count = slides.length;

  const slideIndex = count ? active % count : 0;
  const slideId = slides[slideIndex]?.id;

  useEffect(() => {
    if (count < 2 || paused) return;
    let timer;
    const schedule = () => {
      window.clearTimeout(timer);
      if (document.hidden) return;
      timer = window.setTimeout(() => {
        if (!document.hidden) setSlide(nextSlide(slideIndex, 1, count));
      }, slideDelay);
    };
    schedule();
    document.addEventListener('visibilitychange', schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [count, slideIndex, slideId, paused]);

  useLayoutEffect(() => {
    const dot = activeDot.current;
    if (!dot) return;
    const strip = dot.parentElement;
    const centerDot = () => {
      strip.scrollLeft = dot.offsetLeft - (strip.clientWidth - dot.offsetWidth) / 2;
    };
    centerDot();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(centerDot);
    observer.observe(strip);
    return () => observer.disconnect();
  }, [slideIndex, count]);

  useLayoutEffect(() => {
    if (previous === null || previous >= count || previous === slideIndex) return;
    if (reducedMotion() || !trackRef.current.animate) return;

    const animation = trackRef.current.animate(
      [
        { transform: `translate3d(${direction * 100}%, 0, 0)` },
        { transform: 'translate3d(0, 0, 0)' },
      ],
      { duration: 420, easing: 'cubic-bezier(0.12, 0.5, 0.21, 1)' },
    );
    animation.onfinish = () => {
      const step = queuedSteps.current;
      setSlide(step ? nextSlide(slideIndex, step, count) : { active: slideIndex, previous: null, direction });
    };
    return () => {
      queuedSteps.current = 0;
      animation.cancel();
    };
  }, [slideIndex, previous, direction, count]);

  if (!count) return null;
  const event = slides[slideIndex];
  const move = (step, fromDot = false) => {
    const [running] = trackRef.current.getAnimations?.() ?? [];
    if (running) {
      // Termina el desplazamiento actual antes de mostrar la última selección.
      queuedSteps.current = fromDot ? step : (queuedSteps.current + step) % count;
      running.updatePlaybackRate(4);
      return;
    }
    if (!step) return;
    setSlide(nextSlide(slideIndex, step, count));
  };

  return (
    <section className="event-carousel event-slider" aria-label="Eventos recomendados">
      <EventLink className="event-slider__link" to={`/evento-destacado/${event.id}`} aria-label={`Ver evento: ${event.title}`}
        onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setPaused(true); }}
        style={{ '--direction': direction }}>
        <div className="event-slider__track" ref={trackRef}>
          {slideIndexes(slideIndex, previous, count).map((index) => {
            const slide = slides[index];
            const current = index === slideIndex;
            const state = current ? 'current' : index === previous ? 'outgoing' : 'preload';
            return <SlideArtwork key={`${slide.id}:${slide.image}`} event={slide} state={state} />;
          })}
        </div>
      </EventLink>
      {count > 1 && (
        <div className="event-slider__controls">
          <button type="button" className="event-slider__arrow event-slider__arrow--prev"
            aria-label="Evento anterior" onClick={() => move(-1)}>
            <ChevronLeft size={28} aria-hidden="true" />
          </button>
          <div className="event-slider__pagination" role="group" aria-label="Elegir evento">
            {slides.map((slide, index) => (
              <button key={slide.id} type="button" aria-current={index === slideIndex ? 'true' : undefined}
                ref={index === slideIndex ? activeDot : null}
                aria-label={`Evento ${index + 1}: ${slide.title}`} title={slide.title}
                onClick={() => move(index - slideIndex, true)} />
            ))}
          </div>
          <button type="button" className="event-slider__arrow event-slider__arrow--next"
            aria-label="Siguiente evento" onClick={() => move(1)}>
            <ChevronRight size={28} aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}
