import { createHash, createHmac, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { createSocialAccount, linkGoogleAccount, socialAccount } from './socialAccounts.js';

const facebookVersion = 'v27.0';
const providers = {
  google: {
    id: 'GOOGLE_CLIENT_ID', secret: 'GOOGLE_CLIENT_SECRET', scope: 'openid email profile',
    authorization: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    user: 'https://openidconnect.googleapis.com/v1/userinfo',
  },
  facebook: {
    id: 'FACEBOOK_APP_ID', secret: 'FACEBOOK_APP_SECRET', scope: 'public_profile,email',
    authorization: 'https://www.facebook.com/' + facebookVersion + '/dialog/oauth',
    token: 'https://graph.facebook.com/' + facebookVersion + '/oauth/access_token',
    user: 'https://graph.facebook.com/' + facebookVersion + '/me?fields=id,name,email',
  },
};
const expired = 'El acceso venció o se inició en otra pestaña. Vuelve a intentarlo.';
const unavailable = 'Este método todavía no está disponible. Puedes continuar con tu correo.';

function getConfig(provider, env) {
  if (!Object.hasOwn(providers, provider)) return null;
  const item = providers[provider];
  const id = env[item.id]?.trim();
  const secret = env[item.secret]?.trim();
  if (!id || !secret) return null;
  return { ...item, id, secret };
}

function siteOrigin(env) {
  const value = env.AUTH_ORIGIN || (env.VERCEL ? 'https://merz-publicidad.vercel.app' : 'http://localhost:5173');
  const url = new URL(value);
  if (url.protocol !== 'https:' && (env.VERCEL || url.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(url.hostname))) {
    throw new Error('AUTH_ORIGIN debe usar HTTPS fuera de localhost.');
  }
  return url.origin;
}

async function requestJson(fetcher, url, init) {
  const response = await fetcher(url, { ...init, signal: AbortSignal.timeout(8500), redirect: 'error' });
  if (!response.ok) throw new Error('provider');
  return response.json();
}

// Exchange the single-use code here, never accept an ID or an email from the client.
async function profileFor(fetcher, provider, config, redirect, code, verifier) {
  const body = new URLSearchParams({
    client_id: config.id, client_secret: config.secret, grant_type: 'authorization_code',
    redirect_uri: redirect, code,
  });
  if (provider === 'google') body.set('code_verifier', verifier);
  const tokens = await requestJson(fetcher, config.token, { method: 'POST', body });
  if (typeof tokens.access_token !== 'string' || !tokens.access_token) throw new Error('token');
  const url = new URL(config.user);
  if (provider === 'facebook') {
    url.searchParams.set('appsecret_proof', createHmac('sha256', config.secret).update(tokens.access_token).digest('hex'));
  }
  const user = await requestJson(fetcher, url, { headers: { Authorization: 'Bearer ' + tokens.access_token } });
  const subject = provider === 'google' ? user.sub : user.id;
  if (typeof subject !== 'string' || !/^[a-zA-Z0-9._-]{1,255}$/.test(subject)) throw new Error('subject');
  const email = provider === 'google' && user.email_verified !== true ? '' : String(user.email || '').trim().toLowerCase();
  const name = Array.from(String(user.name || '').trim() || 'Usuario de Merz').slice(0, 120).join('');
  return { subject, email, name };
}

export function installSocialAuth(app, { pool, issueToken, publicUser, limiter, env = process.env, fetcher = fetch }) {
  const origin = siteOrigin(env);
  const secure = origin.startsWith('https:');
  const cookieOptions = { httpOnly: true, secure, sameSite: 'lax', path: '/' };
  const cookieName = (secure ? '__Host-' : '') + 'merz-social';
  const key = createHmac('sha256', env.JWT_SECRET).update('merz.social.flow.v1').digest();
  const callback = (provider) => origin + '/auth/' + provider + '/callback';
  app.use('/api/auth/social', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.get('/api/auth/social/providers', (_req, res) => {
    res.json({ google: Boolean(getConfig('google', env)), facebook: Boolean(getConfig('facebook', env)) });
  });
  function validate(req, res, next) {
    if (!req.is('application/json') || req.get('origin') !== origin) {
      return res.status(403).json({ error: 'Abre el sitio oficial de Merz para continuar.' });
    }
    const config = getConfig(req.params.provider, env);
    if (!config) return res.status(503).json({ error: unavailable });
    res.locals.config = config;
    next();
  }
  app.post('/api/auth/social/:provider/start', limiter, validate, (req, res) => {
    const { provider } = req.params;
    const { mode, accepted } = req.body || {};
    if (!['login', 'register'].includes(mode) || (mode === 'register' && accepted !== true)) {
      return res.status(400).json({ error: 'Acepta los términos y la política de privacidad para registrarte.' });
    }
    const config = res.locals.config;
    const state = randomBytes(32).toString('base64url');
    const verifier = randomBytes(48).toString('base64url');
    const flow = jwt.sign({ provider, mode, state, verifier }, key, { expiresIn: '10m', audience: origin });
    res.cookie(cookieName, flow, { ...cookieOptions, maxAge: 600000 });
    const url = new URL(config.authorization);
    url.search = new URLSearchParams({ response_type: 'code', client_id: config.id, redirect_uri: callback(provider), scope: config.scope, state });
    if (provider === 'google') {
      url.searchParams.set('code_challenge', createHash('sha256').update(verifier).digest('base64url'));
      url.searchParams.set('code_challenge_method', 'S256');
      url.searchParams.set('prompt', 'select_account');
    }
    res.json({ url: url.href });
  });
  function verifyFlow(req, res, next) {
    const cookie = req.get('cookie')?.split(/;\s*/).find((part) => part.startsWith(cookieName + '='));
    let flow;
    try {
      flow = jwt.verify(cookie?.slice(cookieName.length + 1), key, { algorithms: ['HS256'], audience: origin });
    } catch {
      return res.status(400).json({ error: expired });
    }
    if (flow.provider !== req.params.provider || flow.state !== req.body?.state) {
      return res.status(400).json({ error: expired });
    }
    res.locals.flow = flow;
    next();
  }
  app.post('/api/auth/social/:provider/finish', limiter, validate, verifyFlow, async (req, res) => {
    const { provider } = req.params;
    const { flow } = res.locals;
    if (!flow.verifier) return res.status(400).json({ error: expired });
    const { code } = req.body;
    if (!code || typeof code !== 'string' || code.length > 4096) {
      res.clearCookie(cookieName, cookieOptions);
      return res.status(400).json({ error: 'Se canceló el acceso. Puedes volver a intentarlo.' });
    }
    let profile;
    try {
      profile = await profileFor(fetcher, provider, res.locals.config, callback(provider), code, flow.verifier);
    } catch {
      res.clearCookie(cookieName, cookieOptions);
      return res.status(502).json({ error: 'No se pudo verificar tu cuenta. Inténtalo otra vez o usa tu correo.' });
    }
    const { user, action, userId } = await socialAccount(pool, provider, profile, flow.mode === 'register');
    if (action) {
      // Bind the verified profile to this browser while the user confirms the first sign-in.
      const state = randomBytes(32).toString('base64url');
      const pending = jwt.sign({ provider, action, userId, profile, state }, key, { expiresIn: '10m', audience: origin });
      res.cookie(cookieName, pending, { ...cookieOptions, maxAge: 600000 });
      return res.json({ action, state, email: profile.email });
    }
    res.clearCookie(cookieName, cookieOptions);
    res.json({ token: issueToken(user), user: publicUser(user) });
  });
  app.post('/api/auth/social/:provider/confirm', limiter, validate, verifyFlow, async (req, res) => {
    const { provider, action, userId, profile } = res.locals.flow;
    if (provider !== 'google' || !profile || !['register', 'link'].includes(action)) {
      return res.status(400).json({ error: expired });
    }
    if (req.body.accepted !== true) return res.status(400).json({ error: 'Confirma para continuar.' });
    const user = action === 'link'
      ? await linkGoogleAccount(pool, userId, profile, req.body.password)
      : await createSocialAccount(pool, provider, profile);
    res.clearCookie(cookieName, cookieOptions);
    res.json({ token: issueToken(user), user: publicUser(user) });
  });
}
