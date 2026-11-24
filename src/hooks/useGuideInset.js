import { useEffect, useState } from 'react';

// Width covered by the guide panel on wide screens (matches --guide-w + gaps in app.css).
export function useGuideInset(open) {
  const calc = () => (window.innerWidth > 1100 ? 392 : window.innerWidth > 860 ? 352 : 0);
  const [inset, setInset] = useState(calc);
  useEffect(() => {
    const on = () => setInset(calc());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return open ? inset : 0;
}
