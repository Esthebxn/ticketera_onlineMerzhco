export const localPanelAccess = import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

export function getPanelToken() {
  if (localPanelAccess) return null;
  return window.sessionStorage.getItem('merz-panel-token')
    || window.localStorage.getItem('merz-auth-token');
}

export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = options.token === undefined ? getPanelToken() : options.token;
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  const response = await fetch(path, { ...options, headers });
  const pageEvent = path.startsWith('/api/admin/page-events');
  if (response.ok && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(options.method)
    && (pageEvent || /^\/api\/(events|event-submissions|football|categories|category-pages|images)(\/|$)/.test(path))
    && typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel(pageEvent ? 'merz-page-events' : 'merz-catalog');
    channel.postMessage('refresh');
    channel.close();
  }
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    const error = new Error(data?.error || 'No se pudo completar la solicitud.');
    error.status = response.status;
    throw error;
  }
  return data;
}
