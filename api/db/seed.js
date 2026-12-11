// Fills a NEW database with the initial campus data (api/db/seed.sql).
// Run api/db/schema.sql first. Refuses when the tables already hold data, because
// seed.sql replaces everything; pass --force to reset to the initial data on purpose.
import '../config/env.js';
import { readFileSync } from 'node:fs';
import { getPool } from '../config/database.js';
import { explainDbError } from '../config/dbError.js';

const pool = getPool();
if (!pool) {
  console.error('Fill DB_DATABASE (and DB_PASSWORD) in api/.env first.');
  process.exit(1);
}

const force = process.argv.includes('--force');
const sql = readFileSync(new URL('./seed.sql', import.meta.url), 'utf8');

try {
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM locations');
  if (rows[0].n > 0 && !force) {
    console.error(`The database already has ${rows[0].n} locations; nothing changed.`);
    console.error('To throw away your edits and reload the initial data: npm --prefix api run db:seed -- --force');
    process.exitCode = 1;
  } else {
    await pool.query(sql);
    const count = async (t) => (await pool.query(`SELECT count(*)::int AS n FROM ${t}`)).rows[0].n;
    console.log(`Seeded ${await count('floors')} floors, ${await count('locations')} locations, ${await count('pois')} POIs, ${await count('campus_knowledge')} knowledge rows.`);
  }
} catch (err) {
  console.error('Seed failed:', explainDbError(err) || err.message || err.code);
  process.exitCode = 1;
} finally {
  await pool.end();
}
