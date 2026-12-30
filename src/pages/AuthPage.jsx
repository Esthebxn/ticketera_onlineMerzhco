import { useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import SocialAccess, { TermsCheckbox } from './SocialAccess';
import { ArrowLeft, Ticket, Mail, LockKeyhole, UserRound, Eye, EyeOff } from 'lucide-react';
import './AuthPage.css';
import { apiRequest, finishAccess } from '../services/api';

export default function AuthPage({ registering = false }) {
  const [showPassword, setShowPassword] = useState(false);
  const { state } = useLocation();
  const terms = useRef(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = (event) => {
    event.preventDefault();
    setLoading(true);
    setMessage('');
    const form = new FormData(event.currentTarget);
    apiRequest(registering ? '/api/auth/register' : '/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ name: form.get('name'), email: form.get('email'), password: form.get('password') }),
    }).then(finishAccess).catch((error) => setMessage(error.message)).finally(() => setLoading(false));
  };

  return <main className="auth-page">
    <Link className="auth-home" to="/"><ArrowLeft size={20} aria-hidden="true" />Volver al inicio</Link>
    <div className="auth-card">
      <Link to="/" className="auth-brand"><Ticket size={25} /><span>Merz Publicidad</span></Link>
      <div className="auth-heading"><span className="auth-eyebrow">TU PRÓXIMO PLAN TE ESPERA</span><h1>{registering ? 'Crea tu cuenta' : 'Qué bueno verte'}</h1><p>{registering ? 'Regístrate para guardar tus eventos favoritos y tener tus entradas a mano.' : 'Inicia sesión para continuar con tus eventos favoritos.'}</p></div>
      <form className="auth-form" onSubmit={handleSubmit}>
        {state?.socialError && <p className="auth-message" role="alert">{state.socialError}</p>}
        {registering && <TermsCheckbox inputRef={terms} />}
        <SocialAccess registering={registering} terms={terms} busy={loading} />
        {registering && <label>Nombre completo<span className="auth-input"><UserRound size={18} /><input name="name" autoComplete="name" placeholder="Tu nombre" required /></span></label>}
        <label>Correo electrónico<span className="auth-input"><Mail size={18} /><input name="email" type="email" autoComplete="email" placeholder="nombre@correo.com" required /></span></label>
        <label>Contraseña<span className="auth-input"><LockKeyhole size={18} /><input name="password" type={showPassword ? 'text' : 'password'} autoComplete={registering ? 'new-password' : 'current-password'} placeholder="Al menos 8 caracteres" minLength={8} required /><button type="button" className="auth-show-password" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
        <button className="auth-submit" type="submit" disabled={loading}>{loading ? 'Conectando…' : registering ? 'Crear cuenta' : 'Iniciar sesión'}</button>
        {message && <p className="auth-message" role="status">{message}</p>}
      </form>
      <p className="auth-switch">{registering ? '¿Ya tienes cuenta?' : '¿Todavía no tienes cuenta?'} <Link to={registering ? '/iniciar-sesion' : '/registro'}>{registering ? 'Inicia sesión' : 'Regístrate'}</Link></p>
    </div>
    <aside className="auth-aside"><div><span>VIVE ALGO NUEVO</span><h2>Las mejores historias empiezan con un plan.</h2><p>Encuentra conciertos, cultura, deporte y experiencias cerca de ti.</p></div></aside>
  </main>;
}
