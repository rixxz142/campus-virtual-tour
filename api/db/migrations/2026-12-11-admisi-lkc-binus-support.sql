-- Revisi konten Lantai 4 (11 Des 2026)
-- 1. "Ruang Tim Marketing BINUS" (L.4.4 dan L.4.6) diganti "Ruang Admisi".
-- 2. Keterangan LKC dilengkapi (fungsi, fasilitas, layanan).
-- 3. Titik info di Depan Lounge Kaca (L.4.10) diganti "BINUS Support".
-- 4. Pengetahuan pemandu (RAG) ditambah untuk ketiganya, plus arti "Tim Marketing BINUS".
-- Jalankan sekali pada database yang sudah ada:
--   npm --prefix api run db:migrate -- 2026-12-11-admisi-lkc-binus-support.sql
-- Aman dijalankan ulang: baris pengetahuan lama dengan topik yang sama dihapus dulu.
BEGIN;

-- ----- titik info (POI) -----
UPDATE pois SET name = 'Ruang Admisi', category = 'layanan',
  description = 'Ruang Admisi BINUS @Bandung adalah area layanan penerimaan mahasiswa baru. Di sini calon mahasiswa bisa mencari info kuliah, mendaftar, dan mengurus administrasi masuk, mulai dari program studi, alur masuk, hingga biaya kuliah.'
WHERE id IN ('l44-marketing', 'l46-marketing');

UPDATE pois SET name = 'LKC (Library and Knowledge Center)', category = 'fasilitas',
  description = 'LKC adalah perpustakaan sekaligus pusat pengetahuan BINUS untuk mendukung kuliah, riset, dan pengabdian masyarakat. Tersedia buku fisik, e-book, akses jurnal internasional, koleksi karya ilmiah Binusian, serta ruang belajar dan ruang diskusi.'
WHERE id = 'l44-lkc';

UPDATE pois SET name = 'BINUS Support', category = 'layanan',
  description = 'BINUS Support adalah pusat layanan terpadu resmi BINUS (dulu Student Services Center/SSC). Tempat bertanya soal akademik, administrasi, dan teknis, misalnya BINUSMAYA, email, atau pengaduan.'
WHERE id = 'l410-lounge';

-- ----- ringkasan lokasi -----
UPDATE locations SET summary = 'Ruang terbuka dua lantai di sisi barat aula, diapit LKC (perpustakaan) dan Ruang Admisi yang berdinding kaca.'
WHERE id = 'L44';
UPDATE locations SET summary = 'Tepi aula Lantai 4 dengan deretan kursi acara, di depan pintu kaca Ruang Admisi.'
WHERE id = 'L46';
UPDATE locations SET summary = 'Lounge berdinding kaca di sisi aula dengan meja bundar dan sofa. Di sini ada titik layanan BINUS Support.'
WHERE id = 'L410';

-- ----- pengetahuan pemandu -----
DELETE FROM campus_knowledge WHERE topic IN (
  'Tim Marketing', 'Ruang Admisi', 'Ruang Admisi: fungsi', 'Tim Marketing BINUS',
  'LKC', 'LKC: fungsi', 'LKC: fasilitas', 'BINUS Support', 'BINUS Support: layanan'
);

