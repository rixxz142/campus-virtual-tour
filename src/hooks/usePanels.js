import { useCallback, useState } from 'react';

// Which side panels are open on wide screens, remembered in this browser.
// Smaller laptops and tablets start with the plan folded away so the room has space.
export function usePanels() {
  const [panels, setPanels] = useState(() => {
    const fallback = { plan: window.innerWidth >= 1200, guide: true };
    try { return { ...fallback, ...JSON.parse(localStorage.getItem('tour-panels') || '{}') }; } catch { return fallback; }
  });
  const toggle = useCallback((key) => {
    setPanels((p) => {
      const next = { ...p, [key]: !p[key] };
      try { localStorage.setItem('tour-panels', JSON.stringify(next)); } catch { /* storage off */ }
      return next;
    });
  }, []);
  return [panels, toggle];
}
