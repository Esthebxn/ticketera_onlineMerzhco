import { pool, usePostgres } from './db.js';
import { ensureSocialAccounts } from './socialAccounts.js';

try {
  await ensureSocialAccounts(pool, usePostgres);
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM social_identities');
  console.log(usePostgres ? 'PostgreSQL' : 'MariaDB', 'social_identities OK', total);
} catch (error) {
  console.error('No se pudo preparar el registro social.', error.code || error.name);
  process.exitCode = 1;
} finally {
  await pool.end();
}
