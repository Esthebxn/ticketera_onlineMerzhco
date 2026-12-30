import mysql from 'mysql2/promise';
import 'dotenv/config';
import { createPostgresPool } from './postgres.js';

export const usePostgres = Boolean(process.env.DATABASE_URL?.startsWith('postgres'));
if (process.env.VERCEL && !usePostgres) throw new Error('Falta la conexión de producción a PostgreSQL.');

export const pool = usePostgres ? createPostgresPool(process.env.DATABASE_URL) : mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'merz_app',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'Merz_anuncios',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  decimalNumbers: true,
});

export async function checkDatabase() {
  const connection = await pool.getConnection();
  try { await connection.ping(); } finally { connection.release(); }
}
