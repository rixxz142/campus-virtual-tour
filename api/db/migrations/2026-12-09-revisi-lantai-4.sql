-- Revisi titik Lantai 4 (9 Des 2026)
-- 1. Tribun Tangga (L47): hanya "Turun ke aula" (Lounge kaca & Koridor ruang rapat disembunyikan)
-- 2. Koridor Ruang Rapat (L42): Tribun tangga dihapus, Lounge kaca dipindah ke dekat posisi Tribun tangga
-- 3. Isi Ruang Layanan (L48, L49) dihapus; ruangan cukup dijelaskan lewat titik info.
--    Titik "Ruang BINUSIAN VALUES" di Atrium Barat diganti LKC (perpustakaan).
-- 4. "Ruang layanan" sebenarnya Ruang Tim Marketing BINUS.
-- Jalankan sekali pada database yang sudah ada:  npm --prefix api run db:migrate -- 2026-12-09-revisi-lantai-4.sql
-- (atau buka file ini di pgAdmin > Query Tool > Execute)
BEGIN;

UPDATE locations SET hotspots = '[{"type":"nav","target":"L411","label":"Turun ke aula","u":0.47,"v":0.64},{"type":"info","poi":"l47-letters","u":0.04,"v":0.48}]'::jsonb
WHERE id = 'L47';

UPDATE locations SET hotspots = '[{"type":"nav","target":"L410","label":"Lounge kaca","u":0.09,"v":0.57},{"type":"info","poi":"l42-showroom","u":0.43,"v":0.52},{"type":"info","poi":"l42-meeting","u":0.72,"v":0.52}]'::jsonb
WHERE id = 'L42';

INSERT INTO pois (id, location_id, name, category, description) VALUES
  ('l44-lkc', 'L44', 'LKC (Perpustakaan)', 'fasilitas', 'LKC (Library & Knowledge Center) adalah perpustakaan BINUS @Bandung, berada di sisi atrium barat Lantai 4.'),
  ('l44-marketing', 'L44', 'Ruang Tim Marketing BINUS', 'layanan', 'Ruang berdinding kaca milik Tim Marketing BINUS @Bandung, dengan meja petugas, brosur dan banner program studi, serta sofa tunggu. Calon mahasiswa dan orang tua dapat menanyakan informasi program di sini.'),
  ('l46-marketing', 'L46', 'Ruang Tim Marketing BINUS', 'layanan', 'Ruang berdinding kaca milik Tim Marketing BINUS @Bandung, dengan meja petugas, brosur dan banner program studi, serta sofa tunggu. Calon mahasiswa dan orang tua dapat menanyakan informasi program di sini.')
ON CONFLICT (id) DO UPDATE SET location_id = EXCLUDED.location_id, name = EXCLUDED.name, category = EXCLUDED.category, description = EXCLUDED.description;

UPDATE locations SET
  summary = 'Ruang terbuka dua lantai di sisi barat aula, diapit LKC (perpustakaan) dan Ruang Tim Marketing BINUS yang berdinding kaca.',
  hotspots = '[{"type":"nav","target":"L45","label":"Lobi lift","u":0.45,"v":0.58},{"type":"nav","target":"L411","label":"Aula","u":0.035,"v":0.6},{"type":"info","poi":"l44-marketing","u":0.27,"v":0.62},{"type":"info","poi":"l44-lkc","u":0.7,"v":0.5}]'::jsonb
WHERE id = 'L44';

UPDATE locations SET
  summary = 'Tepi aula Lantai 4 dengan deretan kursi acara, di depan pintu kaca Ruang Tim Marketing BINUS.',
  hotspots = '[{"type":"nav","target":"L411","label":"Tengah aula","u":0.21,"v":0.6},{"type":"info","poi":"l46-marketing","u":0.74,"v":0.6},{"type":"info","poi":"l46-integrity","u":0.53,"v":0.6}]'::jsonb
WHERE id = 'L46';

DELETE FROM pois WHERE id = 'l44-values';

-- pengetahuan pemandu: ruang layanan -> Tim Marketing, dipindah ke Aula Sisi Barat
UPDATE campus_knowledge SET location_id = 'L46', topic = 'Tim Marketing',
  content = 'Ruang Tim Marketing BINUS ada di sisi barat aula Lantai 4, di balik pintu kaca. Calon mahasiswa dan orang tua dapat menanyakan informasi program studi di sini; tersedia meja petugas dan brosur program.'
WHERE location_id = 'L48' AND topic = 'Layanan';

-- isi ruang layanan (L48, L49) dihapus; POI di dalamnya ikut terhapus (ON DELETE CASCADE)
DELETE FROM locations WHERE id IN ('L48', 'L49');

COMMIT;
