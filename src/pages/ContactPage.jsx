import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { SocialLinks } from '../components/Footer';
import { apiRequest } from '../services/api';
import { siteContent } from '../services/eventService';
import './ContactPage.css';

const requestTypes = [
  'Necesito ayuda con mis boletos',
  'Quiero solicitar la devolución de mi boleto',
  'Me ofrecieron reprogramar mi evento/función',
  'Quiero enviar otro tipo de solicitud',
  'Quiero solicitar la devolución de mi seguro',
];

export default function ContactPage() {
  const [content, setContent] = useState(siteContent);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest('/api/settings', { signal: controller.signal })
      .then(({ content: settings }) => setContent(settings))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  return <div className="contact-page">
    <div className="contact-page__container">
      <nav className="contact-page__breadcrumb" aria-label="Ruta de navegación">
        <Link to="/">Inicio</Link><ArrowLeft size={14} aria-hidden="true" /><span aria-current="page">Contacto</span>
      </nav>
      <div className="contact-page__layout">
        <aside className="contact-page__social" aria-label="Redes sociales">
          <h2>Redes sociales:</h2>
          <SocialLinks content={content} className="contact-page__social-links" />
        </aside>
        <section className="contact-page__request" aria-labelledby="contact-request-title">
          <h1 id="contact-request-title">Envíanos una solicitud</h1>
          <p>Recuerda enviar tu solicitud de ayuda con el correo registrado en Merz Publicidad.</p>
          <label htmlFor="contact-request-type">Selecciona la opción que más se acomode a tu solicitud:</label>
          <select id="contact-request-type" name="requestType" defaultValue="">
            <option value="">- Elige una opción -</option>
            {requestTypes.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
        </section>
      </div>
    </div>
  </div>;
}
