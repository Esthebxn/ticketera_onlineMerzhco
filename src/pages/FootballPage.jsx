import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { ArrowLeft, Trophy } from 'lucide-react';
import CategoryNav from '../components/CategoryNav';
import FeaturedEvents from '../components/FeaturedEvents';
import './FootballPage.css';
import { apiRequest } from '../services/api';

export default function FootballPage() {
  const [matches, setMatches] = useState([]);
  const [events, setEvents] = useState([]);
  const [page, setPage] = useState({ heroTitle: '', heroDescription: '', bannerImage: '' });
  const [loading, setLoading] = useState(true);
  const [matchesFailed, setMatchesFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([apiRequest('/api/football'), apiRequest('/api/category-pages/futbol')]).then(([fixtures, category]) => {
      if (cancelled) return;
      if (fixtures.status === 'fulfilled') setMatches(fixtures.value.matches);
      else setMatchesFailed(true);
      if (category.status === 'fulfilled') {
        setPage(category.value.page);
        setEvents(category.value.events);
      }
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, []);
  const footballEvents = matches.map((match) => ({
    ...match,
    type: 'football',
    title: `${match.homeTeam} vs ${match.awayTeam}`,
    category: 'Fútbol',
    location: [match.stadium, match.city].filter(Boolean).join(', '),
  }));
  const cards = [...footballEvents, ...events].sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  return <main className="football-page">
    <header className="football-page__intro">
      {page.bannerImage && <img className="football-page__banner" src={page.bannerImage} alt="" aria-hidden="true" />}
      <div className="football-page__intro-content">
      <Link to="/" className="football-page__back"><ArrowLeft size={17} /> Volver a eventos</Link>
      <span><Trophy size={17} /> MERZ PUBLICIDAD</span>
      <h1>{page.heroTitle || 'Fútbol en vivo'}</h1>
      <p>{page.heroDescription || 'Encuentra partidos y asegura tu lugar en la tribuna.'}</p>
      </div>
    </header>
    <CategoryNav activeCategory="futbol" />
    {loading && <p className="football-page__empty" role="status">Cargando partidos…</p>}
    {matchesFailed && <p className="football-page__empty" role="status">No se pudieron cargar los partidos.</p>}
    {cards.length > 0 && <FeaturedEvents events={cards} title="Eventos de fútbol" subtitle="" pageSize={20} linkToTickets gallery />}
    {!loading && !matchesFailed && cards.length === 0 && <p className="football-page__empty">Aún no hay eventos de fútbol disponibles.</p>}
  </main>;
}
