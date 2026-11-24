import { useEffect, useState } from 'react';
import { fetchTour } from './utils/api.js';
import Intro from './pages/Intro.jsx';
import VirtualTour from './pages/VirtualTour.jsx';

export default function App() {
  const [tour, setTour] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [start, setStart] = useState(() => new URLSearchParams(location.search).get('at'));

  const load = () => {
    setLoadError(false);
    fetchTour().then(setTour).catch(() => setLoadError(true));
  };
  useEffect(load, []);

  if (start && tour) {
    return <VirtualTour tour={tour} initialLocation={start} onExit={() => setStart(null)} />;
  }
  return <Intro tour={tour} loadError={loadError} onRetry={load} onStart={setStart} />;
}
