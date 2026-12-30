import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { X, Ticket, Users, Camera, AtSign } from 'lucide-react';
import { accountSections } from '../accountSections';
import './MobileMenu.css';

const MobileMenu = ({ isOpen, onClose, accountName, onSignOut }) => {
  const closeButton = useRef(null);
  useEffect(() => {
    if (isOpen) closeButton.current?.focus();
  }, [isOpen]);
  const handleLinkClick = () => {
    onClose();
  };

  return (
    <>
      <div
        className={`mobile-menu-overlay ${isOpen ? 'mobile-menu-overlay--active' : ''}`}
        onClick={onClose}
      />
      <div id="mobile-navigation" className={`mobile-menu ${isOpen ? 'mobile-menu--open' : ''}`}
        inert={!isOpen} onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }}>
        <div className="mobile-menu__header">
          <Link to="/" className="mobile-menu__logo" onClick={handleLinkClick}>
            <Ticket size={24} />
            <span>Merz</span>
          </Link>
          <button
            className="mobile-menu__close"
            ref={closeButton}
            onClick={onClose}
            aria-label="Cerrar menú"
          >
            <X size={24} />
          </button>
        </div>

        <nav className="mobile-menu__nav">
          {accountName && <strong className="mobile-menu__account"><bdi>{accountName}</bdi></strong>}
          <Link to="/" className="mobile-menu__link" onClick={handleLinkClick}>
            Inicio
          </Link>
          <Link to="/eventos" className="mobile-menu__link" onClick={handleLinkClick}>
            Eventos
          </Link>
          <Link to="/ayuda" className="mobile-menu__link" onClick={handleLinkClick}>
            Centro de ayuda
          </Link>
          <Link to="/crear-evento" className="mobile-menu__link" onClick={handleLinkClick}>
            Publica tu evento
          </Link>
          {accountName
            ? <>
              {accountSections.map(({ path, label }) =>
                <Link key={path} to={path} className="mobile-menu__link" onClick={handleLinkClick}>{label}</Link>)}
              <button type="button" className="mobile-menu__link" onClick={onSignOut}>Cerrar sesión</button>
            </>
            : <>
              <Link to="/registro" className="mobile-menu__link mobile-menu__link--cta" onClick={handleLinkClick}>Registrar</Link>
              <Link to="/iniciar-sesion" className="mobile-menu__link" onClick={handleLinkClick}>Iniciar sesión</Link>
            </>}
        </nav>

        <div className="mobile-menu__footer">
          <p className="mobile-menu__footer-text">Síguenos en redes</p>
          <div className="mobile-menu__socials">
            <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" className="mobile-menu__social-link" aria-label="Facebook">
              <Users size={22} />
            </a>
            <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" className="mobile-menu__social-link" aria-label="Instagram">
              <Camera size={22} />
            </a>
            <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" className="mobile-menu__social-link" aria-label="Twitter">
              <AtSign size={22} />
            </a>
          </div>
        </div>
      </div>
    </>
  );
};

export default MobileMenu;
