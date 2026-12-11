// Applies one SQL file from api/db/migrations/ to the existing database, without
// touching the rest of the data (unlike seed.js, which replaces everything).
// Usage: npm --prefix api run db:migrate -- 2026-12-09-revisi-lantai-4.sql
import '../config/env.js';
import { readFileSync } from 'node:fs';
import { getPool } from '../config/database.js';
import { explainDbError } from '../config/dbError.js';

const name = process.argv[2];
if (!name || !/^[\w.-]+\.sql$/.test(name)) {
  console.error('Give the migration file name, e.g. npm --prefix api run db:migrate -- 2026-12-09-revisi-lantai-4.sql');
  process.exit(1);
}

const pool = getPool();
if (!pool) {
  console.error('Fill DB_DATABASE (and DB_PASSWORD) in api/.env first.');
  process.exit(1);
}

try {
  await pool.query(readFileSync(new URL(`./migrations/${name}`, import.meta.url), 'utf8'));
  const count = async (t) => (await pool.query(`SELECT count(*)::int AS n FROM ${t}`)).rows[0].n;
  console.log(`Applied ${name}. Now ${await count('locations')} locations, ${await count('pois')} POIs, ${await count('campus_knowledge')} knowledge rows.`);
} catch (err) {
  console.error('Migration failed:', explainDbError(err) || err.message || err.code);
  process.exitCode = 1;
} finally {
  await pool.end();
}
