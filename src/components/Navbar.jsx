import React, { startTransition, useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Ticket, Menu, UserRound, UserRoundPlus, LogOut, ChevronDown } from 'lucide-react';
import { accountSections } from '../accountSections';
import MobileMenu from './MobileMenu';
import './Navbar.css';
import { apiRequest, clearAccess, getAuthToken, onAccountChange } from '../services/api';

function savedName() {
  if (!getAuthToken()) return '';
  try {
    return JSON.parse(window.localStorage.getItem('merz-user'))?.name?.trim() || 'Mi cuenta';
  } catch {
    return 'Mi cuenta';
  }
}

function AccountMenu({ name, signOut }) {
  const [open, setOpen] = useState(false);
  const container = useRef(null);
  const trigger = useRef(null);
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event) => {
      if (!container.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return <div className="navbar__profile" ref={container}>
    <button className="navbar__account" type="button" title={name} ref={trigger}
      aria-expanded={open} aria-controls="account-options" onClick={() => setOpen(!open)}>
      <UserRound size={19} /><bdi>{name === 'Mi cuenta' ? name : name.split(/\s+/)[0]}</bdi><ChevronDown size={15} />
    </button>
    {open && <div id="account-options" className="navbar__dropdown">
      <strong>Menú</strong>
      {accountSections.map(({ path, label, icon: Icon }) =>
        <Link key={path} to={path} onClick={() => setOpen(false)}><Icon size={17} />{label}</Link>)}
      <button type="button" className="navbar__logout" onClick={signOut}><LogOut size={17} />Cerrar sesión</button>
    </div>}
  </div>;
}

const Navbar = () => {
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuButton = useRef(null);
  const [accountName, setAccountName] = useState(savedName);

  useEffect(() => {
    const controller = new AbortController();
    const token = getAuthToken();
    if (token) {
      apiRequest('/api/auth/me', { token, signal: controller.signal }).then(({ user }) => {
        if (!controller.signal.aborted && token === getAuthToken()) setAccountName(user.name.trim() || 'Mi cuenta');
      }).catch(() => { /* Keep the saved name during a network outage. */ });
    }
    const unsubscribe = onAccountChange(() => {
      controller.abort();
      setAccountName(savedName());
    });
    return () => {
      controller.abort();
      unsubscribe();
    };
  }, []);

  const signOut = () => {
    startTransition(() => {
      clearAccess(getAuthToken());
      navigate('/', { replace: true });
    });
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
            <span>Merz</span>
          </Link>

          <div className="navbar__links">
            <Link to="/ayuda">Centro de ayuda</Link>
            <Link to="/crear-evento">Publica tu evento</Link>
          </div>

          <div className="navbar__actions">
            {accountName ? <AccountMenu name={accountName} signOut={signOut} /> : <>
              <Link to="/iniciar-sesion" className="navbar__login" aria-label="Iniciar sesión"><UserRound size={17} /><span>Iniciar sesión</span></Link>
              <Link to="/registro" className="navbar__cta">
                <UserRoundPlus size={18} />
                <span>Registrar</span>
              </Link>
            </>}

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

      <MobileMenu isOpen={mobileMenuOpen} onClose={closeMenu} accountName={accountName} onSignOut={signOut} />
    </>
  );
};

export default Navbar;
