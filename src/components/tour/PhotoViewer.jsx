import { useEffect, useState } from 'react';
import Hotspot from './Hotspot.jsx';

// Flat (non-360) photo point, e.g. L.B. Hotspots use the same u/v fractions,
// read as positions on the photo itself.
export default function PhotoViewer({ location, pois, onNavigate }) {
  const [openInfo, setOpenInfo] = useState(null);
  const [shown, setShown] = useState(false);
  const poiById = Object.fromEntries((pois || []).map((p) => [p.id, p]));

  useEffect(() => {
    setShown(false);
    setOpenInfo(null);
  }, [location.id]);

  return (
    <div className="photo-view" aria-label={`Foto ${location.name}`}>
      <div className="photo-inner">
        <img
          src={location.media.src}
          alt={location.summary}
          onLoad={() => setShown(true)}
          className={shown ? 'is-shown' : ''}
          draggable="false"
        />
        {location.hotspots.map((hs, i) => (
          <Hotspot
            key={`${location.id}-${i}`}
            hotspot={hs}
            poi={hs.poi ? poiById[hs.poi] : null}
            open={openInfo === i}
            onToggle={() => setOpenInfo(openInfo === i ? null : i)}
            onNavigate={onNavigate}
            style={{ left: `${hs.u * 100}%`, top: `${hs.v * 100}%` }}
          />
        ))}
      </div>
    </div>
  );
}
