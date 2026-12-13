import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, AtSign, ChevronRight, Clock3, Mail, MailCheck, RotateCcw, Ticket } from 'lucide-react';
import { buyers, organizers } from '../data/helpArticles';
import { normalizeSearch } from '../services/eventService';
import './HelpPage.css';

const cases = [
  {
    title: 'No me llegan mis entradas', caption: 'Validar compra', icon: Mail,
    question: '¿Hiciste tu compra pero no recibes el correo de confirmación?',
    steps: ['Revisa las carpetas de spam y promociones del correo de tu cuenta.', 'Busca el número de pedido ME y comprueba si tu pago sigue pendiente.'],
    article: 'mis-entradas', action: 'Cómo encontrar mis entradas',
  },
  {
    title: 'Me equivoqué de correo', caption: 'Corregir información', icon: AtSign,
    question: '¿Ingresaste un correo incorrecto al hacer tu pedido?',
    steps: ['Ten a mano el número de pedido y el nombre del evento.', 'Indica al equipo qué correo quieres corregir y cuál es la dirección correcta.'],
    article: 'correo-equivocado', action: 'Cómo corregir mi correo',
  },
  {
    title: 'Devolución de mi compra', caption: 'Devolver entradas', icon: RotateCcw,
    question: '¿Necesitas solicitar la devolución de tu compra?',
    steps: ['Reúne los datos del evento y la referencia de tu pedido.', 'Revisa los pasos para comunicar tu caso al equipo de atención.'],
    article: 'devolucion', action: 'Ver procedimiento',
  },
];

const allArticles = [...buyers, ...organizers].flatMap((topic) => topic.articles);
const supportEmail = import.meta.env.VITE_SUPPORT_EMAIL?.trim();
const audienceUrl = (organizer) => organizer ? '/ayuda?publico=organizadores' : '/ayuda';
const articleUrl = (slug) => `/ayuda/articulo/${slug}`;

function resultsUrl(organizer, topic = 'todos', search = '') {
  const params = new URLSearchParams();
  if (organizer) params.set('publico', 'organizadores');
  if (search) params.set('q', search);
  if (topic !== 'todos' || !search) params.set('tema', topic);
  return `/ayuda?${params}`;
}

