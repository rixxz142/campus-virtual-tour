import { FLOOR_COPY } from '../constants/floors.js';
import { asset } from '../utils/asset.js';

export default function Intro({ tour, loadError, onRetry, onStart }) {
  const floors = tour ? [...tour.floors].sort((a, b) => b.sortOrder - a.sortOrder) : [];
  const count = (fid) => tour.locations.filter((l) => l.floorId === fid).length;
  const total = tour?.locations.length ?? 14;

  return (
    <main className="intro">
      <img className="intro-photo" src={asset('/media/hero.jpg')} alt="" aria-hidden="true" />
      <div className="intro-shade" aria-hidden="true" />

      <div className="intro-wrap">
        <header className="intro-brand" data-enter>
          <img className="mark" src={asset('/logos/binus-icon.png')} alt="" width="60" height="36" />
          <span>BINUS University <b>@Bandung</b></span>
        </header>

        <section className="intro-copy">
          <p className="eyebrow" data-enter style={{ '--d': '60ms' }}>Tur virtual 360° · Kampus Paskal</p>
          <h1 data-enter style={{ '--d': '120ms' }}>
            Kenali kampus BINUS Bandung sebelum kamu datang.
          </h1>
          <p className="lede" data-enter style={{ '--d': '200ms' }}>
            Semi Basement, Lantai 1, dan Lantai 4 di Mall Paskal 23, direkam penuh 360°. Seret untuk melihat
            sekeliling, klik penanda untuk berjalan. Bina, peri pemandu kecil, terbang menemanimu dan
            menjelaskan isi setiap ruangan.
          </p>
          <div className="intro-actions" data-enter style={{ '--d': '280ms' }}>
            <button type="button" className="btn btn-primary" onClick={() => onStart('L11')} disabled={!tour}>
              Mulai tur dari Lantai 1
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => onStart('LB')} disabled={!tour}>
              Mulai dari parkir basement
            </button>
          </div>
          {loadError && (
            <p className="intro-error" role="alert">
              Data tur belum bisa dimuat. Server mungkin sedang bangun, tunggu sebentar lalu coba lagi.{' '}
              <button type="button" onClick={onRetry}>Coba lagi</button>
            </p>
          )}
          <dl className="facts" data-enter style={{ '--d': '340ms' }}>
            <div><dt>{tour?.floors.length ?? 3}</dt><dd>lantai</dd></div>
            <div><dt>{total}</dt><dd>titik foto</dd></div>
            <div><dt>{tour?.pois.length ?? 21}</dt><dd>penanda info</dd></div>
          </dl>
        </section>

        <section className="intro-floors" aria-label="Pilih lantai">
          {floors.map((f, i) => (
            <button
              key={f.id}
              type="button"
              className="floor-card"
              onClick={() => onStart(f.entryLocation)}
              data-enter
              style={{ '--d': `${420 + i * 90}ms` }}
            >
              <span className="floor-card-img"><img src={FLOOR_COPY[f.id]?.img} alt="" /></span>
              <span className="floor-card-code">{f.code}</span>
              <span className="floor-card-text">
                <strong>{f.name}</strong>
                <span>{FLOOR_COPY[f.id]?.from} · {count(f.id)} titik</span>
              </span>
            </button>
          ))}
        </section>
      </div>
    </main>
  );
}
