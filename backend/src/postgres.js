import pg from 'pg';

export function connectionOptions(url) {
  const connection = new URL(url);
  connection.searchParams.set('sslmode', 'verify-full');
  return {
    connectionString: connection.href,
    max: 4,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 12000,
    allowExitOnIdle: true,
    types: {
      getTypeParser(oid, format) {
        if (oid === 1700 || oid === 20) return Number;
        if (oid === 1082) return (date) => date;
        return pg.types.getTypeParser(oid, format);
      },
    },
  };
}

// Translate only the SQL templates used by this API. All values remain bound parameters.
export function postgresStatement(template) {
  let index = 0;
  let sql = template.trim()
    .replace(/\bAS (\w*[A-Z]\w*)\b/g, 'AS "$1"')
    .replace(/DATE_FORMAT\(([\w.]+),\s*'%Y-%m-%d'\)/g, "to_char($1,'YYYY-MM-DD')")
    .replace(/TIME_FORMAT\(([\w.]+),\s*'%H:%i'\)/g, "to_char($1,'HH24:MI')")
    .replaceAll('JSON_ARRAYAGG(', 'json_agg(')
    .replaceAll(' IN (?)', ' = ANY(?)')
    .replace(/\?/g, () => '$' + ++index);
  if (sql.startsWith('INSERT IGNORE INTO ')) {
    sql = sql.replace('INSERT IGNORE', 'INSERT') + ' ON CONFLICT DO NOTHING';
  }
  if (sql.includes('ON DUPLICATE KEY UPDATE')) {
    const key = sql.startsWith('INSERT INTO category_pages ') ? 'category_id' : 'setting_key';
    sql = sql.replace('ON DUPLICATE KEY UPDATE', 'ON CONFLICT (' + key + ') DO UPDATE SET')
      .replace(/VALUES\((\w+)\)/g, 'EXCLUDED.$1');
  }
  if (/^INSERT INTO (users|images|events|football_matches|categories|contact_requests|event_inquiries|event_submissions|orders|order_items)\b/.test(sql)) {
    sql += ' RETURNING id';
  }
  return sql;
}

function queries(client) {
  async function execute(template, values = []) {
    try {
      const result = await client.query(postgresStatement(template), values);
      if (result.command === 'SELECT') return [result.rows];
      return [{ insertId: result.rows[0]?.id, affectedRows: result.rowCount }];
    } catch (error) {
      if (error.code === '23505') error.code = 'ER_DUP_ENTRY';
      if (error.code === '23503') error.code = 'ER_NO_REFERENCED_ROW_2';
      if (['22P02', '22003', '22007', '22008', '22001'].includes(error.code)) {
        throw Object.assign(new Error('Revisa los datos de la solicitud.'), { status: 400 });
      }
      throw error;
    }
  }
  return { execute, query: execute };
}

export function createPostgresPool(url) {
  const pool = new pg.Pool(connectionOptions(url));
  pool.on('error', (error) => console.error('PostgreSQL', error.code));
  return {
    ...queries(pool),
    end: () => pool.end(),
    async getConnection() {
      const client = await pool.connect();
      return {
        ...queries(client),
        beginTransaction: () => client.query('BEGIN'),
        commit: () => client.query('COMMIT'),
        rollback: () => client.query('ROLLBACK'),
        ping: () => client.query('SELECT 1'),
        release: () => client.release(),
      };
    },
  };
}
