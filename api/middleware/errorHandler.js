import { explainDbError } from '../config/dbError.js';

// Last stop for errors thrown in a route. A database that cannot be reached gets one
// readable line and a 503; anything else is logged in full and answered with a 500.
export default function errorHandler(err, _req, res, _next) {
  const dbProblem = explainDbError(err);
  if (dbProblem) {
    console.error(`[db] ${dbProblem}`);
    return res.status(503).json({ error: dbProblem });
  }
  console.error(err);
  res.status(500).json({ error: 'internal error' });
}
