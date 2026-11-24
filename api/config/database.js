import pg from 'pg';

// All campus data lives in PostgreSQL. Connection settings come from api/.env
// (DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_DATABASE, or one DATABASE_URL).
let pool = null;

function settings() {
  if (process.env.DATABASE_URL) return { connectionString: process.env.DATABASE_URL };
  if (!process.env.DB_DATABASE) return null;
  return {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || undefined,
    database: process.env.DB_DATABASE,
  };
}

export function getPool() {
  const config = settings();
  if (!config) return null;
  if (!pool) {
    pool = new pg.Pool({ ...config, max: 5 });
    pool.on('error', (err) => console.error('[db] idle client error', err.message));
  }
  return pool;
}

export async function query(text, params = []) {
  const p = getPool();
  if (!p) throw new Error('Database not configured (set DB_DATABASE in api/.env)');
  return p.query(text, params);
}