INSERT INTO campus_knowledge (location_id, topic, content) VALUES
  -- berlaku di semua lokasi: cukup untuk menjawab "di mana ..."
  (NULL, 'Ruang Admisi', 'Ruang Admisi (layanan penerimaan mahasiswa baru) ada di Lantai 4, di sisi barat aula dekat atrium barat.'),
  (NULL, 'LKC', 'LKC (Library and Knowledge Center), perpustakaan BINUS @Bandung, ada di sisi atrium barat Lantai 4.'),
  (NULL, 'BINUS Support', 'BINUS Support, pusat layanan terpadu mahasiswa (dulu SSC), ada di area depan lounge kaca Lantai 4.'),
  (NULL, 'Tim Marketing BINUS', 'Tim Marketing BINUS umumnya merujuk pada divisi admisi dan promosi kampus (BINUS University dan BINUS Online), tim promosi mahasiswa (Promotion Team), atau program studi terkait pemasaran. Untuk pendaftaran, datangi Ruang Admisi di Lantai 4.'),

  -- Ruang Admisi
  ('L46', 'Ruang Admisi: fungsi', 'Ruang Admisi BINUS adalah area layanan penerimaan mahasiswa baru tempat calon mahasiswa mencari info kuliah, mendaftar, dan mengurus administrasi masuk. Fungsinya: (1) informasi akademik dan pendaftaran, yaitu penjelasan program studi, alur masuk, hingga biaya kuliah; (2) layanan dan promosi, sering menjadi titik awal penyambutan pengunjung dan area kerja tim pemasaran/admisi; (3) akses daring, sebagian layanan pendaftaran diarahkan ke portal BINUS Online Admission atau kontak resmi kampus.'),
  ('L44', 'Ruang Admisi: fungsi', 'Ruang Admisi BINUS adalah area layanan penerimaan mahasiswa baru tempat calon mahasiswa mencari info kuliah, mendaftar, dan mengurus administrasi masuk. Fungsinya: (1) informasi akademik dan pendaftaran, yaitu penjelasan program studi, alur masuk, hingga biaya kuliah; (2) layanan dan promosi, sering menjadi titik awal penyambutan pengunjung dan area kerja tim pemasaran/admisi; (3) akses daring, sebagian layanan pendaftaran diarahkan ke portal BINUS Online Admission atau kontak resmi kampus.'),

  -- LKC
  ('L44', 'LKC: fungsi', 'LKC adalah singkatan dari Library and Knowledge Center, unit perpustakaan sekaligus pusat pengetahuan BINUS University untuk mendukung kuliah, riset, dan pengabdian masyarakat; di Bandung tersedia di kampus BINUS @Bandung. Sebagai perpustakaan, LKC menyediakan buku fisik, e-book, dan akses database jurnal internasional seperti Scopus, ScienceDirect, JSTOR, dan IEEE. Sebagai pusat pengetahuan, LKC mengelola koleksi karya ilmiah Binusian (artikel, skripsi, tesis, disertasi) serta layanan pendampingan riset seperti Ask a Librarian dan workshop sitasi.'),
  ('L44', 'LKC: fasilitas', 'Fasilitas dan layanan LKC: mesin Auto Borrow untuk pinjam buku tanpa antre dan perpanjangan pinjaman secara daring; Binusian Flazz Card untuk tap masuk, pinjam buku, dan booking ruang diskusi (tergantung kampus); ruang belajar berupa area tenang, zona kolaborasi, ruang diskusi, hingga pods di kampus tertentu; serta akses multi-kampus untuk Binusian, keanggotaan alumni, dan kunjungan terbatas untuk non-Binusian.'),

  -- BINUS Support
  ('L410', 'BINUS Support: layanan', 'BINUS Support adalah pusat layanan terpadu resmi BINUS Higher Education (sebelumnya dikenal sebagai Student Services Center/SSC) untuk membantu kebutuhan akademik, administrasi, dan teknis di seluruh kampus BINUS, termasuk Bandung, secara mandiri maupun lewat tim bantuan. Layanannya: (1) akademik dan administrasi, yaitu informasi perkuliahan dan layanan untuk mahasiswa, orang tua, calon mahasiswa, mahasiswa internasional, dan dosen; (2) teknologi dan sistem, yaitu panduan dan akses aplikasi seperti BINUSMAYA, email/Microsoft Teams, perpustakaan (LKC), hingga portal wisuda dan alumni; (3) karier, informasi kampus, dan pengaduan, termasuk penyampaian masukan atau keluhan.');

COMMIT;
