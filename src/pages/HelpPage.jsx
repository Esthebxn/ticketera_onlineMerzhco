import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarCheck, CircleHelp, Search, ShieldCheck, Ticket, UserRound } from 'lucide-react';
import './HelpPage.css';
import { normalizeSearch } from '../services/eventService';

const topics = [
  { icon: Ticket, title: 'Entradas y compras', description: 'Encuentra eventos y revisa tus entradas en el carrito.', to: '/eventos', action: 'Explorar eventos' },
  { icon: CalendarCheck, title: 'Publicar un evento', description: 'Conoce cómo enviar una propuesta para revisión.', to: '/crear-evento', action: 'Publicar evento' },
  { icon: UserRound, title: 'Tu cuenta', description: 'Accede o crea una cuenta para gestionar tus solicitudes.', to: '/iniciar-sesion', action: 'Ir a mi cuenta' },
  { icon: ShieldCheck, title: 'Carrito', description: 'Revisa los eventos y cargos que agregaste.', to: '/carrito', action: 'Abrir carrito' },
];

const questions = [
  { question: '¿Cómo encuentro un evento?', answer: 'En la página Eventos puedes buscar por nombre, artista o lugar, y filtrar los resultados por categoría.' },
  { question: '¿Cómo agrego una entrada al carrito?', answer: 'Abre la tarjeta o la página del evento y pulsa el botón para añadirlo. Después puedes revisar los artículos desde el carrito del menú.' },
  { question: '¿Cómo publico mi evento?', answer: 'Completa el formulario de Publica tu evento, agrega los datos y las imágenes. Si todavía no tienes cuenta, podrás iniciar sesión o registrarte para enviar la solicitud.' },
  { question: '¿Cuándo aparecerá publicado mi evento?', answer: 'Las propuestas pasan por una revisión del equipo. Cuando la solicitud cumpla los requisitos y se confirme el pago de la comisión si corresponde, el equipo puede aprobarla y publicarla.' },
  { question: '¿Puedo subir el afiche y el mapa de zonas?', answer: 'Sí. El formulario permite subir imágenes desde tu dispositivo para el afiche y, si lo tienes, el mapa de zonas.' },
  { question: '¿Qué hago si no encuentro lo que busco?', answer: 'Prueba con menos palabras o cambia la categoría en Eventos. También puedes volver a la portada para descubrir las experiencias destacadas.' },
];

export default function HelpPage() {
  const [query, setQuery] = useState('');
  const filteredQuestions = useMemo(() => {
    const term = normalizeSearch(query);
    return questions.filter((item) => normalizeSearch(`${item.question} ${item.answer}`).includes(term));
  }, [query]);

  return (
    <main className="help-page">
      <header className="help-page__hero">
        <div className="help-page__hero-inner">
          <span><CircleHelp size={16} /> CENTRO DE AYUDA</span>
          <h1>¿En qué podemos ayudarte?</h1>
          <p>Encuentra respuestas para descubrir eventos, usar tu cuenta o publicar una experiencia.</p>
          <label className="help-page__search"><Search size={19} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar una pregunta..." aria-label="Buscar en las preguntas frecuentes" /></label>
        </div>
      </header>

      <section className="help-page__content">
        <div className="help-page__topics">
          {topics.map(({ icon: Icon, title, description, to, action }) => (
            <Link className="help-page__topic" to={to} key={title}>
              <span className="help-page__topic-icon"><Icon size={21} /></span>
              <strong>{title}</strong>
              <p>{description}</p>
              <span className="help-page__topic-action">{action}<ArrowRight size={15} /></span>
            </Link>
          ))}
        </div>

        <section className="help-page__faq">
          <div className="help-page__faq-heading"><span>PREGUNTAS FRECUENTES</span><h2>Respuestas rápidas</h2><p>Información útil para usar Merz Publicidad.</p></div>
          {filteredQuestions.length ? <div className="help-page__questions">{filteredQuestions.map(({ question, answer }) => <details className="help-page__question" key={question}><summary>{question}<span aria-hidden="true">+</span></summary><p>{answer}</p></details>)}</div> : <p className="help-page__no-results">No encontramos respuestas para “{query}”. Prueba con otra palabra.</p>}
        </section>

        <div className="help-page__bottom-cta"><div><h2>¿Listo para descubrir algo nuevo?</h2><p>Explora los próximos eventos y encuentra tu siguiente plan.</p></div><Link to="/eventos">Ver eventos <ArrowRight size={17} /></Link></div>
      </section>
    </main>
  );
}
