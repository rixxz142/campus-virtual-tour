// Empty in development: requests go to /api and Vite forwards them to the API.
// Set VITE_API_BASE in .env when the API runs on another address (e.g. after deploy).
const API = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');

import { withAssetPaths } from './asset.js';

// Loads the whole tour (campus, floors, locations, POIs) from the API, which reads PostgreSQL.
// The timeout is long because a free host may need up to a minute to wake the API.
export async function fetchTour() {
  const res = await fetch(`${API}/api/tour`, { signal: AbortSignal.timeout(90_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return withAssetPaths(await res.json());
}

export async function fetchGuideStatus() {
  try {
    const res = await fetch(`${API}/api/guide/status`, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error();
    return await res.json();
  } catch {
    return { mode: 'offline' };
  }
}

export async function askGuide({ locationId, message, history }) {
  const res = await fetch(`${API}/api/guide/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ locationId, message, history }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return res.json();
}
