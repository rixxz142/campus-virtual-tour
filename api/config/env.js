// Loads api/.env, so a plain `node server.js` from the api folder works the same as
// `npm run dev`. Variables already set in the environment win over the file.
try {
  process.loadEnvFile(new URL('../.env', import.meta.url));
} catch {
  // no api/.env: rely on the real environment variables (e.g. on a server)
}