function HelpHero({ organizer, view, query }) {
  const navigate = useNavigate();
  const landing = view === 'home';
  const popular = landing && !organizer;
  function search(event) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('query').trim();
    navigate(resultsUrl(organizer, 'todos', value));
  }

  return (
    <header className={`help-hero${popular ? ' help-hero--home' : ''}`}>
      <div className="help-width">
        <h1>Centro de Ayuda</h1>
        <p>Encuentra respuestas rápidas a tus preguntas y obtén soporte personalizado.</p>
        <form key={`${view}-${organizer}-${query}`} className="help-search" role="search" onSubmit={search}>
          <input type="search" name="query" aria-label="Buscar en el centro de ayuda" defaultValue={query}
            placeholder="¿Qué necesitas saber?" maxLength={120} />
          <button className="help-action">Buscar</button>
        </form>
        {popular && (
          <div className="help-popular">
            <strong>Más populares:</strong>
            <div>
              {buyers[0].articles.slice(0, 6).map(({ slug, question }) => (
                <Link to={articleUrl(slug)} key={slug}>{question}</Link>
              ))}
            </div>
          </div>
        )}
        {view !== 'article' && (
          <nav className="help-audience" aria-label="Tipo de ayuda">
            {[false, true].map((isOrganizer) => (
              <Link key={String(isOrganizer)} to={query ? resultsUrl(isOrganizer, 'todos', query) : audienceUrl(isOrganizer)}
                aria-current={isOrganizer === organizer ? 'page' : undefined}>
                {isOrganizer ? 'Para organizadores' : 'Comprar entradas'}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}

function FrequentCases() {
  const [selected, setSelected] = useState(0);
  const active = cases[selected];
  return (
    <div className="help-cases">
      <section className="help-width help-cases__box">
        <h2>Casos más frecuentes</h2>
        <p>Los casos más comunes de los usuarios</p>
        <div className="help-cases__options" role="group" aria-label="Casos más frecuentes">
          {cases.map(({ title, caption, icon: Icon }, index) => (
            <button key={title} type="button" onClick={() => setSelected(index)}
              aria-pressed={index === selected} aria-controls="case-response">
              <span className="help-cases__icon"><Icon size={19} aria-hidden="true" /></span>
              <span><strong>{title}</strong><small>{caption}</small></span>
            </button>
          ))}
        </div>
        <div id="case-response" className="help-response" aria-live="polite">
          <div>
            <h3>{active.question}</h3>
            {active.steps.map((step, i) => <p key={step}>{i + 1}) {step}</p>)}
          </div>
          <Link className="help-action" to={articleUrl(active.article)}>{active.action}</Link>
        </div>
      </section>
    </div>
  );
}

function ArticleCards({ articles }) {
  return (
    <div className="help-cards">
      {articles.map((article) => (
        <Link key={article.slug} to={articleUrl(article.slug)} className="help-card">
          <span className="help-mark" aria-hidden="true">
            <Ticket size={33} strokeWidth={2.2} />
            <b>Merz</b><small>Publicidad</small>
          </span>
          <span className="help-card__info">
            <span className="help-tag"># {article.topic}</span>
            <strong>{article.question}</strong>
            <span>{article.summary}</span>
          </span>
          <span className="help-card__arrow"><ChevronRight size={16} aria-hidden="true" /></span>
        </Link>
      ))}
    </div>
  );
}

function Contact() {
  return (
    <section className="help-contact">
      <div className="help-width">
        <h2>¿Aún tienes dudas?</h2>
        <p>Si necesitas más información, ponte en contacto con el equipo de Merz Publicidad.</p>
        <div className="help-contact__cards">
          <div>
            <MailCheck size={22} aria-hidden="true" />
            <h3>{supportEmail ? 'Correo electrónico' : 'Atención al cliente'}</h3>
            <p>Consultas sobre tus entradas, pedidos y solicitudes de publicación.</p>
            {supportEmail ? <a href={`mailto:${supportEmail}`}>{supportEmail}</a> : <Link to="/contacto">Contáctanos</Link>}
          </div>
          <div>
            <Clock3 size={22} aria-hidden="true" />
            <h3>Horario de atención</h3>
            <p>Estamos disponibles para resolver tus dudas.</p>
            <strong>Lunes a sábado</strong>
            <span>9:00 a. m. – 6:00 p. m.</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function BackLink({ organizer }) {
  return <Link className="help-back" to={audienceUrl(organizer)}><ArrowLeft size={16} />Volver al centro de ayuda</Link>;
}

function TopicBrowser({ organizer, topics, topicId, query, listing }) {
  const terms = normalizeSearch(query).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const filtered = topics.map((topic) => ({
    ...topic,
    articles: topic.articles.filter(({ question, summary, answer }) => {
      if (!terms.length) return true;
      const content = normalizeSearch([topic.title, question, summary, answer].flat().join(' '));
      return terms.every((term) => content.includes(term));
    }),
  }));
  const all = { id: 'todos', title: 'Todos los temas', articles: filtered.flatMap((topic) => topic.articles) };
  const filters = [all, ...filtered];
  const current = filters.find(({ id }) => id === topicId) || all;
  const count = current.articles.length;
  const tags = filters.map(({ id, title, articles }) => (
    <Link to={resultsUrl(organizer, id, query)} key={id} aria-current={current.id === id ? 'page' : undefined}>
      <span># {title}</span>{listing && <small>{articles.length}</small>}
    </Link>
  ));

  if (!listing) return (
    <section className="help-width help-overview">
      <div className="help-overview__heading">
        <h2>¿En qué podemos ayudarte?</h2>
        <Link to={resultsUrl(organizer)}>Ver más</Link>
      </div>
      <nav className="help-tags" aria-label="Temas de ayuda">{tags}</nav>
      <ArticleCards articles={all.articles.slice(0, 6)} />
    </section>
  );

  return (
    <section className="help-width help-results">
      <BackLink organizer={organizer} />
      <div className="help-results__heading">
        <h2>{query ? 'Resultados para ' : 'Artículos de ayuda sobre '}<span>{query || current.title}</span></h2>
        <small aria-live="polite">{count} {count === 1 ? 'resultado' : 'resultados'}</small>
      </div>
      <div className="help-results__layout">
        <nav className="help-side help-filters" aria-label="Filtrar por etiquetas">
          <h3>Filtrar por etiquetas</h3>
          {tags}
        </nav>
        {count ? <ArticleCards articles={current.articles} /> : (
          <div className="help-empty">
            <h3>No encontramos artículos para esta búsqueda.</h3>
            <p>Prueba con otra palabra o consulta todos los temas.</p>
            <Link to={resultsUrl(organizer)}>Ver todos los temas</Link>
          </div>
        )}
      </div>
    </section>
  );
}

function ArticleDetail({ article, topics, organizer }) {
  const similar = topics.flatMap((item) => item.articles)
    .filter((item) => item !== article)
    .sort((a, b) => Number(b.topicId === article.topicId) - Number(a.topicId === article.topicId))
    .slice(0, 4);
  const { question, summary, answer, link } = article;
  return (
    <div className="help-width help-detail">
      <BackLink organizer={organizer} />
      <div className="help-detail__layout">
        <article>
          <header>
            <Link className="help-tag" to={resultsUrl(organizer, article.topicId)}># {article.topic}</Link>
            <h2>{question}</h2>
          </header>
          <div className="help-detail__body">
            <p>{summary}</p>
            {article.slug === 'comprar-entradas' && (
              <video controls playsInline preload="metadata" aria-label="Cómo pedir entradas en Merz Publicidad"
                src="/ayuda-comprar.mp4" poster="/ayuda-comprar.png">
                <track kind="captions" src="/ayuda-comprar.vtt" srcLang="es" label="Español" />
              </video>
            )}
            {Array.isArray(answer)
              ? <ol>{answer.map((step) => <li key={step}>{step}</li>)}</ol>
              : <p>{answer}</p>}
            <Link className="help-action" to={link[0]}>{link[1]}</Link>
          </div>
        </article>
        <aside className="help-side help-related">
          <h3>Artículos similares</h3>
          {similar.map(({ slug, question, summary }) => (
            <Link to={articleUrl(slug)} key={slug}><strong>{question}</strong><span>{summary}</span></Link>
          ))}
        </aside>
      </div>
    </div>
  );
}

export default function HelpPage() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const article = allArticles.find((item) => item.slug === slug);
  const organizer = article
    ? organizers.some(({ id }) => id === article.topicId)
    : params.get('publico') === 'organizadores';
  const topics = organizer ? organizers : buyers;
  const query = params.get('q')?.trim().slice(0, 120) || '';
  const topicId = params.get('tema');
  const view = slug ? 'article' : topicId || query ? 'results' : 'home';

  return (
    <div className="help-page">
      <HelpHero organizer={organizer} view={view} query={query} />
      {view === 'home' && !organizer && <FrequentCases />}
      {article ? <ArticleDetail article={article} topics={topics} organizer={organizer} />
        : slug ? <div className="help-width help-empty"><h2>Artículo no encontrado</h2><BackLink /></div>
        : <TopicBrowser organizer={organizer} topics={topics} topicId={topicId} query={query} listing={view === 'results'} />}
      <Contact />
    </div>
  );
}
