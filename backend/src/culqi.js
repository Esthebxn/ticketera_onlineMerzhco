const apiBase = 'https://api.culqi.com/v2';

export const culqiPublicKey = process.env.CULQI_PUBLIC_KEY || '';
const culqiSecretKey = process.env.CULQI_SECRET_KEY || '';
export const culqiReady = /^pk_(test|live)_[A-Za-z0-9]{16,80}$/.test(culqiPublicKey)
  && /^sk_(test|live)_[A-Za-z0-9]{16,80}$/.test(culqiSecretKey)
  && culqiPublicKey.split('_')[1] === culqiSecretKey.split('_')[1];

export async function culqiRequest(path, { method = 'GET', body } = {}) {
  if (!culqiReady) throw Object.assign(new Error('Culqi aún no está configurado.'), { status: 503 });
  const response = await fetch(`${apiBase}${path}`, {
    method,
    headers: { Authorization: `Bearer ${culqiSecretKey}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = result?.user_message || result?.merchant_message || result?.message;
    const error = new Error(typeof detail === 'string' ? detail : 'Culqi no pudo procesar la solicitud.');
    error.status = response.status >= 500 ? 502 : 400;
    throw error;
  }
  return { result, status: response.status };
}

export function culqiAmount(total) {
  return Math.round(Number(total) * 100);
}

export function parseBuyer(value) {
  const firstName = String(value?.firstName || '').trim();
  const lastName = String(value?.lastName || '').trim();
  const phone = String(value?.phone || '').replace(/[\s()-]/g, '');
  if (!firstName || firstName.length > 80 || !lastName || lastName.length > 80 || !/^\+?\d{9,15}$/.test(phone)) {
    throw Object.assign(new Error('Ingresa nombres, apellidos y un celular válido.'), { status: 400 });
  }
  return { firstName, lastName, phone };
}
