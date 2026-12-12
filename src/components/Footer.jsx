import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ticket, Users, Camera, AtSign } from 'lucide-react';
import './Footer.css';
import { siteContent } from '../services/eventService';
import { apiRequest } from '../services/api';

const Footer = () => {
  const [content, setContent] = useState(siteContent);
  useEffect(() => { let cancelled = false; apiRequest('/api/settings').then((data) => { if (!cancelled) setContent(data.content); }).catch(() => {}); return () => { cancelled = true; }; }, []);
  return (
    <footer className="footer">
      <div className="footer__container">
        <div className="footer__grid">
          {/* Column 1 - Brand */}
          <div className="footer__brand">
            <Link to="/" className="footer__logo">
              <Ticket size={24} />
              <span>Merz Publicidad</span>
            </Link>
            <p className="footer__description">{content.footerDescription}</p>
          </div>

          {/* Column 2 - Empresa */}
          <div className="footer__column">
            <h4 className="footer__column-title">Empresa</h4>
            <ul className="footer__column-links">
              <li>
                <Link to="/sobre-nosotros" className="footer__link">Sobre nosotros</Link>
              </li>
              <li>
                <Link to="/blog" className="footer__link">Blog</Link>
              </li>
              <li>
                <Link to="/crear-evento" className="footer__link">Crear evento</Link>
              </li>
            </ul>
          </div>

          {/* Column 3 - Legal */}
          <div className="footer__column">
            <h4 className="footer__column-title">Legal</h4>
            <ul className="footer__column-links">
              <li>
                <Link to="/cookies" className="footer__link">Política de cookies</Link>
              </li>
              <li>
                <Link to="/privacidad" className="footer__link">Política de privacidad</Link>
              </li>
              <li>
                <Link to="/terminos" className="footer__link">Términos y condiciones</Link>
              </li>
            </ul>
          </div>

          {/* Column 4 - Soporte */}
          <div className="footer__column">
            <h4 className="footer__column-title">Soporte</h4>
            <ul className="footer__column-links">
              <li>
                <Link to="/ayuda" className="footer__link">Centro de ayuda</Link>
              </li>
              <li>
                <Link to="/contacto" className="footer__link">Contacto</Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="footer__bottom">
          <p className="footer__copyright">
            {content.footerCopyright}
          </p>
          <div className="footer__social">
            <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" className="footer__social-link" aria-label="Facebook">
              <Users size={20} />
            </a>
            <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" className="footer__social-link" aria-label="Instagram">
              <Camera size={20} />
            </a>
            <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" className="footer__social-link" aria-label="Twitter">
              <AtSign size={20} />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;


