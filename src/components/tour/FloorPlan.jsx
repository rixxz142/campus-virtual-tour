import { useEffect, useRef } from 'react';

// Floor plan with numbered pins. The active pin carries a view cone that turns
// with the panorama (planUp = the u value that faces the top of the plan).
export default function FloorPlan({ floor, locations, activeId, visited, onSelect, headingRef }) {
  const coneRef = useRef(null);
  const active = locations.find((l) => l.id === activeId);

  useEffect(() => {
    if (!headingRef) return;
    headingRef.current = (u, fov) => {
      const el = coneRef.current;
      if (!el || active?.planUp === undefined) return;
      const deg = (u - active.planUp) * 360;
      el.style.transform = `rotate(${deg}deg)`;
      el.style.setProperty('--spread', `${Math.min(80, fov * 0.9)}deg`);
    };
    return () => { headingRef.current = null; };
  }, [headingRef, active]);

  return (
    <figure className="plan">
      <figcaption className="plan-head">
        <span className="plan-title">Denah {floor.name}</span>
      </figcaption>
      <div className="plan-canvas" style={{ aspectRatio: `${floor.planSize[0]} / ${floor.planSize[1]}` }}>
        <img src={floor.plan} alt={`Denah ${floor.name}`} draggable="false" />
        {locations.map((l) => {
          const isActive = l.id === activeId;
          return (
            <button
              key={l.id}
              type="button"
              className={`pin${isActive ? ' is-active' : ''}${visited?.has(l.id) ? ' is-seen' : ''}`}
              style={{ left: `${l.plan.x}%`, top: `${l.plan.y}%` }}
              onClick={() => onSelect(l.id)}
              aria-label={`${l.code} ${l.name}`}
              aria-current={isActive ? 'location' : undefined}
            >
              {isActive && l.planUp !== undefined && <span ref={coneRef} className="pin-cone" aria-hidden="true" />}
              <span className="pin-dot" aria-hidden="true" />
              <span className="pin-code">{l.code.replace(/^L\./, '')}</span>
              <span className="pin-name" aria-hidden="true">{l.name}</span>
            </button>
          );
        })}
      </div>
    </figure>
  );
}
