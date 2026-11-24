import { forwardRef } from 'react';
import { IconArrow, IconLift, IconInfo } from '../icons.jsx';

const Hotspot = forwardRef(function Hotspot({ hotspot, poi, open, popup = true, pointed, onToggle, onNavigate, style }, ref) {
  if (hotspot.type === 'nav') {
    return (
      <div ref={ref} className={`hotspot${pointed ? ' is-pointed' : ''}`} style={style}>
        <button
          type="button"
          className={`hs-nav${hotspot.floorChange ? ' is-lift' : ''}`}
          onClick={() => onNavigate(hotspot.target)}
          aria-label={`Pindah ke ${hotspot.label}`}
        >
          <span className="hs-nav-ring" aria-hidden="true">
            {hotspot.floorChange ? <IconLift /> : <IconArrow />}
          </span>
          <span className="hs-label">{hotspot.label}</span>
        </button>
      </div>
    );
  }

  if (!poi) return <div ref={ref} className="hotspot" hidden />;
  return (
    <div ref={ref} className={`hotspot${open ? ' is-open' : ''}${pointed ? ' is-pointed' : ''}`} style={style}>
      <button
        type="button"
        className="hs-info"
        onClick={onToggle}
        aria-expanded={open}
        aria-label={`Info: ${poi.name}`}
      >
        <IconInfo />
        <span className="hs-info-label" aria-hidden="true">{poi.name}</span>
      </button>
      {open && popup && (
        <div className="info-pop" role="dialog" aria-label={poi.name}>
          <span className="info-cat">{poi.category}</span>
          <strong>{poi.name}</strong>
          <p>{poi.description}</p>
        </div>
      )}
    </div>
  );
});

export default Hotspot;
