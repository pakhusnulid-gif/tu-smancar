-- ============================================================
-- TU SMANCAR - Pembaruan dari contoh surat TU 2026
-- Untuk database live yang sudah menjalankan
-- 01-skema-database-mvp.sql versi sebelumnya.
-- Aman dijalankan ulang (idempoten).
--
-- Isi pembaruan:
-- 1. Kode klasifikasi 400.3.8 untuk pemberitahuan kegiatan
--    internal (rapat dinas, upacara hari besar, purna siswa,
--    buka puasa bersama), sesuai contoh surat TU 2026.
-- 2. Template Pemberitahuan Kegiatan Internal unit Sekolah.
--
-- Tanda berhasil: templates = 12, classification_codes = 4.
-- ============================================================

insert into public.tu_classification_codes (unit_id, code, label)
select u.id, '400.3.8',
  'Pemberitahuan kegiatan internal (label resmi menunggu konfirmasi TU)'
from public.tu_units u
where u.slug = 'sekolah'
on conflict (unit_id, code) do nothing;

insert into public.tu_templates
  (unit_id, slug, name, description, requires_participants, sort_order)
select u.id, 'pemberitahuan-kegiatan-internal',
  'Pemberitahuan Kegiatan Internal',
  'Memberitahukan rapat dinas, upacara hari besar, purna siswa, dan kegiatan internal kepada Dewan Guru dan Staf TAS.',
  false, 9
from public.tu_units u
where u.slug = 'sekolah'
on conflict (unit_id, slug) do nothing;

-- Verifikasi akhir.
select
  (select count(*) from public.tu_units) as units,
  (select count(*) from public.tu_templates) as templates,
  (select count(*) from public.tu_classification_codes) as classification_codes,
  (select count(*) from public.tu_signatories) as signatories,
  (select count(*) from storage.buckets where id = 'surat-smancar') as storage_bucket;
