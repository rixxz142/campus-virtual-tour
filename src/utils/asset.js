// The site may live under a sub-path (GitHub Pages: /campus-virtual-tour/), so every
// file from public/ ("/media/...", "/logos/...") is prefixed with Vite's base URL.
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

export const asset = (path) =>
  typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') ? BASE + path : path;

// Applies asset() to every public-file path inside data from the API (media src, posters, plans).
export function withAssetPaths(value) {
  if (typeof value === 'string') return /^\/(media|logos)\//.test(value) ? asset(value) : value;
  if (Array.isArray(value)) return value.map(withAssetPaths);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, withAssetPaths(v)]));
  }
  return value;
}
