import { Link, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays } from 'lucide-react';
import FeaturedEvents from '../components/FeaturedEvents';
import CategoryNav from '../components/CategoryNav';
import { categories, normalizeSearch } from '../services/eventService';
import './CategoryPage.css';
import { apiRequest } from '../services/api';

export default function CategoryPage() {
  const { categoryId } = useParams();
  return <CategoryContent key={categoryId} categoryId={categoryId} />;
}

function CategoryContent({ categoryId }) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    apiRequest(`/api/category-pages/${encodeURIComponent(categoryId)}`).then((data) => {
      if (!cancelled) setResult(data);
    }).catch((error) => {
      if (!cancelled) setResult({ error });
    });
    return () => { cancelled = true; };
  }, [categoryId, attempt]);

  const { page = {}, events = [], error } = result ?? {};
  const category = page.name || categories.find((name) => normalizeSearch(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') === categoryId);
  const retry = () => { setResult(null); setAttempt((current) => current + 1); };

  return <main className="category-page">
    <header className="category-page__hero">
      {page.bannerImage && <img className="category-page__banner" src={page.bannerImage} alt="" aria-hidden="true" />}
      <div className="category-page__hero-content">
      <Link to="/" className="category-page__back"><ArrowLeft size={17} /> Todas las categorías</Link>
      <span><CalendarDays size={17} /> DESCUBRE EXPERIENCIAS</span>
      <h1>{page.heroTitle || category || 'Eventos por categoría'}</h1>
      {page.heroDescription && <p>{page.heroDescription}</p>}
      </div>
    </header>
    <CategoryNav activeCategory={categoryId} />
    {!result ? <p className="category-page__empty" role="status">Cargando eventos…</p>
      : error ? <section className="category-page__empty">
        <h2>{error.status === 404 ? 'Categoría no encontrada' : 'No se pudieron cargar los eventos'}</h2>
        {error.status === 404 ? <Link to="/eventos">Explorar eventos</Link> : <button type="button" onClick={retry}>Volver a intentar</button>}
      </section>
      : events.length ? <FeaturedEvents events={events} title={`Eventos de ${category}`} subtitle="" pageSize={20} linkToTickets gallery />
      : <section className="category-page__empty"><h2>Aún no hay eventos en {category}</h2><Link to="/eventos">Explorar eventos</Link></section>}
  </main>;
}
