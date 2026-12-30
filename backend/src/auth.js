import jwt from 'jsonwebtoken';
import 'dotenv/config';
import { pool } from './db.js';

const isLoopback = (address) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address);

export async function requireAuth(req, res, next) {
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token && !process.env.VERCEL && process.env.NODE_ENV === 'development' && isLoopback(req.socket.remoteAddress)) {
    const [admins] = await pool.execute('SELECT id,email,role FROM users WHERE role=? ORDER BY id LIMIT 1', ['admin']);
    if (!admins[0]) return res.status(503).json({ error: 'Crea una cuenta administradora para usar el panel local.' });
    req.user = { sub: String(admins[0].id), email: admins[0].email, role: admins[0].role };
    return next();
  }

  return requireRegistered(req, res, next);
}

export async function requireRegistered(req, res, next) {
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Inicia sesión para continuar.' });
  let session;
  try {
    session = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'La sesión venció. Inicia sesión nuevamente.' });
  }
  const [users] = await pool.execute('SELECT id,email,role FROM users WHERE id=? LIMIT 1', [session.sub]);
  if (!users[0]) return res.status(401).json({ error: 'La cuenta de esta sesión ya no está disponible.' });
  req.user = { sub: String(users[0].id), email: users[0].email, role: users[0].role };
  return next();
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Esta acción requiere una cuenta administradora.' });
  next();
}
