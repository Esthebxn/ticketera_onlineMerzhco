import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { SocialLinks } from '../components/Footer';
import { apiRequest } from '../services/api';
import { siteContent } from '../services/eventService';
import { contactRequestTypes } from '../../shared/contactRequests';
import './ContactPage.css';

export default function ContactPage() {
  const [content, setContent] = useState(siteContent);
  const [requestType, setRequestType] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sentId, setSentId] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest('/api/settings', { signal: controller.signal })
      .then(({ content: settings }) => setContent(settings))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    if (sending) return;
    const form = new FormData(event.currentTarget);
    setSending(true);
    setError('');
    try {
      const { id } = await apiRequest('/api/contact-requests', {
        method: 'POST',
        body: JSON.stringify({
          requestType: form.get('requestType'), document: form.get('document'), subject: form.get('subject'),
          firstName: form.get('firstName'), lastName: form.get('lastName'), email: form.get('email'),
          phone: form.get('phone'), message: form.get('message'), accepted: form.has('accepted'),
        }),
      });
      setSentId(id);
    } catch (failure) {
      setError(failure.message || 'No se pudo enviar la solicitud. Inténtalo de nuevo.');
    } finally {
      setSending(false);
    }
  };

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
          {sentId ? <div className="contact-page__success" role="status">
            <p>Recibimos tu solicitud. Guarda el número de referencia <strong>MC-{sentId}</strong> para consultarla.</p>
          </div> : <form className="contact-page__form" onSubmit={submit}>
            <p>Recuerda enviar tu solicitud de ayuda con el correo registrado en Merz Publicidad.</p>
            <label className="contact-page__type" htmlFor="contact-request-type">Selecciona la opción que más se acomode a tu solicitud:
              <select id="contact-request-type" name="requestType" value={requestType}
                onChange={(event) => setRequestType(event.target.value)} required>
                <option value="" disabled>- Elige una opción -</option>
                {contactRequestTypes.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </label>
            {requestType && <>
            <div className="contact-page__fields">
              <label>DNI/CE <span>*</span><input name="document" placeholder="Número de documento" minLength={5} maxLength={20} required /></label>
              <label>Asunto / Motivo <span>*</span><input name="subject" placeholder="Describe brevemente tu consulta" minLength={3} maxLength={160} required /></label>
              <label>Nombres <span>*</span><input name="firstName" autoComplete="given-name" placeholder="Ingresa tus nombres" minLength={2} maxLength={80} required /></label>
              <label>Apellidos <span>*</span><input name="lastName" autoComplete="family-name" placeholder="Ingresa tus apellidos" minLength={2} maxLength={80} required /></label>
              <label>Email <span>*</span><input name="email" type="email" autoComplete="email" placeholder="correo@ejemplo.com" maxLength={254} required /></label>
              <label>Número de celular <span>*</span><input name="phone" type="tel" autoComplete="tel" placeholder="987654321" minLength={7} maxLength={30} required /></label>
            </div>
            <label className="contact-page__message">Escribe tu mensaje <span>*</span>
              <textarea name="message" placeholder="Describe detalladamente tu consulta o problema (mínimo 10 caracteres)"
                minLength={10} maxLength={500} value={message} onChange={(event) => setMessage(event.target.value)} required />
            </label>
            <small className="contact-page__counter">{message.length}/500 caracteres</small>
            <label className="contact-page__terms"><input type="checkbox" name="accepted" required />
              <span>Declaro que he leído y acepto los <Link to="/terminos" target="_blank" rel="noopener noreferrer">Términos y condiciones</Link>, y la <Link to="/privacidad" target="_blank" rel="noopener noreferrer">Política de Privacidad</Link> de Merz Publicidad.</span>
            </label>
            {error && <p className="contact-page__error" role="alert">{error}</p>}
            <button className="contact-page__submit" type="submit" disabled={sending}>{sending ? 'ENVIANDO…' : 'ENVIAR SOLICITUD'}</button>
            </>}
          </form>}
        </section>
      </div>
    </div>
  </div>;
}
