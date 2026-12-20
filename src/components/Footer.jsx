import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { siteContent } from '../services/eventService';
import { apiRequest } from '../services/api';
import './Footer.css';

const sections = [
  { title: 'Empresa', links: [
    ['/crear-evento', 'Crea tu evento'],
    ['/blog', 'Blog'],
  ] },
  { title: 'Legal', links: [
    ['/cookies', 'Política de cookies'],
    ['/privacidad', 'Políticas de Privacidad'],
    ['/terminos', 'Términos y condiciones'],
  ] },
  { title: 'Ayuda', links: [
    ['/ayuda', 'Centro de ayuda'],
    ['/contacto', 'Contáctanos'],
  ] },
];

const networks = [
  {
    name: 'Instagram', key: 'instagramUrl', home: 'https://www.instagram.com/',
    icon: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1.1" fill="currentColor" stroke="none" /></>,
  },
  {
    name: 'YouTube', key: 'youtubeUrl', home: 'https://www.youtube.com/',
    icon: <><rect x="1" y="3.5" width="22" height="17" rx="4.5" /><path d="M10 8.5 16 12l-6 3.5Z" /></>,
  },
  {
    name: 'Facebook', key: 'facebookUrl', home: 'https://www.facebook.com/',
    icon: <path d="M14 22v-8h3.4l.6-4h-4V7.8c0-1.3.5-1.8 1.9-1.8H18V2.2C17.1 2.1 16 2 14.7 2 11.3 2 9 4.1 9 7.6V10H6v4h3v8Z" />,
  },
  {
    name: 'TikTok', key: 'tiktokUrl', home: 'https://www.tiktok.com/',
    icon: <path d="M13 2h4a5.5 5.5 0 0 0 5 5.3v4a9.8 9.8 0 0 1-5-1.6V15a7 7 0 1 1-8-6.9v4.1a3 3 0 1 0 4 2.8Z" />,
  },
];

function footerUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

export function SocialLinks({ content, className = 'footer__social' }) {
  return <div className={className}>
    {networks.map(({ name, key, home, icon }) => (
      <a key={key} href={footerUrl(content[key]) || home} aria-label={name} target="_blank" rel="noopener noreferrer">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icon}</svg>
      </a>
    ))}
  </div>;
}

function ComplaintsBook({ url }) {
  const badge = (
    <>
      <svg viewBox="0 0 44 22" width="42" height="21" fill="currentColor" aria-hidden="true">
        <path d="M21.5 8Q15 2 6 4L2 12q10-1 19.5 4ZM22.5 8Q30 0 38 2l4 10q-10-1-19.5 4Z" />
        <path fill="none" stroke="currentColor" strokeWidth="1.4" d="M2 14q11-1 20 3.5Q31 13 42 14M1 16.5q9-1 21 2.5 12-3.5 21-2.5M0 19h18l2 1h4l2-1h18" />
      </svg>
      <span>Libro de<br />Reclamaciones</span>
    </>
  );
  return url
    ? <a className="footer__book" href={url} target="_blank" rel="noopener noreferrer">{badge}</a>
    : <Link className="footer__book" to="/libro-de-reclamaciones">{badge}</Link>;
}

export default function Footer() {
  const [settings, setSettings] = useState(null);
  const content = settings ?? siteContent;
  useEffect(() => {
    const controller = new AbortController();
    apiRequest('/api/settings', { signal: controller.signal })
      .then(({ content }) => setSettings(content))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  return (
    <footer className="footer">
      <div className="footer__grid">
        <p className="footer__intro">{content.footerDescription}</p>
        {sections.map(({ title, links }) => (
          <div key={title}>
            <h2>{title}</h2>
            <ul className="footer__links">
              {links.map(([path, label]) => <li key={path}><Link to={path}>{label}</Link></li>)}
            </ul>
            {title === 'Ayuda' && <ComplaintsBook url={footerUrl(content.complaintsUrl)} />}
          </div>
        ))}
        <div>
          <h2>Redes sociales</h2>
          <SocialLinks content={content} />
        </div>
      </div>
      <p className="footer__copyright">{content.footerCopyright}</p>
    </footer>
  );
}
