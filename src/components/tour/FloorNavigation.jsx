export default function FloorNavigation({ floors, activeFloorId, onSelect }) {
  const ordered = [...floors].sort((a, b) => b.sortOrder - a.sortOrder); // top floor first, like a lift panel
  return (
    <nav className="floors" aria-label="Pilih lantai">
      {ordered.map((f) => (
        <button
          key={f.id}
          type="button"
          className={`floor-btn${f.id === activeFloorId ? ' is-active' : ''}`}
          onClick={() => onSelect(f.id)}
          aria-pressed={f.id === activeFloorId}
          aria-label={f.name}
          title={f.name}
        >
          {f.code}
        </button>
      ))}
    </nav>
  );
}
