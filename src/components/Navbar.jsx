import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Ticket, Plus, Menu, UserRound, ShoppingCart, LogOut } from 'lucide-react';
import MobileMenu from './MobileMenu';
import './Navbar.css';
import { useCart } from '../context/CartContext';
import { getAuthToken } from '../services/api';

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuButton = useRef(null);
  const { count } = useCart();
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

          <ul className="navbar__links">
            <li>
              <Link to="/" className="navbar__link">Inicio</Link>
            </li>
            <li>
              <Link to="/eventos" className="navbar__link">Eventos</Link>
            </li>
            <li>
              <Link to="/ayuda" className="navbar__link">Centro de Ayuda</Link>
            </li>
          </ul>

          <div className="navbar__actions">
            <Link to="/carrito" className="navbar__cart" aria-label={`Carrito, ${count} entradas`}><ShoppingCart size={19} /><span>Carrito</span>{count > 0 && <b>{count}</b>}</Link>
            {signedIn
              ? <button type="button" className="navbar__login" aria-label="Cerrar sesión" onClick={signOut}><LogOut size={17} /><span>Cerrar sesión</span></button>
              : <>
                <Link to="/iniciar-sesion" className="navbar__login" aria-label="Iniciar sesión"><UserRound size={17} /><span>Iniciar sesión</span></Link>
                <Link to="/registro" className="navbar__register">Regístrate</Link>
              </>}
            <Link to="/crear-evento" className="navbar__cta">
              <Plus size={18} />
              <span>Publica tu evento</span>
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
