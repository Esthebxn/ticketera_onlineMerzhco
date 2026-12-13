import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Ticket, Menu, UserRound, UserRoundPlus, LogOut } from 'lucide-react';
import MobileMenu from './MobileMenu';
import './Navbar.css';
import { getAuthToken } from '../services/api';

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuButton = useRef(null);
  const signedIn = Boolean(getAuthToken());

  const signOut = () => {
    window.localStorage.removeItem('merz-auth-token');
    window.localStorage.removeItem('merz-user');
    window.location.assign('/');
  };

  const closeMenu = () => {
    setMobileMenuOpen(false);
    menuButton.current?.focus();
  };

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <>
      <nav className={`navbar ${scrolled ? 'navbar--scrolled' : ''}`}>
        <div className="navbar__container">
          <Link to="/" className="navbar__logo">
            <Ticket className="navbar__logo-icon" size={28} />
            <span>Merz Publicidad</span>
          </Link>

          <div className="navbar__links">
            <Link to="/ayuda">Centro de ayuda</Link>
            <Link to="/crear-evento">Publica tu evento</Link>
          </div>

          <div className="navbar__actions">
            {signedIn ? (
              <button type="button" className="navbar__login" aria-label="Cerrar sesión" onClick={signOut}><LogOut size={17} /><span>Cerrar sesión</span></button>
            ) : (
              <Link to="/iniciar-sesion" className="navbar__login" aria-label="Iniciar sesión"><UserRound size={17} /><span>Iniciar sesión</span></Link>
            )}
            <Link to="/registro" className="navbar__cta">
              <UserRoundPlus size={18} />
              <span>Registrar</span>
            </Link>

            <button
              className="navbar__hamburger"
              ref={menuButton}
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menú"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
            >
              <Menu size={26} />
            </button>
          </div>
        </div>
      </nav>

      <MobileMenu isOpen={mobileMenuOpen} onClose={closeMenu} signedIn={signedIn} onSignOut={signOut} />
    </>
  );
};

export default Navbar;
