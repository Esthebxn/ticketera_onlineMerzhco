import { accountSections } from '../accountSections';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';
export function getAuthToken() {
  try {
    return window.localStorage.getItem('merz-auth-token');
  } catch {
    return null;
  }
}

export function clearAccess(token) {
  if (token !== getAuthToken()) return;
  window.localStorage.removeItem('merz-auth-token');
  window.localStorage.removeItem('merz-user');
  window.sessionStorage.removeItem('merz-last-checkout-order');
  window.dispatchEvent(new window.Event('merz-account'));
}

export function onAccountChange(listener) {
  const sync = ({ key }) => {
    if (!key || key === 'merz-user' || key === 'merz-auth-token') listener();
  };
  window.addEventListener('storage', sync);
  window.addEventListener('merz-account', sync);
  return () => {
    window.removeEventListener('storage', sync);
    window.removeEventListener('merz-account', sync);
  };
}

export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = options.token || getAuthToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    if (response.status === 401 && token && !options.signal?.aborted &&
      (path === '/api/auth/me' || path === '/api/auth/me/orders')) clearAccess(token);
    const error = new Error(data?.error || 'No se pudo completar la solicitud.');
    error.status = response.status;
    throw error;
  }
  return data;
}

export function finishAccess({ token, user }) {
  window.localStorage.setItem('merz-auth-token', token);
  window.localStorage.setItem('merz-user', JSON.stringify(user));
  const returnTo = window.sessionStorage.getItem('merz-return-to');
  window.sessionStorage.removeItem('merz-return-to');
  window.sessionStorage.removeItem('merz-social-mode');
  window.sessionStorage.removeItem('merz-last-checkout-order');
  const allowed = ['/carrito', '/checkout', '/crear-evento', '/crear-evento/detalles', ...accountSections.map(({ path }) => path)];
  const destination = allowed.includes(returnTo) ? returnTo : null;
  window.location.replace(destination || (user.role === 'admin' ? '/panel-anuncios/' : '/'));
}
