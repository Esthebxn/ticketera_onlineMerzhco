import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import express from 'express';
import { installSocialAuth } from '../src/socialAuth.js';
import { ensureSocialAccounts } from '../src/socialAccounts.js';

const origin = 'https://site.example';
async function setup(t) {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE users (
    id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE, password_hash TEXT,
    role TEXT DEFAULT 'user', created_at TEXT DEFAULT CURRENT_TIMESTAMP)`);
  const pool = {
    query: (sql) => db.exec(sql),
    execute(sql, args) {
      const statement = db.prepare(sql);
      return /^SELECT/.test(sql) ? [statement.all(...args)] : [{ insertId: statement.run(...args).lastInsertRowid }];
    },
    getConnection: () => pool,
    beginTransaction: () => db.exec('BEGIN'),
    commit: () => db.exec('COMMIT'),
    rollback: () => db.exec('ROLLBACK'),
    release() {},
  };
  await ensureSocialAccounts(pool, true);
  const app = express();
  app.use(express.json());
  const profile = { sub: 'google-123', email: 'test@example.org', name: 'Test', email_verified: true };
  installSocialAuth(app, {
    pool, limiter: (_req, _res, next) => next(),
    env: { AUTH_ORIGIN: origin, JWT_SECRET: 'local-test-key', GOOGLE_CLIENT_ID: 'client', GOOGLE_CLIENT_SECRET: 'test' },
    issueToken: (user) => 'session-' + user.id,
    publicUser: ({ id, role, email }) => ({ id, role, email }),
    fetcher: async (url, options) => {
      if (url === 'https://oauth2.googleapis.com/token') {
        assert.equal(options.body.get('redirect_uri'), origin + '/auth/google/callback');
        assert.ok(options.body.has('code_verifier'));
        return Response.json({ access_token: 'from-google' });
      }
      assert.equal(url.href, 'https://openidconnect.googleapis.com/v1/userinfo');
      assert.equal(options.headers.Authorization, 'Bearer from-google');
      return Response.json(profile);
    },
  });
  app.use((error, _req, res, _next) => res.status(error.status || 500).json({ error: error.message }));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.close(); db.close(); });
  let cookie = '';
  async function post(path, body, from = origin) {
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/auth/social/google/' + path, {
      method: 'POST', headers: { origin: from, cookie, 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    const header = res.headers.get('set-cookie');
    if (header) cookie = header.split(';')[0];
    return { status: res.status, data: await res.json(), header };
  }
  async function start(mode = 'login') {
    const { data, header } = await post('start', { mode, accepted: mode === 'register' });
    const url = new URL(data.url);
    assert.equal(url.origin, 'https://accounts.google.com');
    assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
    assert.match(header, /HttpOnly; Secure; SameSite=Lax/);
    return { state: url.searchParams.get('state'), code: 'code' };
  }
  return { db, profile, post, start };
}

test('Google permite crear la cuenta desde el primer ingreso y volver sin duplicarla', async (t) => {
  const { db, start, post } = await setup(t);
  const flow = await start();
  assert.equal((await post('confirm', { ...flow, accepted: true })).status, 400);
  const { data } = await post('finish', flow);
  assert.equal(data.action, 'register');
  assert.equal(data.token, undefined);
  assert.equal((await post('confirm', { state: data.state })).status, 400);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users').get().n, 0);
  const confirmation = { state: data.state, accepted: true, email: 'ignored@example.org', role: 'admin' };
  const first = await post('confirm', confirmation);
  assert.deepEqual(first.data.user, { id: 1, email: 'test@example.org', role: 'user' });
  assert.equal((await post('confirm', confirmation)).status, 400);
  assert.equal((await post('finish', await start())).data.token, 'session-1');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users').get().n, 1);
});

test('Google respeta el consentimiento y rechaza origen, estado o correo inválidos', async (t) => {
  const { start, post, profile } = await setup(t);
  assert.equal((await post('start', { mode: 'login' }, 'https://other.example')).status, 403);
  assert.equal((await post('start', { mode: 'register' })).status, 400);
  const flow = await start('register');
  assert.equal((await post('finish', { ...flow, state: 'invalid' })).status, 400);
  profile.email_verified = false;
  assert.equal((await post('finish', flow)).status, 422);
  profile.email_verified = true;
  assert.equal((await post('finish', await start('register'))).data.token, 'session-1');
});

test('la vinculación de Google requiere la contraseña de Merz y excluye administradores', async (t) => {
  const { db, post, start, profile } = await setup(t);
  db.prepare('INSERT INTO users (email,password_hash) VALUES (?,?)').run(profile.email, await bcrypt.hash('test-password', 4));
  const { data } = await post('finish', await start());
  assert.equal(data.action, 'link');
  assert.equal((await post('confirm', { ...data, accepted: true, password: 'incorrect' })).status, 401);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM social_identities').get().n, 0);
  assert.equal((await post('confirm', { ...data, accepted: true, password: 'test-password' })).data.token, 'session-1');
  assert.equal((await post('finish', await start())).data.token, 'session-1');
  profile.sub = 'another';
  profile.email = 'admin@example.org';
  db.prepare("INSERT INTO users (email,role) VALUES (?, 'admin')").run(profile.email);
  assert.equal((await post('finish', await start())).status, 409);
});
