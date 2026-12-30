import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest, finishAccess } from '../services/api';
import './SocialAccess.css';

function BrandIcon({ provider }) {
  if (provider === 'facebook') {
    return <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
      <circle cx="12" cy="12" r="12" fill="#0866ff" />
      <path fill="#fff" d="M13.85 23.86v-8.5h2.84l.54-3.36h-3.38V9.82c0-.93.46-1.83 1.96-1.83h1.56V5.12S15.97 4.9 14.63 4.9c-2.8 0-4.63 1.7-4.63 4.78V12H6.91v3.36H10v8.47a12 12 0 0 0 3.85.03Z" />
    </svg>;
  }
  return <svg aria-hidden="true" viewBox="0 0 18 18" width="18" height="18">
    <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.49h4.84a4.14 4.14 0 0 1-1.8 2.71v2.26h2.91c1.7-1.57 2.69-3.88 2.69-6.62Z" />
    <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.95-2.18l-2.91-2.26c-.8.54-1.84.86-3.04.86a5.4 5.4 0 0 1-5.07-3.74H.92v2.33A9 9 0 0 0 9 18Z" />
    <path fill="#FBBC05" d="M3.93 10.68a5.44 5.44 0 0 1 0-3.36V4.99H.92a9 9 0 0 0 0 8.02l3.01-2.33Z" />
    <path fill="#EA4335" d="M9 3.58c1.32 0 2.51.46 3.44 1.34l2.58-2.58A8.63 8.63 0 0 0 9 0 9 9 0 0 0 .92 4.99l3.01 2.33A5.4 5.4 0 0 1 9 3.58Z" />
  </svg>;
}

const names = { google: 'Google', facebook: 'Facebook' };

export function TermsCheckbox({ inputRef }) {
  return <label className="auth-terms">
    <input type="checkbox" name="terms" required ref={inputRef} />
    <span>Acepto los <Link to="/terminos" target="_blank" rel="noopener noreferrer">términos y condiciones</Link> y la <Link to="/privacidad" target="_blank" rel="noopener noreferrer">política de privacidad</Link>.</span>
  </label>;
}

export default function SocialAccess({ registering, terms, busy }) {
  const [providers, setProviders] = useState(null);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    apiRequest('/api/auth/social/providers', { signal: controller.signal })
      .then(setProviders).catch(() => {
        if (!controller.signal.aborted) setError('No se pudo conectar con el servidor. Recarga la página o usa tu correo.');
      });
    return () => controller.abort();
  }, []);

  const start = async (provider) => {
    if (registering && !terms.current?.checked) {
      setError('Acepta los términos y la política de privacidad para continuar.');
      terms.current?.focus();
      return;
    }
    setError('');
    setPending(provider);
    const mode = registering ? 'register' : 'login';
    try {
      const { url } = await apiRequest('/api/auth/social/' + provider + '/start', {
        method: 'POST', body: JSON.stringify({ mode, accepted: Boolean(terms.current?.checked) }),
      });
      window.sessionStorage.setItem('merz-social-mode', mode);
      window.location.assign(url);
    } catch (failure) {
      setPending('');
      setError(failure.message);
    }
  };
  return <div className="auth-social">
    {Object.entries(names).map(([provider, name]) =>
      <button key={provider} type="button" className="auth-provider" disabled={!providers?.[provider] || Boolean(pending) || busy}
        onClick={() => start(provider)}>
        <BrandIcon provider={provider} />
        <span>{pending === provider ? 'Conectando con ' : 'Continuar con '}{name}</span>
        {providers && !providers[provider] && <small>Próximamente</small>}
      </button>
    )}
    {error && <p className="auth-message" role="alert">{error}</p>}
    <div className="auth-divider">o con tu correo</div>
  </div>;
}

function GoogleConfirmation({ pending }) {
  const linking = pending.action === 'link';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const confirm = async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const result = await apiRequest('/api/auth/social/google/confirm', {
        method: 'POST',
        body: JSON.stringify({ state: pending.state, accepted: linking || form.has('terms'), password: form.get('password') }),
      });
      finishAccess(result);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };
  return <main className="auth-confirm">
    <section className="auth-card">
      <div className="auth-heading">
        <BrandIcon provider="google" />
        <h1>{linking ? 'Vincula tu cuenta de Merz' : 'Crea tu cuenta con Google'}</h1>
        <p>{pending.email}</p>
        {linking && <p>Ya tienes una cuenta con este correo. Confirma tu contraseña de Merz una vez para ingresar con Google en adelante.</p>}
      </div>
      <form className="auth-form" onSubmit={confirm}>
        {linking ? <label>Contraseña de Merz<span className="auth-input">
          <input name="password" type="password" autoComplete="current-password" required />
        </span></label> : <TermsCheckbox />}
        {error && <p className="auth-message" role="alert">{error}</p>}
        <button className="auth-submit" disabled={busy}>{busy ? 'Conectando…' : linking ? 'Vincular e iniciar sesión' : 'Crear cuenta y continuar'}</button>
      </form>
      <p className="auth-switch"><Link to="/iniciar-sesion" replace>Volver al inicio de sesión</Link></p>
    </section>
  </main>;
}

export function SocialCallback() {
  const { provider } = useParams();
  const navigate = useNavigate();
  const started = useRef(false);
  const [pending, setPending] = useState(null);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.search);
    const destination = window.sessionStorage.getItem('merz-social-mode') === 'register' ? '/registro' : '/iniciar-sesion';
    window.sessionStorage.removeItem('merz-social-mode');
    window.history.replaceState(window.history.state, '', window.location.pathname);
    if (!Object.hasOwn(names, provider)) {
      navigate(destination, { replace: true });
      return;
    }
    apiRequest('/api/auth/social/' + provider + '/finish', {
      method: 'POST', body: JSON.stringify({ state: params.get('state'), code: params.get('code') }),
    }).then((result) => {
      if (result.action) setPending(result);
      else finishAccess(result);
    }).catch((error) => {
      navigate(destination, { replace: true, state: { socialError: error.message } });
    });
  }, [navigate, provider]);
  if (pending) return <GoogleConfirmation pending={pending} />;
  return <main className="auth-wait" role="status">Verificando tu cuenta…</main>;
}
