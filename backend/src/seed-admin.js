import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool } from './db.js';

const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) {
  console.error('Define ADMIN_EMAIL y una ADMIN_PASSWORD de al menos 12 caracteres en backend/.env.');
  process.exitCode = 1;
} else {
  try {
    const [existing] = await pool.execute('SELECT id FROM users WHERE email = ?', [ADMIN_EMAIL.toLowerCase()]);
    if (existing.length) {
      console.log('La cuenta administradora ya existe; no se modificó.');
    } else {
      const hash = await bcrypt.hash(ADMIN_PASSWORD, 12);
      await pool.execute('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,\'admin\')', [ADMIN_NAME || 'Merz Admin', ADMIN_EMAIL.toLowerCase(), hash]);
      console.log('Cuenta administradora creada.');
    }
  } catch (error) {
    console.error(`No se pudo crear el administrador: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
