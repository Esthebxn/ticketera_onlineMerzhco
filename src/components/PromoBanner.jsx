import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

// Only the supplied giveaway posters have known gaps between the title, prize and price.
const giveawayDesigns = new Map([
  ['/banners/sorteo-iphone.jpg', 'silver'],
  ['/banners/sorteo-iphone-dorado.jpg', 'gold'],
]);

export default function PromoBanner({ config, placement }) {
  if (!config?.enabled || !config.slides.length) return null;
  // Only restart a rotation when its own saved content changes.
  return <Rotation key={JSON.stringify(config)} config={config} giveaway={placement === 'giveaway'} />;
}

function Rotation({ config, giveaway }) {
  const [active, setActive] = useState(0);
  const [loaded, setLoaded] = useState([]);
  const [failed, setFailed] = useState([]);
  const [paused, setPaused] = useState(false);
  const available = config.slides.map((_, index) => index).filter((index) => !failed.includes(index));
  const current = available.includes(active) ? active : available[0];

  useEffect(() => {
    if (paused || loaded.length < 2) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setActive((index) => {
        const position = loaded.indexOf(index);
        return loaded[(position < 0 ? 1 : position + 1) % loaded.length];
      });
    }, config.seconds * 1000);
    return () => window.clearInterval(timer);
  }, [loaded, paused, config.seconds]);

  if (current === undefined) return null;
  const slide = config.slides[current];
  const artwork = available.map((index) => {
    const { desktop, mobile } = config.slides[index];
    const design = giveaway && loaded.includes(index) ? giveawayDesigns.get(desktop) : undefined;
    return (
      <picture key={index} className={index === current ? 'is-current' : undefined}
        data-giveaway={design} style={design ? { '--artwork': `url("${desktop}")` } : undefined}
        aria-hidden={Boolean(slide.href) || index !== current} data-desktop-only={!mobile || undefined}>
        {mobile && <source media="(max-width: 767px)" srcSet={mobile} />}
        <img src={desktop} alt={index === current ? slide.label : ''} decoding="async" loading={giveaway ? 'lazy' : 'eager'}
          onLoad={() => setLoaded((ids) => ids.includes(index) ? ids : [...ids, index].sort((a, b) => a - b))}
          onError={() => {
            setFailed((ids) => [...ids, index]);
            setLoaded((ids) => ids.filter((id) => id !== index));
          }} />
      </picture>
    );
  });

  return (
    <div className={giveaway ? 'home__promo home__promo--giveaway' : 'home__promo'}
      onPointerEnter={(event) => { if (event.pointerType === 'mouse') setPaused(true); }}
      onPointerLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className="home__promo-frame">
        {artwork}
        {slide.href && (slide.href.startsWith('/')
          ? <Link to={slide.href} aria-label={slide.label} />
          : <a href={slide.href} target="_blank" rel="noopener noreferrer" aria-label={slide.label + ' (abre otra pestaña)'} />)}
      </div>
    </div>
  );
}
