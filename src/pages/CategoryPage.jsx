import { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronDown } from 'lucide-react';
import FeaturedEvents from '../components/FeaturedEvents';
import CatalogCard from '../components/CatalogCard';
import { apiRequest } from '../services/api';
import { eventCity, normalizeSearch } from '../services/eventService';
import { eventBackLink } from '../services/homeSearch';
import { defaultLayout, categoryPageSize } from '../../shared/categoryLayout';
import CategoryArtwork from '../../shared/CategoryArtwork';
import './CategoryPage.css';

function CategoryCard({ event }) {
  if (!event.poster) return <CatalogCard event={event} linkToTickets />;
  const artwork = <CategoryArtwork poster={event.poster} />;
  return event.type === 'poster'
    ? <div className="category-page__poster" id={'afiche-' + event.id}>{artwork}</div>
    : <CatalogCard event={event} linkToTickets>{artwork}</CatalogCard>;
}

function CategoryCover({ src }) {
  const [wide, setWide] = useState(false);
  return (
    <img alt="" src={src} className="category-page__cover" hidden={!wide}
      onLoad={({ currentTarget }) => setWide(currentTarget.naturalWidth > currentTarget.naturalHeight)} />
  );
}

export default function CategoryPage() {
  const { categoryId = 'futbol' } = useParams();
  return <CategoryContent key={categoryId} slug={categoryId} />;
}

function CategoryContent({ slug }) {
  const [params, setParams] = useSearchParams();
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let loading = false;
    let pending = false;
    const refresh = async () => {
      if (document.hidden || controller.signal.aborted) return;
      if (loading) {
        pending = true;
        return;
      }
      loading = true;
      pending = false;
      try {
        const { page, cards = [] } = await apiRequest(`/api/category-pages/${encodeURIComponent(slug)}`, {
          signal: controller.signal, cache: 'no-store',
        });
        if (!controller.signal.aborted) setResult({ page, cards });
      } catch (error) {
        if (!controller.signal.aborted) setResult((last) => error.status === 404 || !last?.page ? { error } : last);
      } finally {
        loading = false;
        if (pending) refresh();
      }
    };
    refresh();
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('merz-catalog') : null;
    channel?.addEventListener('message', refresh);
    const timer = window.setInterval(refresh, 8000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller.abort();
      channel?.close();
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [slug, attempt]);

  const { page, cards = [], error } = result ?? {};
  const { hash, state } = useLocation();
  const loaded = Boolean(page);
  useEffect(() => {
    if (loaded && /^#afiche-\d+$/.test(hash)) {
      document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
  }, [hash, loaded]);
  const layout = page?.layout ?? defaultLayout;
  const cities = Array.from(new Map(cards.map(eventCity).filter(Boolean).map((name) =>
    [normalizeSearch(name), name])), ([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label, 'es'));
  const city = cities.find(({ key }) => key === normalizeSearch(params.get('ciudad') || ''));
  const events = city ? cards.filter((event) => normalizeSearch(eventCity(event)) === city.key) : cards;
  const pageNumber = Number(params.get('pagina'));
  const current = Number.isSafeInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1;
  const changeFilter = (cityKey, nextPage) => {
    const next = new URLSearchParams();
    if (cityKey) next.set('ciudad', cityKey);
    if (nextPage > 1) next.set('pagina', String(nextPage));
    setParams(next, { state });
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  return (
    <div className="category-page">
      <section className="category-page__content" aria-label={page?.heroTitle || page?.name || 'Eventos'}
        style={{ '--category-columns': layout.columns }}>
        <header className="category-page__heading">
          <Link to={eventBackLink(state)} className="category-page__back">
            <ArrowLeft size={17} aria-hidden="true" /> {state?.homeSearch ? 'Volver a resultados' : 'Regresar al inicio'}
          </Link>
          {page && cities.length > 0 && (
            <label className="category-page__city">
              {city?.label || 'Todas las ciudades'}<ChevronDown size={18} aria-hidden="true" />
              <select aria-label="Filtrar por ciudad" value={city?.key || ''} onChange={(e) => changeFilter(e.target.value, 1)}>
                <option value="">Todas las ciudades</option>
                {cities.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
          )}
        </header>
        {!result && <p className="category-page__empty" role="status">Cargando eventos…</p>}
        {error && <section className="category-page__empty" role="alert">
          <h1>{error.status === 404 ? 'Categoría no encontrada' : 'No se pudieron cargar los eventos'}</h1>
          {error.status === 404 ? <Link to="/categoria/todas">Todas las categorías</Link>
            : <button type="button" onClick={() => { setResult(null); setAttempt((value) => value + 1); }}>Volver a intentar</button>}
        </section>}
        {page && <>
          {page.heroDescription && <p className="category-page__description">{page.heroDescription}</p>}
          {page.bannerImage && <CategoryCover key={page.bannerImage} src={page.bannerImage} />}
          {events.length > 0
            ? <FeaturedEvents events={events} title="" subtitle="" pageSize={categoryPageSize} page={current}
                onPageChange={(next) => changeFilter(city?.key, next)} cardComponent={CategoryCard} catalog />
            : <section className="category-page__empty" role="status">
                <h2>{slug === 'todas' ? 'Aún no hay publicaciones' : `Aún no hay publicaciones en ${page.name}`}</h2>
              </section>}
        </>}
      </section>
    </div>
  );
}
