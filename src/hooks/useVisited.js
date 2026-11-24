import { useEffect, useState } from 'react';

// Points the visitor has opened, kept in this browser only.
export function useVisited(locId) {
  const [visited, setVisited] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem('tour-visited') || '[]')); } catch { return new Set(); }
  });
  useEffect(() => {
    setVisited((v) => {
      if (v.has(locId)) return v;
      const next = new Set(v).add(locId);
      try { localStorage.setItem('tour-visited', JSON.stringify([...next])); } catch { /* storage off */ }
      return next;
    });
  }, [locId]);
  return visited;
}
