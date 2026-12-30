import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';

export async function ensureSocialAccounts(db, postgres) {
  // The FK must match the existing users.id in each database.
  await db.query(`CREATE TABLE IF NOT EXISTS social_identities (
    provider VARCHAR(12) NOT NULL,
    subject VARCHAR(255) ${postgres ? '' : 'CHARACTER SET ascii COLLATE ascii_bin'} NOT NULL,
    user_id ${postgres ? 'INTEGER' : 'BIGINT UNSIGNED'} NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (provider,subject),
    UNIQUE (user_id,provider),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`);
}

const conflict = () => Object.assign(new Error('Ya hay una cuenta con este correo. Inicia sesión con el método que usaste al crearla.'), { status: 409 });
const find = `SELECT u.id,u.name,u.email,u.role,u.created_at FROM social_identities s
  JOIN users u ON u.id=s.user_id WHERE s.provider=? AND s.subject=? LIMIT 1`;

// Never use the provider email alone to authenticate or link an existing account.
export async function socialAccount(db, provider, profile, register) {
  const { subject, email } = profile;
  const [[existing]] = await db.execute(find, [provider, subject]);
  if (existing) return { user: existing };
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw Object.assign(new Error('Necesitamos tu correo. Autoriza el acceso a tu correo o regístrate con una contraseña.'), { status: 422 });
  }
  if (provider === 'google') {
    const [[account]] = await db.execute('SELECT id,role FROM users WHERE email=? LIMIT 1', [email]);
    if (account) {
      if (account.role !== 'user') throw conflict();
      return { action: 'link', userId: account.id };
    }
    if (!register) return { action: 'register' };
  } else if (!register) {
    throw Object.assign(new Error('Aún no has registrado esta cuenta. Pulsa «Regístrate» para crearla.'), { status: 403 });
  }
  return { user: await createSocialAccount(db, provider, profile) };
}

export async function linkGoogleAccount(db, userId, profile, password) {
  const [[account]] = await db.execute(
    "SELECT id,name,email,role,created_at,password_hash FROM users WHERE id=? AND email=? AND role='user' LIMIT 1",
    [userId, profile.email]);
  if (!account || typeof password !== 'string' || !password || password.length > 72 ||
    !await bcrypt.compare(password, account.password_hash)) {
    throw Object.assign(new Error('La contraseña de Merz es incorrecta.'), { status: 401 });
  }
  try {
    await db.execute('INSERT INTO social_identities (provider,subject,user_id) VALUES (?,?,?)',
      ['google', profile.subject, userId]);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') throw conflict();
    throw error;
  }
  return account;
}

export async function createSocialAccount(db, provider, { subject, email, name }) {
  // Password-only login must never accept a known placeholder for a social account.
  const passwordHash = await bcrypt.hash(randomBytes(32).toString('base64url'), 12);
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.execute('INSERT INTO users (name,email,password_hash) VALUES (?,?,?)',
      [name, email, passwordHash]);
    await conn.execute('INSERT INTO social_identities (provider,subject,user_id) VALUES (?,?,?)',
      [provider, subject, result.insertId]);
    await conn.commit();
    return { id: result.insertId, name, email, role: 'user' };
  } catch (error) {
    await conn.rollback();
    if (error.code !== 'ER_DUP_ENTRY') throw error;
    // Two tabs may have completed the same registration at once.
    const [[sameIdentity]] = await conn.execute(find, [provider, subject]);
    if (sameIdentity) return sameIdentity;
    throw conflict();
  } finally { conn.release(); }
}
