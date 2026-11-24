// Turns a PostgreSQL connection error into one plain sentence with the fix.
export function explainDbError(err) {
  const where = `${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || 5432}`;
  switch (err?.code) {
    case 'ECONNREFUSED':
      return `PostgreSQL is not running on ${where}. Start it with pg_ctl (see README, "Configure PostgreSQL").`;
    case '28P01':
      return 'PostgreSQL rejected the password: check DB_PASSWORD in api/.env.';
    case '3D000':
      return `Database "${process.env.DB_DATABASE}" does not exist: check DB_DATABASE in api/.env.`;
    case '42P01':
      return 'The tables are missing: run api/db/schema.sql, then npm --prefix api run db:seed.';
    default:
      return null;
  }
}
