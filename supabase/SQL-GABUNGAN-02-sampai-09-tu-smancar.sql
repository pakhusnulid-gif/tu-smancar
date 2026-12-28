-- ============================================================
-- TU SMANCAR - SQL GABUNGAN pembaruan 02 sampai 08
-- SEKALI Run saja, menggantikan menjalankan file 02, 03, 04,
-- 05, 06, 07, dan 08 satu per satu.
--
-- Cara pakai: Supabase Dashboard project tu-smancar >
-- SQL Editor > New query > tempel SELURUH file ini > Run.
--
-- Aman dijalankan ulang (idempoten) dan tidak menghapus data.
-- Kalau sebagian file 02-08 sudah pernah di-Run, file gabungan
-- ini tetap aman: bagian yang sudah ada dilewati/dipastikan lagi,
-- redaksi template yang sudah diubah Admin TU tidak ditimpa,
-- kecuali dua template lama yang masih persis bawaan sebelum
-- template terbaru Admin TU.
--
-- Isi, berurutan:
-- 02: kode klasifikasi 400.3.8 + template Pemberitahuan
--     Kegiatan Internal.
-- 03: kolom tanda tangan penandatangan + stempel unit +
--     policy Storage folder aset/.
-- 04: pangkat/golongan penandatangan, CRUD master data
--     Admin TU, menu Surat Masuk.
-- 05: Template Surat CRUD penuh (redaksi + field per template
--     bisa diedit Admin), hapus draft sendiri.
-- 06: Daftar Surat Keluar untuk semua role + impor agenda
--     lama Excel/CSV khusus Admin TU.
-- 07: template terbaru Admin TU (lolos butuh, penelitian,
--     siswa pindah, SPPD/laporan), kode 400.3.10.8 dan kawan-
--     kawan, gaya meta pemberitahuan/SPPD, dan kop unit Sekolah
--     memakai lambang Provinsi Jawa Timur.
-- 08: koreksi istilah resmi SPPD (Surat Perintah Perjalanan
--     Dinas) pada template bawaan lama; slug lama dipertahankan.
--
-- Tanda berhasil ada di query verifikasi paling bawah, satu
-- baris hasil. Nilai yang diharapkan:
--   units = 3, templates >= 22, classification_codes >= 9,
--   signatories = 4, kolom_aset = 4, policy_aset = 4,
--   kolom_pangkat = 1, kolom_surat_masuk = 8,
--   policy_master_admin = 4, policy_surat_masuk = 1,
--   policy_storage_masuk = 4, kolom_template_baru = 8,
--   template_berredaksi >= 18, policy_template_admin = 1,
--   policy_hapus_draft = 1, kolom_impor = 3, rpc_agenda = 1,
--   rpc_impor = 1, storage_bucket = 1,
--   kolom_template_07 = 2, kode_template_terbaru = 5,
--   template_baru_07 = 6, kop_sekolah_provinsi = 1,
--   template_sppd = 1, template_spd_lama = 0,
--   meta_sppd = 1, meta_identitas = 5.
-- ============================================================


-- ============================================================
-- BAGIAN 02-pembaruan-contoh-terbaru.sql
-- ============================================================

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

-- ============================================================
-- BAGIAN 03-tanda-tangan-stempel.sql
-- ============================================================

-- ============================================================
-- TU SMANCAR - Tanda tangan penandatangan dan stempel unit
-- Untuk database live yang sudah menjalankan
-- 01-skema-database-mvp.sql. Berdiri sendiri: tidak bergantung
-- pada 02-pembaruan-contoh-terbaru.sql, dan aman dijalankan
-- ulang (idempoten).
--
-- Isi pembaruan:
-- 1. Kolom signature_path dan signature_width pada
--    tu_signatories (gambar tanda tangan PNG transparan di
--    bucket surat-smancar, jalur aset/tanda-tangan/<id>.png).
-- 2. Kolom stamp_path dan stamp_width pada tu_units
--    (gambar stempel PNG transparan, jalur
--    aset/stempel/<slug-unit>.png).
-- 3. Policy Storage folder aset/: pengguna login dapat
--    membaca (lewat signed URL), hanya Admin TU yang dapat
--    menulis, mengubah, dan menghapus.
--
-- Tanda berhasil: kolom_baru = 4, policy_aset = 4.
-- ============================================================

alter table public.tu_signatories
  add column if not exists signature_path text;
alter table public.tu_signatories
  add column if not exists signature_width integer not null default 150;
alter table public.tu_units
  add column if not exists stamp_path text;
alter table public.tu_units
  add column if not exists stamp_width integer not null default 110;

comment on column public.tu_signatories.signature_path is
  'Jalur gambar tanda tangan PNG transparan di bucket surat-smancar: aset/tanda-tangan/<id>.png';
comment on column public.tu_signatories.signature_width is
  'Lebar tanda tangan pada surat dalam piksel pratinjau A4.';
comment on column public.tu_units.stamp_path is
  'Jalur gambar stempel PNG transparan di bucket surat-smancar: aset/stempel/<slug-unit>.png';
comment on column public.tu_units.stamp_width is
  'Lebar stempel pada surat dalam piksel pratinjau A4.';

-- Bucket dibuat ulang bila belum ada (aman diulang).
insert into storage.buckets (id, name, public)
values ('surat-smancar', 'surat-smancar', false)
on conflict (id) do nothing;

-- Aset tanda tangan/stempel: baca untuk pengguna login,
-- tulis hanya Admin TU.
drop policy if exists tu_storage_aset_select on storage.objects;
create policy tu_storage_aset_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'surat-smancar'
    and name like 'aset/%'
  );

drop policy if exists tu_storage_aset_insert on storage.objects;
create policy tu_storage_aset_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'surat-smancar'
    and name like 'aset/%'
    and public.tu_is_admin()
  );

drop policy if exists tu_storage_aset_update on storage.objects;
create policy tu_storage_aset_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'surat-smancar'
    and name like 'aset/%'
    and public.tu_is_admin()
  )
  with check (
    bucket_id = 'surat-smancar'
    and name like 'aset/%'
    and public.tu_is_admin()
  );

drop policy if exists tu_storage_aset_delete on storage.objects;
create policy tu_storage_aset_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'surat-smancar'
    and name like 'aset/%'
    and public.tu_is_admin()
  );

-- ============================================================
-- BAGIAN 04-pangkat-crud-surat-masuk.sql
-- ============================================================

-- ============================================================
-- TU SMANCAR - Pembaruan 04: pangkat/golongan penandatangan,
-- CRUD master data Admin TU, dan menu Surat Masuk.
--
-- Cara pakai: Supabase Dashboard > SQL Editor > New query >
-- tempel SELURUH file ini > Run.
--
-- File ini idempoten (aman dijalankan ulang), berdiri sendiri,
-- dan tidak bergantung pada file 02/03. Tidak menghapus data.
--
-- Tanda berhasil (query terakhir):
--   kolom_pangkat = 1
--   kolom_surat_masuk = 8
--   policy_master_admin = 4
--   policy_surat_masuk = 1
--   policy_storage_masuk = 4
--   storage_bucket = 1
-- ============================================================

-- ------------------------------------------------------------
-- 1. PANGKAT/GOLONGAN PENANDATANGAN
-- Tampil di blok tanda tangan: jabatan, tanda tangan/stempel,
-- nama, pangkat/golongan, NIP. Kolom lama rank_label dipertahankan
-- dan disalin ke rank_grade agar data lama tidak hilang.
-- ------------------------------------------------------------
alter table public.tu_signatories
  add column if not exists rank_grade text;

update public.tu_signatories
set rank_grade = rank_label
where rank_grade is null
  and rank_label is not null;

comment on column public.tu_signatories.rank_grade is
  'Pangkat/golongan penandatangan, misalnya Penata TK. I, III/d. Tampil di bawah nama dan di atas NIP.';

-- NIP yang terlanjur diawali tulisan NIP dibersihkan agar tampil
-- tidak dobel (aplikasi juga membersihkannya saat simpan/tampil).
update public.tu_signatories
set nip = regexp_replace(trim(nip), '^nip\.?\s*', '', 'i')
where nip is not null
  and trim(nip) ~* '^nip\.?\s';

-- ------------------------------------------------------------
-- 2. KOLOM SURAT MASUK
-- Tabel tu_incoming_letters dan tu_dispositions sudah ada sejak
-- skema awal; di sini kolomnya dilengkapi untuk menu Surat Masuk:
-- nomor agenda per tahun, nomor asal, tujuan, disposisi, status,
-- dan nama/jenis berkas scan.
-- ------------------------------------------------------------
alter table public.tu_incoming_letters
  add column if not exists agenda_number integer;
alter table public.tu_incoming_letters
  add column if not exists agenda_year integer;
alter table public.tu_incoming_letters
  add column if not exists origin_number text;
alter table public.tu_incoming_letters
  add column if not exists addressed_to text;
alter table public.tu_incoming_letters
  add column if not exists disposition_note text;
alter table public.tu_incoming_letters
  add column if not exists status text not null default 'baru';
alter table public.tu_incoming_letters
  add column if not exists scan_name text;
alter table public.tu_incoming_letters
  add column if not exists scan_mime text;

-- Status surat masuk dibatasi empat nilai resmi aplikasi.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'tu_incoming_letters_status_check'
      and conrelid = 'public.tu_incoming_letters'::regclass
  ) then
    alter table public.tu_incoming_letters
      add constraint tu_incoming_letters_status_check
      check (status in ('baru', 'didisposisikan', 'selesai', 'diarsipkan'));
  end if;
end;
$$;

-- Isi nomor agenda dari data lama yang hanya punya incoming_number.
update public.tu_incoming_letters
set agenda_number = nullif(split_part(incoming_number, '/', 1), '')::integer,
    agenda_year = coalesce(
      nullif(split_part(incoming_number, '/', 2), '')::integer,
      extract(year from received_date)::integer
    )
where agenda_number is null
  and incoming_number ~ '^[0-9]+(/[0-9]{4})?$';

update public.tu_incoming_letters
set agenda_year = extract(year from received_date)::integer
where agenda_year is null;

-- Nomor agenda unik per tahun (yang belum bernomor tidak ikut).
create unique index if not exists tu_incoming_agenda_unique
  on public.tu_incoming_letters (agenda_year, agenda_number)
  where agenda_number is not null;

create index if not exists tu_incoming_received_idx
  on public.tu_incoming_letters (received_date desc, agenda_number desc);

comment on table public.tu_incoming_letters is
  'Catatan surat masuk Staff TU: nomor agenda per tahun, pengirim, perihal, sifat, tujuan, disposisi, status, dan scan di bucket surat-smancar jalur masuk/<id>/...';

-- ------------------------------------------------------------
-- 3. RLS: CRUD MASTER DATA OLEH ADMIN TU
-- Semua pengguna login boleh membaca master data; hanya Admin TU
-- yang boleh tambah/ubah/hapus unit, penandatangan, kode
-- klasifikasi, dan template.
-- ------------------------------------------------------------
alter table public.tu_units enable row level security;
alter table public.tu_signatories enable row level security;
alter table public.tu_classification_codes enable row level security;
alter table public.tu_templates enable row level security;
alter table public.tu_incoming_letters enable row level security;
alter table public.tu_dispositions enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array[
    'tu_units', 'tu_signatories', 'tu_classification_codes', 'tu_templates'
  ]
  loop
    execute format('drop policy if exists %I_select on public.%I', t, t);
    execute format(
      'create policy %I_select on public.%I
       for select to authenticated using (true)', t, t);
    execute format('drop policy if exists %I_admin_write on public.%I', t, t);
    execute format(
      'create policy %I_admin_write on public.%I
       for all to authenticated
       using (public.tu_is_admin())
       with check (public.tu_is_admin())', t, t);
  end loop;
end;
$$;

-- ------------------------------------------------------------
-- 4. RLS: SURAT MASUK DAN DISPOSISI HANYA STAFF/ADMIN TU
-- ------------------------------------------------------------
drop policy if exists tu_incoming_staff on public.tu_incoming_letters;
create policy tu_incoming_staff on public.tu_incoming_letters
  for all to authenticated
  using (public.tu_is_staff())
  with check (public.tu_is_staff());

drop policy if exists tu_dispositions_select on public.tu_dispositions;
create policy tu_dispositions_select on public.tu_dispositions
  for select to authenticated
  using (assigned_to = auth.uid() or public.tu_is_staff());

drop policy if exists tu_dispositions_staff_write on public.tu_dispositions;
create policy tu_dispositions_staff_write on public.tu_dispositions
  for all to authenticated
  using (public.tu_is_staff())
  with check (public.tu_is_staff());

-- ------------------------------------------------------------
-- 5. STORAGE: SCAN SURAT MASUK DAN ASET TANDA TANGAN/STEMPEL
-- Scan surat masuk: masuk/<id-surat-masuk>/<berkas>, hanya TU.
-- Aset tanda tangan/stempel: aset/..., baca pengguna login,
-- tulis Admin TU (ditegaskan ulang agar file ini berdiri sendiri).
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('surat-smancar', 'surat-smancar', false)
on conflict (id) do nothing;

drop policy if exists tu_storage_masuk_select on storage.objects;
create policy tu_storage_masuk_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'surat-smancar'
    and name like 'masuk/%'
    and public.tu_is_staff()
  );

drop policy if exists tu_storage_masuk_insert on storage.objects;
create policy tu_storage_masuk_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'surat-smancar'
    and name like 'masuk/%'
    and public.tu_is_staff()
  );

drop policy if exists tu_storage_masuk_update on storage.objects;
create policy tu_storage_masuk_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'surat-smancar'
    and name like 'masuk/%'
    and public.tu_is_staff()
  )
  with check (
    bucket_id = 'surat-smancar'
    and name like 'masuk/%'
    and public.tu_is_staff()
  );

drop policy if exists tu_storage_masuk_delete on storage.objects;
create policy tu_storage_masuk_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'surat-smancar'
    and name like 'masuk/%'
    and public.tu_is_staff()
  );

drop policy if exists tu_storage_aset_select on storage.objects;
create policy tu_storage_aset_select on storage.objects
  for select to authenticated
  using (bucket_id = 'surat-smancar' and name like 'aset/%');

drop policy if exists tu_storage_aset_insert on storage.objects;
create policy tu_storage_aset_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'surat-smancar'
    and name like 'aset/%'
    and public.tu_is_admin()
  );

drop policy if exists tu_storage_aset_update on storage.objects;
create policy tu_storage_aset_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'surat-smancar'
    and name like 'aset/%'
    and public.tu_is_admin()
  )
  with check (
    bucket_id = 'surat-smancar'
    and name like 'aset/%'
    and public.tu_is_admin()
  );

drop policy if exists tu_storage_aset_delete on storage.objects;
create policy tu_storage_aset_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'surat-smancar'
    and name like 'aset/%'
    and public.tu_is_admin()
  );


-- ============================================================
-- BAGIAN 05-template-crud.sql
-- ============================================================

-- ============================================================
-- TU SMANCAR — Pembaruan 05: Template Surat CRUD penuh
-- Jalankan seluruh isi file ini di SQL Editor Supabase
-- project tu-smancar. Aman dijalankan ulang (idempoten),
-- berdiri sendiri, dan tidak menghapus data.
--
-- Isi:
-- 1. Kolom redaksi template: sapaan pembuka, penutup, kode dan
--    sifat bawaan, label Perihal/Hal, tabel rincian, mode
--    lampiran, judul tengah.
-- 2. Redaksi awal 12 template + definisi field formulirnya,
--    hanya mengisi template yang redaksinya masih kosong,
--    jadi template yang sudah diubah Admin TU tidak ditimpa.
-- 3. Policy Admin TU mengelola template dan pemilik menghapus
--    draft suratnya sendiri.
--
-- Tanda berhasil di query terakhir:
-- kolom_template_baru = 8, template_berredaksi >= 12,
-- policy_template_admin = 1, policy_hapus_draft = 1.
-- ============================================================

alter table public.tu_templates
  add column if not exists opening text,
  add column if not exists closing text,
  add column if not exists default_code text,
  add column if not exists default_sifat text not null default 'penting',
  add column if not exists meta_label text not null default 'Perihal',
  add column if not exists show_detail_table boolean not null default true,
  add column if not exists participants_mode text not null default 'pilihan',
  add column if not exists titled boolean not null default false;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'tu_templates_participants_mode_check'
  ) then
    alter table public.tu_templates
      add constraint tu_templates_participants_mode_check
      check (participants_mode in ('wajib', 'pilihan', 'tidak'));
  end if;
end;
$$;

-- Snapshot redaksi surat (sudah ada di skema awal, dipastikan lagi).
alter table public.tu_letters
  add column if not exists body_snapshot text;

comment on column public.tu_templates.body_template is
  'Paragraf isi template, dipisah baris kosong. Penanda {nama} diganti isian formulir.';
comment on column public.tu_templates.fields is
  'Field formulir khusus: [{key,label,type,required,placeholder,options}]. type: text/textarea/date/select/list.';
comment on column public.tu_letters.body_snapshot is
  'Snapshot JSON redaksi hasil jadi, dibekukan saat surat diajukan.';

-- Template DWP lama memakai slug undangan-dwp; samakan dengan
-- template Undangan Kegiatan yang dipakai Sekolah dan DWP.
update public.tu_templates t
set slug = 'undangan-kegiatan'
from public.tu_units u
where t.unit_id = u.id and u.slug = 'dwp' and t.slug = 'undangan-dwp'
  and not exists (
    select 1 from public.tu_templates x
    where x.unit_id = u.id and x.slug = 'undangan-kegiatan'
  );

-- Baris template yang belum ada (satu baris per unit penerbit).
insert into public.tu_templates
  (unit_id, slug, name, description, fields, body_template, opening,
   closing, default_code, default_sifat, meta_label, show_detail_table,
   participants_mode, titled, requires_participants, sort_order)
select u.id, v.slug, v.name, v.description, v.fields, v.body_template,
  v.opening, v.closing, v.default_code, v.default_sifat, v.meta_label,
  v.show_detail_table, v.participants_mode, v.titled,
  v.requires_participants, v.sort_order
from public.tu_units u
join (values
  ('sekolah', 'permohonan-peminjaman', 'Permohonan Peminjaman Alat/Tempat', 'Memohon peminjaman alat atau izin pemakaian tempat untuk kegiatan.', '[{"key":"alat_dipinjam","label":"Alat/tempat yang dipinjam","type":"textarea","required":true,"placeholder":"Contoh: 11 set tenda UMKM"}]'::jsonb, 'Sehubungan dengan kegiatan {nama_kegiatan} yang akan dilaksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini, kami bermaksud mengajukan permohonan peminjaman kepada Bapak/Ibu.

Adapun yang kami mohon untuk dipinjam adalah: {alat_dipinjam}.

Besar harapan kami Bapak/Ibu berkenan memberikan izin atas permohonan peminjaman tersebut.', 'Dengan hormat,', 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.', '005', 'penting', 'Perihal', true, 'pilihan', false, false, 1),
  ('sekolah', 'permohonan-dispensasi', 'Permohonan Dispensasi', 'Memohon izin/dispensasi kehadiran guru atau siswa.', '[{"key":"nama_dispensasi","label":"Nama yang dimohonkan dispensasi","type":"textarea","required":true,"placeholder":"Contoh: guru pendamping kegiatan"}]'::jsonb, 'Sehubungan dengan kegiatan {nama_kegiatan}, kami memohon Bapak/Ibu berkenan memberikan dispensasi kepada: {nama_dispensasi}.

Dispensasi tersebut diperlukan untuk mengikuti kegiatan sebagaimana tersebut di bawah ini.', 'Dengan hormat,', 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.', '005', 'penting', 'Perihal', true, 'pilihan', false, false, 2),
  ('sekolah', 'undangan-kegiatan', 'Undangan Kegiatan', 'Mengundang penerima menghadiri kegiatan.', '[{"key":"keterangan","label":"Keterangan (ketentuan kehadiran/pakaian)","type":"list","required":false,"placeholder":"Contoh: hadir tepat waktu"}]'::jsonb, 'Dengan hormat, kami mengundang Bapak/Ibu untuk menghadiri kegiatan {nama_kegiatan} yang akan dilaksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini.

Mengingat pentingnya kegiatan tersebut, kami mohon kehadiran Bapak/Ibu tepat pada waktunya.', '', 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.', '005', 'penting', 'Perihal', true, 'pilihan', false, false, 3),
  ('dwp', 'undangan-kegiatan', 'Undangan Kegiatan', 'Mengundang penerima menghadiri kegiatan.', '[{"key":"keterangan","label":"Keterangan (ketentuan kehadiran/pakaian)","type":"list","required":false,"placeholder":"Contoh: hadir tepat waktu"}]'::jsonb, 'Dengan hormat, kami mengundang Bapak/Ibu untuk menghadiri kegiatan {nama_kegiatan} yang akan dilaksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini.

Mengingat pentingnya kegiatan tersebut, kami mohon kehadiran Bapak/Ibu tepat pada waktunya.', '', 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.', '005', 'penting', 'Perihal', true, 'pilihan', false, false, 3),
  ('sekolah', 'surat-tugas', 'Surat Tugas', 'Menugaskan guru/siswa mengikuti kegiatan, dengan lampiran petugas.', '[{"key":"tugas_diberikan","label":"Tugas yang diberikan","type":"textarea","required":true,"placeholder":"Contoh: mengikuti pelatihan kurikulum"}]'::jsonb, 'Yang bertanda tangan di bawah ini memberikan tugas kepada nama-nama yang tercantum pada lampiran surat ini untuk melaksanakan {tugas_diberikan}.

Tugas tersebut dilaksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini. Setelah selesai, yang bersangkutan wajib melaporkan hasilnya.', 'Dengan hormat,', 'Demikian surat tugas ini disampaikan untuk dilaksanakan dengan penuh tanggung jawab.', '005', 'penting', 'Perihal', true, 'wajib', false, true, 4),
  ('dwp', 'surat-tugas', 'Surat Tugas', 'Menugaskan guru/siswa mengikuti kegiatan, dengan lampiran petugas.', '[{"key":"tugas_diberikan","label":"Tugas yang diberikan","type":"textarea","required":true,"placeholder":"Contoh: mengikuti pelatihan kurikulum"}]'::jsonb, 'Yang bertanda tangan di bawah ini memberikan tugas kepada nama-nama yang tercantum pada lampiran surat ini untuk melaksanakan {tugas_diberikan}.

Tugas tersebut dilaksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini. Setelah selesai, yang bersangkutan wajib melaporkan hasilnya.', 'Dengan hormat,', 'Demikian surat tugas ini disampaikan untuk dilaksanakan dengan penuh tanggung jawab.', '005', 'penting', 'Perihal', true, 'wajib', false, true, 4),
  ('sekolah', 'keterangan-guru-aktif', 'Surat Keterangan Guru Aktif', 'Menerangkan guru aktif mengajar di sekolah.', '[{"key":"mapel_mulai","label":"Mata pelajaran dan tanggal mulai aktif","type":"textarea","required":false,"placeholder":"Contoh: mata pelajaran Matematika sejak 1 Juli 2020"}]'::jsonb, 'Yang bertanda tangan di bawah ini menerangkan bahwa guru yang namanya tercantum dalam surat ini adalah guru aktif di SMA Negeri 1 Bancar.

Keterangan tambahan: {mapel_mulai}.', '', 'Demikian surat keterangan ini dibuat dengan sebenarnya agar dapat dipergunakan sebagaimana mestinya.', '420', 'penting', 'Perihal', false, 'pilihan', true, false, 5),
  ('sekolah', 'keterangan-kelakuan-baik', 'Surat Keterangan Kelakuan Baik', 'Menerangkan kelakuan baik siswa.', '[{"key":"keperluan","label":"Keperluan surat","type":"text","required":true,"placeholder":"Contoh: persyaratan beasiswa"}]'::jsonb, 'Yang bertanda tangan di bawah ini menerangkan bahwa siswa yang namanya tercantum dalam surat ini berkelakuan baik selama menjadi siswa SMA Negeri 1 Bancar.

Surat keterangan ini dibuat untuk keperluan: {keperluan}.', '', 'Demikian surat keterangan ini dibuat dengan sebenarnya agar dapat dipergunakan sebagaimana mestinya.', '420', 'penting', 'Perihal', false, 'pilihan', true, false, 6),
  ('sekolah', 'rekomendasi-lomba', 'Surat Rekomendasi Lomba/Kegiatan', 'Memberikan rekomendasi siswa mengikuti lomba atau kegiatan.', '[{"key":"nama_lomba","label":"Nama lomba/kegiatan","type":"text","required":true,"placeholder":"Contoh: Lomba Debat Bahasa Indonesia"}]'::jsonb, 'Yang bertanda tangan di bawah ini memberikan rekomendasi kepada siswa-siswa yang namanya tercantum pada lampiran surat ini untuk mengikuti {nama_lomba}.

Rekomendasi ini diberikan berdasarkan pertimbangan kemampuan dan kesiapan siswa yang bersangkutan.', '', 'Demikian surat rekomendasi ini dibuat agar dapat dipergunakan sebagaimana mestinya.', '400.3', 'penting', 'Perihal', false, 'wajib', true, true, 7),
  ('dwp', 'pernyataan-anggota-dwp', 'Surat Pernyataan Anggota DWP', 'Menyatakan daftar nama adalah anggota DWP, dengan lampiran peserta.', '[{"key":"keperluan","label":"Keperluan pernyataan","type":"text","required":false,"placeholder":"Contoh: kelengkapan administrasi lomba"}]'::jsonb, 'Menyatakan bahwa nama-nama yang terlampir pada halaman lampiran adalah betul-betul Anggota Dharma Wanita Persatuan SMA Negeri 1 Bancar terhitung sampai saat ini.

Surat pernyataan ini dibuat untuk keperluan: {keperluan}.', '', 'Demikian surat pernyataan ini saya buat dengan sebagaimana mestinya. Apabila terbukti telah melanggar ketentuan, saya bersedia menerima sanksi sesuai peraturan yang berlaku.', null, 'penting', 'Perihal', false, 'wajib', true, true, 8),
  ('sekolah', 'ucapan-terima-kasih', 'Ucapan Terima Kasih', 'Mengucapkan terima kasih atas dukungan kegiatan.', '[{"key":"dukungan","label":"Dukungan yang diberikan","type":"textarea","required":true,"placeholder":"Contoh: dukungan sarana kegiatan"}]'::jsonb, 'Puji syukur kami panjatkan atas terselenggaranya kegiatan {nama_kegiatan} dengan baik dan lancar.

Sehubungan dengan hal tersebut, kami segenap keluarga besar SMA Negeri 1 Bancar mengucapkan terima kasih yang sebesar-besarnya atas {dukungan}.

Semoga kebaikan Bapak/Ibu mendapat balasan yang berlipat ganda.', 'Dengan hormat,', 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.', '005', 'biasa', 'Perihal', false, 'pilihan', false, false, 9),
  ('osis', 'permohonan-pemateri', 'Permohonan Pemateri/Narasumber', 'Memohon kesediaan menjadi pemateri kegiatan.', '[{"key":"materi","label":"Materi yang dimohonkan","type":"textarea","required":true,"placeholder":"Contoh: kepemimpinan dan organisasi siswa"}]'::jsonb, 'Sehubungan dengan akan diselenggarakannya kegiatan {nama_kegiatan}, dengan ini kami mengajukan permohonan kepada Bapak/Ibu untuk menjadi narasumber/pemateri pada kegiatan tersebut.

Materi yang kami mohonkan adalah: {materi}. Adapun kegiatan akan kami laksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini.', 'Dengan hormat,', 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.', '005', 'penting', 'Perihal', true, 'pilihan', false, false, 10),
  ('sekolah', 'permohonan-pemateri', 'Permohonan Pemateri/Narasumber', 'Memohon kesediaan menjadi pemateri kegiatan.', '[{"key":"materi","label":"Materi yang dimohonkan","type":"textarea","required":true,"placeholder":"Contoh: kepemimpinan dan organisasi siswa"}]'::jsonb, 'Sehubungan dengan akan diselenggarakannya kegiatan {nama_kegiatan}, dengan ini kami mengajukan permohonan kepada Bapak/Ibu untuk menjadi narasumber/pemateri pada kegiatan tersebut.

Materi yang kami mohonkan adalah: {materi}. Adapun kegiatan akan kami laksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini.', 'Dengan hormat,', 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.', '005', 'penting', 'Perihal', true, 'pilihan', false, false, 10),
  ('sekolah', 'pemberitahuan-kegiatan-internal', 'Pemberitahuan Kegiatan Internal', 'Memberitahukan rapat dinas, upacara hari besar, purna siswa, dan kegiatan internal kepada Dewan Guru dan Staf TAS.', '[{"key":"keterangan","label":"Keterangan (ketentuan kehadiran/pakaian)","type":"list","required":false,"placeholder":"Contoh: hadir tepat waktu"}]'::jsonb, 'Mengharap dengan hormat kehadiran Saudara (i) {penerima} SMA Negeri 1 Bancar pada:', '', 'Demikian atas kehadiran Saudara (i) disampaikan terima kasih.', '400.3.8', 'penting', 'Hal', true, 'tidak', false, false, 11),
  ('sekolah', 'surat-umum', 'Surat Umum Terstruktur', 'Surat umum dengan pembuka, isi utama, dan penutup terstruktur.', '[{"key":"isi_utama","label":"Isi utama surat","type":"textarea","required":true,"placeholder":"Tulis isi utama surat"}]'::jsonb, 'Sehubungan dengan kegiatan {nama_kegiatan}, kami menyampaikan surat ini kepada Bapak/Ibu.

{isi_utama}', 'Dengan hormat,', 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.', '005', 'biasa', 'Perihal', false, 'pilihan', false, false, 12),
  ('dwp', 'surat-umum', 'Surat Umum Terstruktur', 'Surat umum dengan pembuka, isi utama, dan penutup terstruktur.', '[{"key":"isi_utama","label":"Isi utama surat","type":"textarea","required":true,"placeholder":"Tulis isi utama surat"}]'::jsonb, 'Sehubungan dengan kegiatan {nama_kegiatan}, kami menyampaikan surat ini kepada Bapak/Ibu.

{isi_utama}', 'Dengan hormat,', 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.', '005', 'biasa', 'Perihal', false, 'pilihan', false, false, 12),
  ('osis', 'surat-umum', 'Surat Umum Terstruktur', 'Surat umum dengan pembuka, isi utama, dan penutup terstruktur.', '[{"key":"isi_utama","label":"Isi utama surat","type":"textarea","required":true,"placeholder":"Tulis isi utama surat"}]'::jsonb, 'Sehubungan dengan kegiatan {nama_kegiatan}, kami menyampaikan surat ini kepada Bapak/Ibu.

{isi_utama}', 'Dengan hormat,', 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.', '005', 'biasa', 'Perihal', false, 'pilihan', false, false, 12)
) as v(unit_slug, slug, name, description, fields, body_template, opening,
       closing, default_code, default_sifat, meta_label, show_detail_table,
       participants_mode, titled, requires_participants, sort_order)
  on v.unit_slug = u.slug
on conflict (unit_id, slug) do nothing;

-- Isi redaksi awal hanya untuk template yang masih kosong.
-- Template yang sudah diubah Admin TU (body_template terisi)
-- tidak ditimpa.
update public.tu_templates t
set name = v.name,
    description = v.description,
    fields = v.fields,
    body_template = v.body_template,
    opening = v.opening,
    closing = v.closing,
    default_code = v.default_code,
    default_sifat = v.default_sifat,
    meta_label = v.meta_label,
    show_detail_table = v.show_detail_table,
    participants_mode = v.participants_mode,
    titled = v.titled,
    requires_participants = v.requires_participants,
    sort_order = v.sort_order,
    updated_at = now()
from public.tu_units u
join (values
  ('sekolah', 'permohonan-peminjaman', 'Permohonan Peminjaman Alat/Tempat', 'Memohon peminjaman alat atau izin pemakaian tempat untuk kegiatan.', '[{"key":"alat_dipinjam","label":"Alat/tempat yang dipinjam","type":"textarea","required":true,"placeholder":"Contoh: 11 set tenda UMKM"}]'::jsonb, 'Sehubungan dengan kegiatan {nama_kegiatan} yang akan dilaksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini, kami bermaksud mengajukan permohonan peminjaman kepada Bapak/Ibu.

Adapun yang kami mohon untuk dipinjam adalah: {alat_dipinjam}.

Besar harapan kami Bapak/Ibu berkenan memberikan izin atas permohonan peminjaman tersebut.', 'Dengan hormat,', 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.', '005', 'penting', 'Perihal', true, 'pilihan', false, false, 1),
  ('sekolah', 'permohonan-dispensasi', 'Permohonan Dispensasi', 'Memohon izin/dispensasi kehadiran guru atau siswa.', '[{"key":"nama_dispensasi","label":"Nama yang dimohonkan dispensasi","type":"textarea","required":true,"placeholder":"Contoh: guru pendamping kegiatan"}]'::jsonb, 'Sehubungan dengan kegiatan {nama_kegiatan}, kami memohon Bapak/Ibu berkenan memberikan dispensasi kepada: {nama_dispensasi}.

Dispensasi tersebut diperlukan untuk mengikuti kegiatan sebagaimana tersebut di bawah ini.', 'Dengan hormat,', 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.', '005', 'penting', 'Perihal', true, 'pilihan', false, false, 2),
  ('sekolah', 'undangan-kegiatan', 'Undangan Kegiatan', 'Mengundang penerima menghadiri kegiatan.', '[{"key":"keterangan","label":"Keterangan (ketentuan kehadiran/pakaian)","type":"list","required":false,"placeholder":"Contoh: hadir tepat waktu"}]'::jsonb, 'Dengan hormat, kami mengundang Bapak/Ibu untuk menghadiri kegiatan {nama_kegiatan} yang akan dilaksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini.

Mengingat pentingnya kegiatan tersebut, kami mohon kehadiran Bapak/Ibu tepat pada waktunya.', '', 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.', '005', 'penting', 'Perihal', true, 'pilihan', false, false, 3),
  ('dwp', 'undangan-kegiatan', 'Undangan Kegiatan', 'Mengundang penerima menghadiri kegiatan.', '[{"key":"keterangan","label":"Keterangan (ketentuan kehadiran/pakaian)","type":"list","required":false,"placeholder":"Contoh: hadir tepat waktu"}]'::jsonb, 'Dengan hormat, kami mengundang Bapak/Ibu untuk menghadiri kegiatan {nama_kegiatan} yang akan dilaksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini.

Mengingat pentingnya kegiatan tersebut, kami mohon kehadiran Bapak/Ibu tepat pada waktunya.', '', 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.', '005', 'penting', 'Perihal', true, 'pilihan', false, false, 3),
  ('sekolah', 'surat-tugas', 'Surat Tugas', 'Menugaskan guru/siswa mengikuti kegiatan, dengan lampiran petugas.', '[{"key":"tugas_diberikan","label":"Tugas yang diberikan","type":"textarea","required":true,"placeholder":"Contoh: mengikuti pelatihan kurikulum"}]'::jsonb, 'Yang bertanda tangan di bawah ini memberikan tugas kepada nama-nama yang tercantum pada lampiran surat ini untuk melaksanakan {tugas_diberikan}.

Tugas tersebut dilaksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini. Setelah selesai, yang bersangkutan wajib melaporkan hasilnya.', 'Dengan hormat,', 'Demikian surat tugas ini disampaikan untuk dilaksanakan dengan penuh tanggung jawab.', '005', 'penting', 'Perihal', true, 'wajib', false, true, 4),
  ('dwp', 'surat-tugas', 'Surat Tugas', 'Menugaskan guru/siswa mengikuti kegiatan, dengan lampiran petugas.', '[{"key":"tugas_diberikan","label":"Tugas yang diberikan","type":"textarea","required":true,"placeholder":"Contoh: mengikuti pelatihan kurikulum"}]'::jsonb, 'Yang bertanda tangan di bawah ini memberikan tugas kepada nama-nama yang tercantum pada lampiran surat ini untuk melaksanakan {tugas_diberikan}.

Tugas tersebut dilaksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini. Setelah selesai, yang bersangkutan wajib melaporkan hasilnya.', 'Dengan hormat,', 'Demikian surat tugas ini disampaikan untuk dilaksanakan dengan penuh tanggung jawab.', '005', 'penting', 'Perihal', true, 'wajib', false, true, 4),
  ('sekolah', 'keterangan-guru-aktif', 'Surat Keterangan Guru Aktif', 'Menerangkan guru aktif mengajar di sekolah.', '[{"key":"mapel_mulai","label":"Mata pelajaran dan tanggal mulai aktif","type":"textarea","required":false,"placeholder":"Contoh: mata pelajaran Matematika sejak 1 Juli 2020"}]'::jsonb, 'Yang bertanda tangan di bawah ini menerangkan bahwa guru yang namanya tercantum dalam surat ini adalah guru aktif di SMA Negeri 1 Bancar.

Keterangan tambahan: {mapel_mulai}.', '', 'Demikian surat keterangan ini dibuat dengan sebenarnya agar dapat dipergunakan sebagaimana mestinya.', '420', 'penting', 'Perihal', false, 'pilihan', true, false, 5),
  ('sekolah', 'keterangan-kelakuan-baik', 'Surat Keterangan Kelakuan Baik', 'Menerangkan kelakuan baik siswa.', '[{"key":"keperluan","label":"Keperluan surat","type":"text","required":true,"placeholder":"Contoh: persyaratan beasiswa"}]'::jsonb, 'Yang bertanda tangan di bawah ini menerangkan bahwa siswa yang namanya tercantum dalam surat ini berkelakuan baik selama menjadi siswa SMA Negeri 1 Bancar.

Surat keterangan ini dibuat untuk keperluan: {keperluan}.', '', 'Demikian surat keterangan ini dibuat dengan sebenarnya agar dapat dipergunakan sebagaimana mestinya.', '420', 'penting', 'Perihal', false, 'pilihan', true, false, 6),
  ('sekolah', 'rekomendasi-lomba', 'Surat Rekomendasi Lomba/Kegiatan', 'Memberikan rekomendasi siswa mengikuti lomba atau kegiatan.', '[{"key":"nama_lomba","label":"Nama lomba/kegiatan","type":"text","required":true,"placeholder":"Contoh: Lomba Debat Bahasa Indonesia"}]'::jsonb, 'Yang bertanda tangan di bawah ini memberikan rekomendasi kepada siswa-siswa yang namanya tercantum pada lampiran surat ini untuk mengikuti {nama_lomba}.

Rekomendasi ini diberikan berdasarkan pertimbangan kemampuan dan kesiapan siswa yang bersangkutan.', '', 'Demikian surat rekomendasi ini dibuat agar dapat dipergunakan sebagaimana mestinya.', '400.3', 'penting', 'Perihal', false, 'wajib', true, true, 7),
  ('dwp', 'pernyataan-anggota-dwp', 'Surat Pernyataan Anggota DWP', 'Menyatakan daftar nama adalah anggota DWP, dengan lampiran peserta.', '[{"key":"keperluan","label":"Keperluan pernyataan","type":"text","required":false,"placeholder":"Contoh: kelengkapan administrasi lomba"}]'::jsonb, 'Menyatakan bahwa nama-nama yang terlampir pada halaman lampiran adalah betul-betul Anggota Dharma Wanita Persatuan SMA Negeri 1 Bancar terhitung sampai saat ini.

Surat pernyataan ini dibuat untuk keperluan: {keperluan}.', '', 'Demikian surat pernyataan ini saya buat dengan sebagaimana mestinya. Apabila terbukti telah melanggar ketentuan, saya bersedia menerima sanksi sesuai peraturan yang berlaku.', null, 'penting', 'Perihal', false, 'wajib', true, true, 8),
  ('sekolah', 'ucapan-terima-kasih', 'Ucapan Terima Kasih', 'Mengucapkan terima kasih atas dukungan kegiatan.', '[{"key":"dukungan","label":"Dukungan yang diberikan","type":"textarea","required":true,"placeholder":"Contoh: dukungan sarana kegiatan"}]'::jsonb, 'Puji syukur kami panjatkan atas terselenggaranya kegiatan {nama_kegiatan} dengan baik dan lancar.

Sehubungan dengan hal tersebut, kami segenap keluarga besar SMA Negeri 1 Bancar mengucapkan terima kasih yang sebesar-besarnya atas {dukungan}.

Semoga kebaikan Bapak/Ibu mendapat balasan yang berlipat ganda.', 'Dengan hormat,', 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.', '005', 'biasa', 'Perihal', false, 'pilihan', false, false, 9),
  ('osis', 'permohonan-pemateri', 'Permohonan Pemateri/Narasumber', 'Memohon kesediaan menjadi pemateri kegiatan.', '[{"key":"materi","label":"Materi yang dimohonkan","type":"textarea","required":true,"placeholder":"Contoh: kepemimpinan dan organisasi siswa"}]'::jsonb, 'Sehubungan dengan akan diselenggarakannya kegiatan {nama_kegiatan}, dengan ini kami mengajukan permohonan kepada Bapak/Ibu untuk menjadi narasumber/pemateri pada kegiatan tersebut.

Materi yang kami mohonkan adalah: {materi}. Adapun kegiatan akan kami laksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini.', 'Dengan hormat,', 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.', '005', 'penting', 'Perihal', true, 'pilihan', false, false, 10),
  ('sekolah', 'permohonan-pemateri', 'Permohonan Pemateri/Narasumber', 'Memohon kesediaan menjadi pemateri kegiatan.', '[{"key":"materi","label":"Materi yang dimohonkan","type":"textarea","required":true,"placeholder":"Contoh: kepemimpinan dan organisasi siswa"}]'::jsonb, 'Sehubungan dengan akan diselenggarakannya kegiatan {nama_kegiatan}, dengan ini kami mengajukan permohonan kepada Bapak/Ibu untuk menjadi narasumber/pemateri pada kegiatan tersebut.

Materi yang kami mohonkan adalah: {materi}. Adapun kegiatan akan kami laksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini.', 'Dengan hormat,', 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.', '005', 'penting', 'Perihal', true, 'pilihan', false, false, 10),
  ('sekolah', 'pemberitahuan-kegiatan-internal', 'Pemberitahuan Kegiatan Internal', 'Memberitahukan rapat dinas, upacara hari besar, purna siswa, dan kegiatan internal kepada Dewan Guru dan Staf TAS.', '[{"key":"keterangan","label":"Keterangan (ketentuan kehadiran/pakaian)","type":"list","required":false,"placeholder":"Contoh: hadir tepat waktu"}]'::jsonb, 'Mengharap dengan hormat kehadiran Saudara (i) {penerima} SMA Negeri 1 Bancar pada:', '', 'Demikian atas kehadiran Saudara (i) disampaikan terima kasih.', '400.3.8', 'penting', 'Hal', true, 'tidak', false, false, 11),
  ('sekolah', 'surat-umum', 'Surat Umum Terstruktur', 'Surat umum dengan pembuka, isi utama, dan penutup terstruktur.', '[{"key":"isi_utama","label":"Isi utama surat","type":"textarea","required":true,"placeholder":"Tulis isi utama surat"}]'::jsonb, 'Sehubungan dengan kegiatan {nama_kegiatan}, kami menyampaikan surat ini kepada Bapak/Ibu.

{isi_utama}', 'Dengan hormat,', 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.', '005', 'biasa', 'Perihal', false, 'pilihan', false, false, 12),
  ('dwp', 'surat-umum', 'Surat Umum Terstruktur', 'Surat umum dengan pembuka, isi utama, dan penutup terstruktur.', '[{"key":"isi_utama","label":"Isi utama surat","type":"textarea","required":true,"placeholder":"Tulis isi utama surat"}]'::jsonb, 'Sehubungan dengan kegiatan {nama_kegiatan}, kami menyampaikan surat ini kepada Bapak/Ibu.

{isi_utama}', 'Dengan hormat,', 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.', '005', 'biasa', 'Perihal', false, 'pilihan', false, false, 12),
  ('osis', 'surat-umum', 'Surat Umum Terstruktur', 'Surat umum dengan pembuka, isi utama, dan penutup terstruktur.', '[{"key":"isi_utama","label":"Isi utama surat","type":"textarea","required":true,"placeholder":"Tulis isi utama surat"}]'::jsonb, 'Sehubungan dengan kegiatan {nama_kegiatan}, kami menyampaikan surat ini kepada Bapak/Ibu.

{isi_utama}', 'Dengan hormat,', 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.', '005', 'biasa', 'Perihal', false, 'pilihan', false, false, 12)
) as v(unit_slug, slug, name, description, fields, body_template, opening,
       closing, default_code, default_sifat, meta_label, show_detail_table,
       participants_mode, titled, requires_participants, sort_order)
  on v.unit_slug = u.slug
where t.unit_id = u.id and t.slug = v.slug
  and coalesce(t.body_template, '') = '';

-- Policy: semua pengguna login membaca template, Admin TU mengelola.
alter table public.tu_templates enable row level security;
drop policy if exists tu_templates_select on public.tu_templates;
create policy tu_templates_select on public.tu_templates
  for select to authenticated using (true);
drop policy if exists tu_templates_admin_write on public.tu_templates;
create policy tu_templates_admin_write on public.tu_templates
  for all to authenticated
  using (public.tu_is_admin())
  with check (public.tu_is_admin());

-- Pemilik dapat menghapus draft suratnya sendiri (menu Surat Saya).
drop policy if exists tu_letters_delete_draft on public.tu_letters;
create policy tu_letters_delete_draft on public.tu_letters
  for delete to authenticated
  using (created_by = auth.uid() and status = 'draft');


-- ============================================================
-- BAGIAN 06-surat-keluar-impor-agenda.sql
-- ============================================================

-- ============================================================
-- TU SMANCAR — Pembaruan 06: Daftar Surat Keluar + Impor Agenda Lama
-- Jalankan seluruh file ini di Supabase SQL Editor project tu-smancar.
-- Idempoten, berdiri sendiri, aman dijalankan ulang, tidak menghapus data.
--
-- Isi:
-- 1. Kolom creator_name/imported_at/import_source pada tu_letters untuk
--    riwayat lama hasil impor Excel TU (nama pengaju persis dari Excel).
-- 2. RPC tu_outgoing_agenda(): metadata Daftar Surat Keluar (buku agenda)
--    untuk semua pengguna login, termasuk Guru. Hanya metadata tabel
--    (nomor/tanggal/unit/perihal/penerima/pengaju/status); isi surat
--    orang lain tetap tidak bisa dibuka karena RLS tu_letters tidak berubah.
-- 3. RPC tu_import_outgoing_letters(p_rows jsonb): impor agenda lama
--    khusus Admin TU. Nomor persis dari Excel termasuk sisipan desimal
--    (mis. 400.3.8/138.2/101.6.22.6/2026), duplikat nomor dilewati,
--    penghitung nomor berikutnya dinaikkan mengikuti nomor urut
--    tertinggi hasil impor per unit/kode/tahun.
-- ============================================================

alter table public.tu_letters
  add column if not exists creator_name text,
  add column if not exists imported_at timestamptz,
  add column if not exists import_source text;

comment on column public.tu_letters.creator_name is
  'Nama pengaju untuk riwayat lama hasil impor agenda; kosong berarti memakai nama profil pembuat.';
comment on column public.tu_letters.imported_at is
  'Waktu surat lama ini diimpor dari agenda Excel TU; kosong berarti dibuat lewat aplikasi.';

-- ------------------------------------------------------------
-- RPC agenda metadata untuk semua pengguna login
-- ------------------------------------------------------------
-- Drop dulu agar file ini tetap bisa diulang sesudah kolom waktu
-- (created_at/imported_at) ditambahkan ke hasil RPC untuk panel
-- Nomor Surat Terakhir di dashboard.
drop function if exists public.tu_outgoing_agenda();
create function public.tu_outgoing_agenda()
returns table (
  id uuid,
  number_full text,
  letter_date date,
  unit_slug text,
  unit_name text,
  subject text,
  recipient_name text,
  creator_name text,
  applicant_role text,
  status text,
  cancel_reason text,
  classification_code text,
  activity_code text,
  submitted_at timestamptz,
  created_at timestamptz,
  imported_at timestamptz,
  created_by uuid,
  imported boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    l.id,
    l.number_full,
    l.letter_date,
    u.slug,
    u.name,
    l.subject,
    l.recipient_name,
    coalesce(nullif(trim(l.creator_name), ''), p.full_name, 'Pengaju'),
    l.applicant_role,
    l.status,
    l.cancel_reason,
    c.code,
    l.activity_code,
    l.submitted_at,
    l.created_at,
    l.imported_at,
    l.created_by,
    l.imported_at is not null
  from public.tu_letters l
  join public.tu_units u on u.id = l.unit_id
  left join public.tu_classification_codes c
    on c.id = l.classification_code_id
  left join public.tu_profiles p on p.id = l.created_by
  where l.number_full is not null
    and auth.uid() is not null
    and public.tu_current_role() is not null
  order by l.letter_date desc, l.number_full desc;
$$;

revoke all on function public.tu_outgoing_agenda() from public, anon;
grant execute on function public.tu_outgoing_agenda() to authenticated;

comment on function public.tu_outgoing_agenda() is
  'Metadata Daftar Surat Keluar untuk semua pengguna login. Isi surat tetap dilindungi RLS tu_letters.';

-- ------------------------------------------------------------
-- RPC impor agenda lama khusus Admin TU
-- p_rows: jsonb array berisi objek
-- {number_full, letter_date, unit_slug, subject, recipient_name,
--  creator_name, status, classification_code, activity_code}
-- ------------------------------------------------------------
create or replace function public.tu_import_outgoing_letters(p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row jsonb;
  v_unit public.tu_units;
  v_number text;
  v_date date;
  v_status text;
  v_code text;
  v_code_id uuid;
  v_activity text;
  v_parts text[];
  v_seq_text text;
  v_seq numeric;
  v_seq_floor integer;
  v_is_decimal boolean;
  v_year integer;
  v_month integer;
  v_series_key text;
  v_letter_id uuid;
  v_inserted integer := 0;
  v_skipped integer := 0;
begin
  if not public.tu_is_admin() then
    raise exception 'Hanya Admin TU yang dapat mengimpor agenda surat keluar lama.';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'Data impor tidak valid.';
  end if;

  perform set_config('tu.internal', '1', true);

  for v_row in select value from jsonb_array_elements(p_rows)
  loop
    v_number := nullif(trim(coalesce(v_row ->> 'number_full', '')), '');
    if v_number is null then
      v_skipped := v_skipped + 1;
      continue;
    end if;
    if exists (
      select 1 from public.tu_letters
      where lower(trim(number_full)) = lower(v_number)
    ) then
      v_skipped := v_skipped + 1;
      continue;
    end if;

    select * into v_unit
    from public.tu_units
    where slug = nullif(trim(coalesce(v_row ->> 'unit_slug', '')), '');
    if not found then
      select * into v_unit from public.tu_units where slug = 'sekolah';
    end if;
    if v_unit.id is null then
      v_skipped := v_skipped + 1;
      continue;
    end if;

    begin
      v_date := nullif(trim(coalesce(v_row ->> 'letter_date', '')), '')::date;
    exception when others then
      v_date := null;
    end;
    if v_date is null then
      v_skipped := v_skipped + 1;
      continue;
    end if;

    v_status := lower(coalesce(nullif(trim(v_row ->> 'status'), ''), 'diarsipkan'));
    if v_status not in ('diajukan', 'perlu_revisi', 'disetujui_tu',
                        'menunggu_tanda_tangan', 'terbit', 'terkirim',
                        'diarsipkan', 'batal') then
      v_status := 'diarsipkan';
    end if;

    v_parts := string_to_array(v_number, '/');
    v_code := nullif(trim(coalesce(v_row ->> 'classification_code', '')), '');
    v_activity := nullif(trim(coalesce(v_row ->> 'activity_code', '')), '');
    if v_unit.sequence_scope = 'code' then
      v_code := coalesce(v_code, nullif(trim(v_parts[1]), ''));
      v_seq_text := trim(coalesce(v_parts[2], ''));
    elsif v_unit.sequence_scope = 'activity' then
      v_seq_text := trim(coalesce(v_parts[1], ''));
      v_activity := coalesce(v_activity, nullif(trim(v_parts[2]), ''));
    else
      v_seq_text := trim(coalesce(v_parts[1], ''));
    end if;

    if v_seq_text ~ '^[0-9]+([.,][0-9]+)?$' then
      v_seq := replace(v_seq_text, ',', '.')::numeric;
      v_seq_floor := floor(v_seq)::integer;
      v_is_decimal := v_seq <> v_seq_floor;
    else
      v_seq := null;
      v_seq_floor := null;
      v_is_decimal := false;
    end if;

    -- Kode klasifikasi lama yang belum ada dibuatkan agar agenda terbaca
    -- dan surat baru berkode sama melanjutkan urutannya.
    v_code_id := null;
    if v_code is not null then
      select id into v_code_id
      from public.tu_classification_codes
      where unit_id = v_unit.id and code = v_code;
      if v_code_id is null then
        insert into public.tu_classification_codes (unit_id, code, label)
        values (v_unit.id, v_code,
                'Diimpor dari agenda lama (label menunggu konfirmasi TU)')
        on conflict (unit_id, code) do nothing
        returning id into v_code_id;
        if v_code_id is null then
          select id into v_code_id
          from public.tu_classification_codes
          where unit_id = v_unit.id and code = v_code;
        end if;
      end if;
    end if;

    v_year := case when v_unit.reset_period in ('yearly', 'monthly')
                   then extract(year from v_date)::integer end;
    v_month := case when v_unit.reset_period = 'monthly'
                    then extract(month from v_date)::integer end;
    v_series_key := v_unit.slug
      || ':' || case v_unit.sequence_scope
                  when 'code' then coalesce(v_code, '-')
                  when 'activity' then coalesce(v_activity, '-')
                  else '-'
                end
      || ':' || coalesce(v_year::text, 'semua')
      || ':' || coalesce(v_month::text, '-');

    begin
      insert into public.tu_letters (
        unit_id, template_id, classification_code_id, activity_code,
        created_by, creator_name, recipient_name, subject, letter_date,
        location, form_data, status, series_key, sequence_number,
        number_full, submitted_at, issued_at, archived_at,
        cancelled_at, cancel_reason, imported_at, import_source
      ) values (
        v_unit.id, null, v_code_id, v_activity,
        auth.uid(),
        nullif(trim(coalesce(v_row ->> 'creator_name', '')), ''),
        coalesce(trim(v_row ->> 'recipient_name'), ''),
        coalesce(trim(v_row ->> 'subject'), ''),
        v_date,
        'SMA Negeri 1 Bancar',
        jsonb_build_object(
          'activity', coalesce(trim(v_row ->> 'subject'), ''),
          'sifat', 'penting',
          'imported', true
        ),
        v_status,
        v_series_key,
        case when v_is_decimal then null else v_seq_floor end,
        v_number,
        v_date::timestamptz,
        case when v_status in ('terbit', 'terkirim', 'diarsipkan')
             then v_date::timestamptz end,
        case when v_status = 'diarsipkan' then v_date::timestamptz end,
        case when v_status = 'batal' then v_date::timestamptz end,
        case when v_status = 'batal' then 'Diimpor dari agenda lama.' end,
        now(),
        'impor-agenda-excel'
      )
      returning id into v_letter_id;
    exception when unique_violation then
      v_skipped := v_skipped + 1;
      continue;
    end;

    insert into public.tu_letter_status_history
      (letter_id, from_status, to_status, changed_by, note)
    values (v_letter_id, null, v_status, auth.uid(),
            'Diimpor dari agenda surat keluar lama.');

    -- Penghitung berikutnya mengikuti nomor urut tertinggi hasil impor.
    -- Nomor sisipan desimal 138.2 dihitung sebagai 138.
    if v_seq_floor is not null and v_seq_floor > 0 then
      insert into public.tu_number_counters (
        series_key, unit_id, classification_code_id, activity_code,
        period_year, period_month, last_number
      ) values (
        v_series_key, v_unit.id, v_code_id, v_activity,
        v_year, v_month, v_seq_floor
      )
      on conflict (series_key) do update
        set last_number = greatest(
              public.tu_number_counters.last_number, excluded.last_number),
            updated_at = now();
    end if;

    v_inserted := v_inserted + 1;
  end loop;

  insert into public.tu_audit_logs (actor_id, action, entity, metadata)
  values (auth.uid(), 'import_outgoing_agenda', 'tu_letters',
          jsonb_build_object('inserted', v_inserted,
                             'skipped_duplicates', v_skipped));

  return jsonb_build_object(
    'inserted', v_inserted,
    'skipped_duplicates', v_skipped
  );
end;
$$;

revoke all on function public.tu_import_outgoing_letters(jsonb) from public, anon;
grant execute on function public.tu_import_outgoing_letters(jsonb) to authenticated;

comment on function public.tu_import_outgoing_letters(jsonb) is
  'Impor agenda surat keluar lama dari Excel khusus Admin TU; duplikat nomor dilewati dan penghitung nomor diperbarui.';

-- ============================================================
-- BAGIAN 07-template-terbaru-kop-provinsi.sql
-- ============================================================

-- ============================================================
-- TU SMANCAR — Pembaruan 07: Template terbaru Admin TU dan
-- kop logo Provinsi Jawa Timur
-- Jalankan seluruh isi file ini di SQL Editor Supabase
-- project tu-smancar. Aman dijalankan ulang (idempoten),
-- berdiri sendiri sesudah SQL 01-06, dan tidak menghapus data.
--
-- Isi:
-- 1. Kolom gaya meta template (standar/pemberitahuan/judul/SPPD)
--    dan mode blok penandatangan.
-- 2. Kode klasifikasi dari template terbaru Admin TU:
--    400.3.10.8, 400.3.10.1, 400.3.12.1, 400.3.10, 000.1.2.3.
--    Kode lama 400.3.8 tidak dihapus agar riwayat tetap terbaca.
-- 3. Template baru lolos butuh menerima/melepas PNS, keterangan
--    penelitian, menerima siswa pindah, SPPD, dan laporan perjalanan dinas.
-- 4. Pemberitahuan Kegiatan Internal dan Permohonan Pemateri
--    diperbarui hanya bila masih persis redaksi bawaan lama;
--    redaksi yang sudah diubah Admin TU tidak ditimpa.
-- 5. Kop unit Sekolah diperbarui ke teks resmi template terbaru
--    dan penanda logo provinsi. Logo SMA Negeri 1 Bancar tetap
--    identitas aplikasi, bukan kop surat. Logo kop unggahan
--    Admin (letterhead.logo_path) dipertahankan.
--
-- Tanda berhasil di query terakhir:
-- kolom_template_07 = 2, kode_template_terbaru = 5,
-- template_baru_07 = 6, template_berredaksi >= 18,
-- kop_sekolah_provinsi = 1,
--   template_sppd = 1, template_spd_lama = 0,
--   meta_sppd = 1, meta_identitas = 5.
-- ============================================================

alter table public.tu_templates
  add column if not exists meta_style text not null default 'standar',
  add column if not exists signatory_mode text not null default 'unit';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'tu_templates_meta_style_check'
  ) then
    alter table public.tu_templates
      add constraint tu_templates_meta_style_check
      check (meta_style in ('standar', 'pemberitahuan', 'judul', 'spd'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'tu_templates_signatory_mode_check'
  ) then
    alter table public.tu_templates
      add constraint tu_templates_signatory_mode_check
      check (signatory_mode in ('unit', 'none'));
  end if;
end;
$$;

comment on column public.tu_templates.meta_style is
  'Gaya meta surat: standar, pemberitahuan Admin TU, judul tengah, atau SPPD.';
comment on column public.tu_templates.signatory_mode is
  'unit = tampilkan blok penandatangan unit; none = tanpa blok penandatangan unit.';

-- Kode klasifikasi template terbaru. Label mengikuti pemakaian
-- pada arsip dan tetap dapat diubah Admin TU di Pengaturan.
insert into public.tu_classification_codes (unit_id, code, label)
select u.id, v.code, v.label
from public.tu_units u
join (values
  ('400.3.10.8', 'Pemberitahuan dan undangan kegiatan'),
  ('400.3.10.1', 'Lolos butuh dan mutasi pegawai'),
  ('400.3.12.1', 'Penerimaan siswa pindah'),
  ('400.3.10', 'Perjalanan dinas'),
  ('000.1.2.3', 'Surat perintah tugas')
) as v(code, label) on true
where u.slug = 'sekolah'
on conflict (unit_id, code) do nothing;

-- Baris template baru dan baris pembaruan yang belum ada.
insert into public.tu_templates
  (unit_id, slug, name, description, fields, body_template, opening,
   closing, default_code, default_sifat, meta_label, meta_style,
   signatory_mode, show_detail_table, participants_mode, titled,
   requires_participants, sort_order)
select u.id, v.slug, v.name, v.description, v.fields, v.body_template,
  v.opening, v.closing, v.default_code, v.default_sifat, v.meta_label,
  v.meta_style, v.signatory_mode, v.show_detail_table,
  v.participants_mode, v.titled, v.requires_participants, v.sort_order
from public.tu_units u
join (values
  ('sekolah', 'pemberitahuan-kegiatan-internal', 'Pemberitahuan Kegiatan Internal', 'Memberitahukan rapat dinas, upacara hari besar, IHT, dan kegiatan internal kepada Bapak/Ibu Guru dan Staf TAS, mengikuti template terbaru Admin TU.', '[{"key":"dasar_pemberitahuan","label":"Dasar pemberitahuan (bila ada)","type":"textarea","required":false,"placeholder":"Contoh: Menindaklanjuti nota dinas ... nomor ... tanggal ... perihal ..., dengan ini"},{"key":"keterangan","label":"Keterangan (ketentuan kehadiran/pakaian)","type":"list","required":false,"placeholder":"Contoh: dimohon hadir tepat waktu"},{"key":"lampiran_teks","label":"Lampiran pada meta surat","type":"text","required":false,"placeholder":"Contoh: - (-) lembar"},{"key":"tempat_penerima","label":"Tempat penerima","type":"text","required":false,"placeholder":"Contoh: Bancar"}]'::jsonb, '{dasar_pemberitahuan} mengharap kehadiran {penerima} SMA Negeri 1 Bancar Tuban pada:', 'Dengan hormat,', 'Demikian, atas perhatian dan kehadiran Bapak/Ibu disampaikan terima kasih.', '400.3.10.8', 'biasa', 'Perihal', 'pemberitahuan', 'unit', true, 'tidak', false, false, 11),
  ('sekolah', 'permohonan-pemateri', 'Permohonan Pemateri/Narasumber', 'Memohon kesediaan menjadi pemateri/narasumber kegiatan, mengikuti format permohonan pemateri IHT Admin TU.', '[{"key":"tujuan_kegiatan","label":"Tujuan/latar belakang kegiatan","type":"textarea","required":true,"placeholder":"Contoh: peningkatan kompetensi tenaga pendidik"},{"key":"materi","label":"Materi yang dimohonkan","type":"textarea","required":false,"placeholder":"Contoh: pembelajaran mendalam"},{"key":"lampiran_teks","label":"Lampiran pada meta surat","type":"text","required":false,"placeholder":"Contoh: 1 (satu) lembar"},{"key":"tempat_penerima","label":"Tempat penerima","type":"text","required":false,"placeholder":"Contoh: Tuban"}]'::jsonb, 'Dalam rangka {tujuan_kegiatan} pada SMA Negeri 1 Bancar Tuban, maka kami bermaksud mengadakan kegiatan {nama_kegiatan}. Sehubungan dengan hal tersebut dengan ini kami mengajukan permohonan kepada Bapak/Ibu untuk menjadi nara sumber/pemateri pada kegiatan tersebut.

Materi yang kami mohonkan adalah: {materi}. Adapun kegiatan akan kami laksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini.', 'Dengan hormat,', 'Demikian, atas perhatian dan kesediaan Bapak/Ibu kami sampaikan terima kasih.', '400.3.10.8', 'biasa', 'Perihal', 'pemberitahuan', 'unit', true, 'pilihan', false, false, 10),
  ('osis', 'permohonan-pemateri', 'Permohonan Pemateri/Narasumber', 'Memohon kesediaan menjadi pemateri/narasumber kegiatan, mengikuti format permohonan pemateri IHT Admin TU.', '[{"key":"tujuan_kegiatan","label":"Tujuan/latar belakang kegiatan","type":"textarea","required":true,"placeholder":"Contoh: peningkatan kompetensi tenaga pendidik"},{"key":"materi","label":"Materi yang dimohonkan","type":"textarea","required":false,"placeholder":"Contoh: pembelajaran mendalam"},{"key":"lampiran_teks","label":"Lampiran pada meta surat","type":"text","required":false,"placeholder":"Contoh: 1 (satu) lembar"},{"key":"tempat_penerima","label":"Tempat penerima","type":"text","required":false,"placeholder":"Contoh: Tuban"}]'::jsonb, 'Dalam rangka {tujuan_kegiatan} pada SMA Negeri 1 Bancar Tuban, maka kami bermaksud mengadakan kegiatan {nama_kegiatan}. Sehubungan dengan hal tersebut dengan ini kami mengajukan permohonan kepada Bapak/Ibu untuk menjadi nara sumber/pemateri pada kegiatan tersebut.

Materi yang kami mohonkan adalah: {materi}. Adapun kegiatan akan kami laksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini.', 'Dengan hormat,', 'Demikian, atas perhatian dan kesediaan Bapak/Ibu kami sampaikan terima kasih.', '400.3.10.8', 'biasa', 'Perihal', 'pemberitahuan', 'unit', true, 'pilihan', false, false, 10),
  ('sekolah', 'lolos-butuh-menerima-pns', 'Surat Pernyataan Lolos Butuh/Kesediaan Menerima PNS', 'Menyatakan kesediaan menerima mutasi Pegawai Negeri Sipil ke SMA Negeri 1 Bancar.', '[{"key":"pegawai_nama","label":"Nama pegawai yang diterima","type":"text","required":true,"placeholder":"Contoh: Nama Pegawai Contoh, S.Pd."},{"key":"pegawai_nip","label":"NIP pegawai","type":"text","required":true,"placeholder":"Contoh: 19xxxxxxxxxxxxxx"},{"key":"pegawai_pangkat","label":"Pangkat/golongan pegawai","type":"text","required":true,"placeholder":"Contoh: Penata Muda Tingkat I, III/b"},{"key":"pegawai_jabatan","label":"Jabatan pegawai","type":"text","required":true,"placeholder":"Contoh: Ahli Pertama - Guru Sejarah"},{"key":"pegawai_unit","label":"Unit kerja asal pegawai","type":"text","required":true,"placeholder":"Contoh: SMA Negeri Contoh"},{"key":"alasan_mutasi","label":"Alasan menerima mutasi","type":"textarea","required":true,"placeholder":"Contoh: 1. Terdapat kekurangan guru mata pelajaran ..."}]'::jsonb, 'Yang bertanda tangan di bawah ini:
Nama : {nama_penandatangan}
NIP : {nip_penandatangan}
Pangkat/Gol. Ruang : {pangkat_penandatangan}
Jabatan : Kepala Sekolah
Unit Kerja : SMA Negeri 1 Bancar Tuban

dengan ini menyatakan tidak keberatan untuk menerima Pegawai Negeri Sipil yang tersebut di bawah ini:
Nama : {pegawai_nama}
NIP : {pegawai_nip}
Pangkat/Gol. Ruang : {pegawai_pangkat}
Jabatan : {pegawai_jabatan}
Unit Kerja : {pegawai_unit}

Untuk mutasi ke SMA Negeri 1 Bancar Tuban dengan alasan:
{alasan_mutasi}', '', 'Demikian surat pernyataan kami buat untuk dipergunakan sebagaimana mestinya.', '400.3.10.1', 'biasa', 'Perihal', 'judul', 'unit', false, 'tidak', true, false, 13),
  ('sekolah', 'lolos-butuh-melepas-pns', 'Surat Pernyataan Lolos Butuh Melepas PNS', 'Menyatakan tidak keberatan melepas Pegawai Negeri Sipil untuk mutasi ke sekolah lain.', '[{"key":"dasar_lolos_butuh","label":"Dasar surat kesediaan menerima","type":"textarea","required":true,"placeholder":"Contoh: Surat Keterangan Lolos Butuh/Kesediaan Menerima dari SMA Negeri Contoh Nomor ... tanggal ..."},{"key":"pegawai_nama","label":"Nama pegawai yang dilepas","type":"text","required":true,"placeholder":"Contoh: Nama Pegawai Contoh, S.Pd."},{"key":"pegawai_nip","label":"NIP pegawai","type":"text","required":true,"placeholder":"Contoh: 19xxxxxxxxxxxxxx"},{"key":"pegawai_pangkat","label":"Pangkat/golongan pegawai","type":"text","required":true,"placeholder":"Contoh: Penata Muda Tingkat I, III/b"},{"key":"pegawai_jabatan","label":"Jabatan pegawai","type":"text","required":true,"placeholder":"Contoh: Guru Ahli Pertama - Guru Biologi"},{"key":"sekolah_tujuan","label":"Sekolah/unit tujuan mutasi","type":"text","required":true,"placeholder":"Contoh: SMA Negeri Contoh"},{"key":"alasan_mutasi","label":"Alasan mutasi","type":"text","required":false,"placeholder":"Contoh: atas permintaan sendiri"}]'::jsonb, 'Berdasarkan {dasar_lolos_butuh} yang bertanda tangan di bawah ini:
Nama : {nama_penandatangan}
NIP : {nip_penandatangan}
Pangkat/Gol. Ruang : {pangkat_penandatangan}
Jabatan : Kepala Sekolah
Unit Kerja : SMA Negeri 1 Bancar, Kabupaten Tuban

Dengan ini menyatakan tidak keberatan untuk melepas Pegawai Negeri Sipil (PNS) yang tersebut di bawah ini:
Nama : {pegawai_nama}
NIP : {pegawai_nip}
Pangkat/Gol. Ruang : {pegawai_pangkat}
Jabatan : {pegawai_jabatan}
Unit Kerja : SMA Negeri 1 Bancar, Kabupaten Tuban

Untuk mutasi penempatan ke {sekolah_tujuan} {alasan_mutasi}.', '', 'Demikian surat pernyataan kami buat untuk dipergunakan sebagaimana mestinya.', '400.3.10.1', 'biasa', 'Perihal', 'judul', 'unit', false, 'tidak', true, false, 14),
  ('sekolah', 'keterangan-penelitian', 'Surat Keterangan Penelitian', 'Menerangkan mahasiswa telah melaksanakan penelitian di SMA Negeri 1 Bancar.', '[{"key":"peneliti_nama","label":"Nama peneliti","type":"text","required":true,"placeholder":"Contoh: Nama Mahasiswa Contoh"},{"key":"peneliti_ttl","label":"Tempat dan tanggal lahir peneliti","type":"text","required":true,"placeholder":"Contoh: Tuban, 1 Januari 2000"},{"key":"peneliti_jk","label":"Jenis kelamin peneliti","type":"select","required":true,"placeholder":"Pilih jenis kelamin","options":["Laki-laki","Perempuan"]},{"key":"peneliti_universitas","label":"Nama universitas","type":"text","required":true,"placeholder":"Contoh: Universitas Contoh"},{"key":"peneliti_prodi","label":"Fakultas/program studi","type":"text","required":true,"placeholder":"Contoh: S1 - Pendidikan"},{"key":"peneliti_nim","label":"NIM/angkatan","type":"text","required":true,"placeholder":"Contoh: 20xxxxxxxx"},{"key":"peneliti_alamat","label":"Alamat peneliti","type":"textarea","required":true,"placeholder":"Contoh: Desa Contoh, Kecamatan Bancar, Kabupaten Tuban"},{"key":"judul_penelitian","label":"Judul penelitian","type":"textarea","required":true,"placeholder":"Contoh: Judul penelitian contoh"},{"key":"waktu_penelitian","label":"Waktu pelaksanaan penelitian","type":"text","required":true,"placeholder":"Contoh: 22 Mei 2026 s.d. 22 Juni 2026"}]'::jsonb, 'Yang bertanda tangan di bawah ini:
Nama : {nama_penandatangan}
NIP : {nip_penandatangan}
Pangkat, Gol./Ruang : {pangkat_penandatangan}
Jabatan : Kepala Sekolah
Unit Kerja : SMA Negeri 1 Bancar Tuban

Menerangkan dengan sesungguhnya bahwa:
Nama : {peneliti_nama}
Tempat dan Tanggal Lahir : {peneliti_ttl}
Jenis Kelamin : {peneliti_jk}
Nama Universitas : {peneliti_universitas}
Fakultas/Prodi : {peneliti_prodi}
NIM/Angkatan : {peneliti_nim}
Alamat : {peneliti_alamat}

bahwa yang bersangkutan tersebut di atas benar-benar telah melaksanakan penelitian di SMA Negeri 1 Bancar terhitung mulai tanggal {waktu_penelitian} dengan mengambil judul “{judul_penelitian}”.', '', 'Demikian surat keterangan ini dibuat dengan penuh tanggung jawab dengan mengingat sumpah jabatan dan untuk digunakan sebagaimana mestinya.', '420', 'biasa', 'Perihal', 'judul', 'unit', false, 'tidak', true, false, 15),
  ('sekolah', 'pernyataan-menerima-siswa-pindah', 'Surat Pernyataan Kesediaan Menerima Siswa Pindah', 'Menyatakan kesediaan menerima kepindahan siswa ke SMA Negeri 1 Bancar.', '[{"key":"siswa_nama","label":"Nama siswa","type":"text","required":true,"placeholder":"Contoh: Nama Siswa Contoh"},{"key":"siswa_ttl","label":"Tempat/tanggal lahir siswa","type":"text","required":true,"placeholder":"Contoh: Tuban, 1 Januari 2010"},{"key":"siswa_kelas","label":"Kelas","type":"text","required":true,"placeholder":"Contoh: X"},{"key":"siswa_jk","label":"Jenis kelamin siswa","type":"select","required":true,"placeholder":"Pilih jenis kelamin","options":["Laki-laki","Perempuan"]},{"key":"siswa_asal_sekolah","label":"Asal sekolah","type":"text","required":true,"placeholder":"Contoh: SMA Negeri Contoh"},{"key":"siswa_alamat","label":"Alamat rumah siswa","type":"textarea","required":true,"placeholder":"Contoh: Desa Contoh, Kecamatan Bancar, Kabupaten Tuban"},{"key":"alasan_pindah","label":"Alasan pindah/mutasi","type":"textarea","required":true,"placeholder":"Contoh: - Permintaan orang tua\n- Lebih dekat dengan sekolah"}]'::jsonb, 'Yang bertanda tangan di bawah ini:
Nama : {nama_penandatangan}
NIP : {nip_penandatangan}
Pangkat/Gol. Ruang : {pangkat_penandatangan}
Jabatan : Kepala Sekolah
Unit Kerja : SMA Negeri 1 Bancar Tuban

dengan ini menyatakan tidak keberatan menerima kepindahan dari:
Nama Siswa : {siswa_nama}
Tempat/Tanggal Lahir : {siswa_ttl}
Kelas : {siswa_kelas}
Jenis Kelamin : {siswa_jk}
Asal Sekolah : {siswa_asal_sekolah}
Alamat Rumah : {siswa_alamat}
Alasan Pindah/Mutasi : {alasan_pindah}

sebagai siswa di SMA Negeri 1 Bancar Tuban karena masih ada tempat.', '', 'Demikian surat pernyataan ini kami buat dengan sebenar-benarnya untuk dapat dipergunakan sebagaimana mestinya.', '400.3.12.1', 'biasa', 'Perihal', 'judul', 'unit', false, 'tidak', true, false, 16),
  ('sekolah', 'surat-perjalanan-dinas', 'Surat Perintah Perjalanan Dinas (SPPD)', 'Formulir Surat Perintah Perjalanan Dinas beserta pengesahan berangkat/tiba dan catatan perjalanan.', '[{"key":"lembar_ke","label":"Lembar ke","type":"text","required":false,"placeholder":"Contoh: 1"},{"key":"kuasa_pengguna_anggaran","label":"Kuasa Pengguna Anggaran","type":"text","required":true,"placeholder":"Contoh: Nama Kepala Sekolah Contoh"},{"key":"pegawai_nama_nip","label":"Nama/NIP pegawai yang melaksanakan perjalanan dinas","type":"text","required":true,"placeholder":"Contoh: Nama Pegawai Contoh / 19xxxxxxxxxxxxxx"},{"key":"pegawai_pangkat","label":"Pangkat dan golongan pegawai","type":"text","required":false,"placeholder":"Contoh: Penata Muda, III/a"},{"key":"pegawai_jabatan_instansi","label":"Jabatan/instansi pegawai","type":"text","required":true,"placeholder":"Contoh: Operator Layanan Operasional/SMAN 1 Bancar"},{"key":"tingkat_biaya","label":"Tingkat biaya perjalanan dinas","type":"text","required":false,"placeholder":"Contoh: -"},{"key":"maksud_perjalanan","label":"Maksud perjalanan dinas","type":"textarea","required":true,"placeholder":"Contoh: melaksanakan tugas dalam rangka ..."},{"key":"alat_angkutan","label":"Alat angkutan yang dipergunakan","type":"text","required":true,"placeholder":"Contoh: Kendaraan sepeda motor"},{"key":"tempat_berangkat","label":"Tempat berangkat","type":"text","required":true,"placeholder":"Contoh: SMA Negeri 1 Bancar - Kab. Tuban"},{"key":"tempat_tujuan","label":"Tempat tujuan","type":"text","required":true,"placeholder":"Contoh: Kantor Cabang Dinas Pendidikan Wilayah Bojonegoro di Tuban"},{"key":"lama_perjalanan","label":"Lamanya perjalanan dinas","type":"text","required":true,"placeholder":"Contoh: 1 hari"},{"key":"tanggal_berangkat","label":"Tanggal berangkat","type":"date","required":true,"placeholder":""},{"key":"tanggal_kembali","label":"Tanggal harus kembali/tiba","type":"date","required":true,"placeholder":""},{"key":"pengikut","label":"Pengikut (nama, tanggal lahir, keterangan)","type":"textarea","required":false,"placeholder":"Contoh: tidak ada"},{"key":"pembebanan_instansi","label":"Pembebanan anggaran: instansi","type":"text","required":false,"placeholder":"Contoh: SMA Negeri 1 Bancar"},{"key":"pembebanan_akun","label":"Pembebanan anggaran: akun/kode rekening","type":"text","required":false,"placeholder":"Contoh: Kode rekening ..."},{"key":"keterangan_lain","label":"Keterangan lain-lain/dasar tugas","type":"textarea","required":false,"placeholder":"Contoh: Dasar: tugas pokok sebagai ..."},{"key":"pengesahan_perjalanan","label":"Pengesahan berangkat/tiba dan catatan perjalanan","type":"textarea","required":false,"placeholder":"Contoh: I. Berangkat dari ... ke ... pada tanggal ..."}]'::jsonb, '1. Kuasa Pengguna Anggaran : {kuasa_pengguna_anggaran}
2. Nama/NIP Pegawai yang melaksanakan Perjalanan Dinas : {pegawai_nama_nip}
3. Pangkat dan Golongan : {pegawai_pangkat}
Jabatan/Instansi : {pegawai_jabatan_instansi}
Tingkat Biaya Perjalanan Dinas : {tingkat_biaya}
4. Maksud Perjalanan Dinas : {maksud_perjalanan}
5. Alat Angkutan yang dipergunakan : {alat_angkutan}
6. Tempat berangkat : {tempat_berangkat}
Tempat tujuan : {tempat_tujuan}
7. Lamanya Perjalanan Dinas : {lama_perjalanan}
Tanggal Berangkat : {tanggal_berangkat}
Tanggal Harus Kembali/Tiba di Tempat : {tanggal_kembali}
8. Pengikut : {pengikut}
9. Pembebanan Anggaran
Instansi : {pembebanan_instansi}
Akun : {pembebanan_akun}
10. Keterangan lain-lain : {keterangan_lain}

Dikeluarkan di : Bancar
Tanggal : {tanggal_surat}
Kuasa Pengguna Anggaran : {kuasa_pengguna_anggaran}

Pengesahan berangkat/tiba:
{pengesahan_perjalanan}

Catatan lain-lain dan perhatian: Pengguna Anggaran/Kuasa Pengguna Anggaran/Pejabat Pembuat Komitmen yang menerbitkan Surat Perintah Perjalanan Dinas (SPPD), pegawai yang melakukan perjalanan dinas, para pejabat yang mengesahkan tanggal berangkat/tiba, serta bendahara pengeluaran bertanggung jawab berdasarkan peraturan-peraturan Keuangan Negara, apabila Negara menderita rugi akibat kesalahan, kelalaian, dan kealpaannya.', '', '', '400.3.10', 'biasa', 'Perihal', 'spd', 'unit', false, 'tidak', true, false, 17),
  ('sekolah', 'laporan-perjalanan-dinas', 'Laporan Perjalanan Dinas', 'Laporan hasil perjalanan dinas berdasarkan Surat Perintah Tugas Kepala SMA Negeri 1 Bancar.', '[{"key":"nomor_spt","label":"Nomor Surat Perintah Tugas","type":"text","required":true,"placeholder":"Contoh: 000.1.2.3/.../101.6.22.6/2026"},{"key":"maksud_tujuan","label":"Maksud dan tujuan","type":"textarea","required":true,"placeholder":"Contoh: melaksanakan tugas dalam rangka ..."},{"key":"waktu_perjalanan","label":"Waktu perjalanan","type":"text","required":true,"placeholder":"Contoh: 1 (satu) hari, Kamis, 3 Desember 2026"},{"key":"nama_petugas","label":"Nama petugas","type":"text","required":true,"placeholder":"Contoh: Nama Petugas Contoh"},{"key":"nip_petugas","label":"NIP petugas","type":"text","required":false,"placeholder":"Contoh: 19xxxxxxxxxxxxxx"},{"key":"daerah_tujuan","label":"Daerah tujuan/pertemuan","type":"text","required":true,"placeholder":"Contoh: Dinas Pendidikan Provinsi Jawa Timur"},{"key":"petunjuk_arahan","label":"Petunjuk/arahan yang diberikan","type":"textarea","required":false,"placeholder":"Contoh: -"},{"key":"tujuan_laporan","label":"Tujuan","type":"textarea","required":true,"placeholder":"Contoh: mengikuti kegiatan ..."},{"key":"saran_tindakan","label":"Saran/tindakan","type":"textarea","required":false,"placeholder":"Contoh: -"},{"key":"lain_lain","label":"Lain-lain","type":"textarea","required":false,"placeholder":"Contoh: -"}]'::jsonb, 'DASAR : Surat Perintah Tugas Kepala SMA Negeri 1 Bancar
Nomor : {nomor_spt}
MAKSUD DAN TUJUAN : {maksud_tujuan}
WAKTU PERJALANAN : {waktu_perjalanan}
NAMA PETUGAS : {nama_petugas}
DAERAH TUJUAN/PERTEMUAN : {daerah_tujuan}
PETUNJUK/ARAHAN YANG DIBERIKAN : {petunjuk_arahan}
TUJUAN : {tujuan_laporan}
SARAN/TINDAKAN : {saran_tindakan}
LAIN-LAIN : {lain_lain}

Bancar, {tanggal_surat}
Yang Bertanggungjawab,


{nama_petugas}
NIP. {nip_petugas}', '', '', '000.1.2.3', 'biasa', 'Perihal', 'judul', 'none', false, 'tidak', true, false, 18)
) as v(unit_slug, slug, name, description, fields, body_template, opening,
       closing, default_code, default_sifat, meta_label, meta_style,
       signatory_mode, show_detail_table, participants_mode, titled,
       requires_participants, sort_order)
  on v.unit_slug = u.slug
on conflict (unit_id, slug) do nothing;

-- Isi/perbarui hanya template kosong atau dua template lama yang
-- masih persis bawaan sebelum arsip terbaru. Template baru yang
-- sudah diubah Admin tidak ditimpa karena body-nya tidak kosong
-- dan slug-nya tidak termasuk dua pengecualian bawaan lama.
update public.tu_templates t
set name = v.name,
    description = v.description,
    fields = v.fields,
    body_template = v.body_template,
    opening = v.opening,
    closing = v.closing,
    default_code = v.default_code,
    default_sifat = v.default_sifat,
    meta_label = v.meta_label,
    meta_style = v.meta_style,
    signatory_mode = v.signatory_mode,
    show_detail_table = v.show_detail_table,
    participants_mode = v.participants_mode,
    titled = v.titled,
    requires_participants = v.requires_participants,
    sort_order = v.sort_order,
    updated_at = now()
from public.tu_units u
join (values
  ('sekolah', 'pemberitahuan-kegiatan-internal', 'Pemberitahuan Kegiatan Internal', 'Memberitahukan rapat dinas, upacara hari besar, IHT, dan kegiatan internal kepada Bapak/Ibu Guru dan Staf TAS, mengikuti template terbaru Admin TU.', '[{"key":"dasar_pemberitahuan","label":"Dasar pemberitahuan (bila ada)","type":"textarea","required":false,"placeholder":"Contoh: Menindaklanjuti nota dinas ... nomor ... tanggal ... perihal ..., dengan ini"},{"key":"keterangan","label":"Keterangan (ketentuan kehadiran/pakaian)","type":"list","required":false,"placeholder":"Contoh: dimohon hadir tepat waktu"},{"key":"lampiran_teks","label":"Lampiran pada meta surat","type":"text","required":false,"placeholder":"Contoh: - (-) lembar"},{"key":"tempat_penerima","label":"Tempat penerima","type":"text","required":false,"placeholder":"Contoh: Bancar"}]'::jsonb, '{dasar_pemberitahuan} mengharap kehadiran {penerima} SMA Negeri 1 Bancar Tuban pada:', 'Dengan hormat,', 'Demikian, atas perhatian dan kehadiran Bapak/Ibu disampaikan terima kasih.', '400.3.10.8', 'biasa', 'Perihal', 'pemberitahuan', 'unit', true, 'tidak', false, false, 11),
  ('sekolah', 'permohonan-pemateri', 'Permohonan Pemateri/Narasumber', 'Memohon kesediaan menjadi pemateri/narasumber kegiatan, mengikuti format permohonan pemateri IHT Admin TU.', '[{"key":"tujuan_kegiatan","label":"Tujuan/latar belakang kegiatan","type":"textarea","required":true,"placeholder":"Contoh: peningkatan kompetensi tenaga pendidik"},{"key":"materi","label":"Materi yang dimohonkan","type":"textarea","required":false,"placeholder":"Contoh: pembelajaran mendalam"},{"key":"lampiran_teks","label":"Lampiran pada meta surat","type":"text","required":false,"placeholder":"Contoh: 1 (satu) lembar"},{"key":"tempat_penerima","label":"Tempat penerima","type":"text","required":false,"placeholder":"Contoh: Tuban"}]'::jsonb, 'Dalam rangka {tujuan_kegiatan} pada SMA Negeri 1 Bancar Tuban, maka kami bermaksud mengadakan kegiatan {nama_kegiatan}. Sehubungan dengan hal tersebut dengan ini kami mengajukan permohonan kepada Bapak/Ibu untuk menjadi nara sumber/pemateri pada kegiatan tersebut.

Materi yang kami mohonkan adalah: {materi}. Adapun kegiatan akan kami laksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini.', 'Dengan hormat,', 'Demikian, atas perhatian dan kesediaan Bapak/Ibu kami sampaikan terima kasih.', '400.3.10.8', 'biasa', 'Perihal', 'pemberitahuan', 'unit', true, 'pilihan', false, false, 10),
  ('osis', 'permohonan-pemateri', 'Permohonan Pemateri/Narasumber', 'Memohon kesediaan menjadi pemateri/narasumber kegiatan, mengikuti format permohonan pemateri IHT Admin TU.', '[{"key":"tujuan_kegiatan","label":"Tujuan/latar belakang kegiatan","type":"textarea","required":true,"placeholder":"Contoh: peningkatan kompetensi tenaga pendidik"},{"key":"materi","label":"Materi yang dimohonkan","type":"textarea","required":false,"placeholder":"Contoh: pembelajaran mendalam"},{"key":"lampiran_teks","label":"Lampiran pada meta surat","type":"text","required":false,"placeholder":"Contoh: 1 (satu) lembar"},{"key":"tempat_penerima","label":"Tempat penerima","type":"text","required":false,"placeholder":"Contoh: Tuban"}]'::jsonb, 'Dalam rangka {tujuan_kegiatan} pada SMA Negeri 1 Bancar Tuban, maka kami bermaksud mengadakan kegiatan {nama_kegiatan}. Sehubungan dengan hal tersebut dengan ini kami mengajukan permohonan kepada Bapak/Ibu untuk menjadi nara sumber/pemateri pada kegiatan tersebut.

Materi yang kami mohonkan adalah: {materi}. Adapun kegiatan akan kami laksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini.', 'Dengan hormat,', 'Demikian, atas perhatian dan kesediaan Bapak/Ibu kami sampaikan terima kasih.', '400.3.10.8', 'biasa', 'Perihal', 'pemberitahuan', 'unit', true, 'pilihan', false, false, 10),
  ('sekolah', 'lolos-butuh-menerima-pns', 'Surat Pernyataan Lolos Butuh/Kesediaan Menerima PNS', 'Menyatakan kesediaan menerima mutasi Pegawai Negeri Sipil ke SMA Negeri 1 Bancar.', '[{"key":"pegawai_nama","label":"Nama pegawai yang diterima","type":"text","required":true,"placeholder":"Contoh: Nama Pegawai Contoh, S.Pd."},{"key":"pegawai_nip","label":"NIP pegawai","type":"text","required":true,"placeholder":"Contoh: 19xxxxxxxxxxxxxx"},{"key":"pegawai_pangkat","label":"Pangkat/golongan pegawai","type":"text","required":true,"placeholder":"Contoh: Penata Muda Tingkat I, III/b"},{"key":"pegawai_jabatan","label":"Jabatan pegawai","type":"text","required":true,"placeholder":"Contoh: Ahli Pertama - Guru Sejarah"},{"key":"pegawai_unit","label":"Unit kerja asal pegawai","type":"text","required":true,"placeholder":"Contoh: SMA Negeri Contoh"},{"key":"alasan_mutasi","label":"Alasan menerima mutasi","type":"textarea","required":true,"placeholder":"Contoh: 1. Terdapat kekurangan guru mata pelajaran ..."}]'::jsonb, 'Yang bertanda tangan di bawah ini:
Nama : {nama_penandatangan}
NIP : {nip_penandatangan}
Pangkat/Gol. Ruang : {pangkat_penandatangan}
Jabatan : Kepala Sekolah
Unit Kerja : SMA Negeri 1 Bancar Tuban

dengan ini menyatakan tidak keberatan untuk menerima Pegawai Negeri Sipil yang tersebut di bawah ini:
Nama : {pegawai_nama}
NIP : {pegawai_nip}
Pangkat/Gol. Ruang : {pegawai_pangkat}
Jabatan : {pegawai_jabatan}
Unit Kerja : {pegawai_unit}

Untuk mutasi ke SMA Negeri 1 Bancar Tuban dengan alasan:
{alasan_mutasi}', '', 'Demikian surat pernyataan kami buat untuk dipergunakan sebagaimana mestinya.', '400.3.10.1', 'biasa', 'Perihal', 'judul', 'unit', false, 'tidak', true, false, 13),
  ('sekolah', 'lolos-butuh-melepas-pns', 'Surat Pernyataan Lolos Butuh Melepas PNS', 'Menyatakan tidak keberatan melepas Pegawai Negeri Sipil untuk mutasi ke sekolah lain.', '[{"key":"dasar_lolos_butuh","label":"Dasar surat kesediaan menerima","type":"textarea","required":true,"placeholder":"Contoh: Surat Keterangan Lolos Butuh/Kesediaan Menerima dari SMA Negeri Contoh Nomor ... tanggal ..."},{"key":"pegawai_nama","label":"Nama pegawai yang dilepas","type":"text","required":true,"placeholder":"Contoh: Nama Pegawai Contoh, S.Pd."},{"key":"pegawai_nip","label":"NIP pegawai","type":"text","required":true,"placeholder":"Contoh: 19xxxxxxxxxxxxxx"},{"key":"pegawai_pangkat","label":"Pangkat/golongan pegawai","type":"text","required":true,"placeholder":"Contoh: Penata Muda Tingkat I, III/b"},{"key":"pegawai_jabatan","label":"Jabatan pegawai","type":"text","required":true,"placeholder":"Contoh: Guru Ahli Pertama - Guru Biologi"},{"key":"sekolah_tujuan","label":"Sekolah/unit tujuan mutasi","type":"text","required":true,"placeholder":"Contoh: SMA Negeri Contoh"},{"key":"alasan_mutasi","label":"Alasan mutasi","type":"text","required":false,"placeholder":"Contoh: atas permintaan sendiri"}]'::jsonb, 'Berdasarkan {dasar_lolos_butuh} yang bertanda tangan di bawah ini:
Nama : {nama_penandatangan}
NIP : {nip_penandatangan}
Pangkat/Gol. Ruang : {pangkat_penandatangan}
Jabatan : Kepala Sekolah
Unit Kerja : SMA Negeri 1 Bancar, Kabupaten Tuban

Dengan ini menyatakan tidak keberatan untuk melepas Pegawai Negeri Sipil (PNS) yang tersebut di bawah ini:
Nama : {pegawai_nama}
NIP : {pegawai_nip}
Pangkat/Gol. Ruang : {pegawai_pangkat}
Jabatan : {pegawai_jabatan}
Unit Kerja : SMA Negeri 1 Bancar, Kabupaten Tuban

Untuk mutasi penempatan ke {sekolah_tujuan} {alasan_mutasi}.', '', 'Demikian surat pernyataan kami buat untuk dipergunakan sebagaimana mestinya.', '400.3.10.1', 'biasa', 'Perihal', 'judul', 'unit', false, 'tidak', true, false, 14),
  ('sekolah', 'keterangan-penelitian', 'Surat Keterangan Penelitian', 'Menerangkan mahasiswa telah melaksanakan penelitian di SMA Negeri 1 Bancar.', '[{"key":"peneliti_nama","label":"Nama peneliti","type":"text","required":true,"placeholder":"Contoh: Nama Mahasiswa Contoh"},{"key":"peneliti_ttl","label":"Tempat dan tanggal lahir peneliti","type":"text","required":true,"placeholder":"Contoh: Tuban, 1 Januari 2000"},{"key":"peneliti_jk","label":"Jenis kelamin peneliti","type":"select","required":true,"placeholder":"Pilih jenis kelamin","options":["Laki-laki","Perempuan"]},{"key":"peneliti_universitas","label":"Nama universitas","type":"text","required":true,"placeholder":"Contoh: Universitas Contoh"},{"key":"peneliti_prodi","label":"Fakultas/program studi","type":"text","required":true,"placeholder":"Contoh: S1 - Pendidikan"},{"key":"peneliti_nim","label":"NIM/angkatan","type":"text","required":true,"placeholder":"Contoh: 20xxxxxxxx"},{"key":"peneliti_alamat","label":"Alamat peneliti","type":"textarea","required":true,"placeholder":"Contoh: Desa Contoh, Kecamatan Bancar, Kabupaten Tuban"},{"key":"judul_penelitian","label":"Judul penelitian","type":"textarea","required":true,"placeholder":"Contoh: Judul penelitian contoh"},{"key":"waktu_penelitian","label":"Waktu pelaksanaan penelitian","type":"text","required":true,"placeholder":"Contoh: 22 Mei 2026 s.d. 22 Juni 2026"}]'::jsonb, 'Yang bertanda tangan di bawah ini:
Nama : {nama_penandatangan}
NIP : {nip_penandatangan}
Pangkat, Gol./Ruang : {pangkat_penandatangan}
Jabatan : Kepala Sekolah
Unit Kerja : SMA Negeri 1 Bancar Tuban

Menerangkan dengan sesungguhnya bahwa:
Nama : {peneliti_nama}
Tempat dan Tanggal Lahir : {peneliti_ttl}
Jenis Kelamin : {peneliti_jk}
Nama Universitas : {peneliti_universitas}
Fakultas/Prodi : {peneliti_prodi}
NIM/Angkatan : {peneliti_nim}
Alamat : {peneliti_alamat}

bahwa yang bersangkutan tersebut di atas benar-benar telah melaksanakan penelitian di SMA Negeri 1 Bancar terhitung mulai tanggal {waktu_penelitian} dengan mengambil judul “{judul_penelitian}”.', '', 'Demikian surat keterangan ini dibuat dengan penuh tanggung jawab dengan mengingat sumpah jabatan dan untuk digunakan sebagaimana mestinya.', '420', 'biasa', 'Perihal', 'judul', 'unit', false, 'tidak', true, false, 15),
  ('sekolah', 'pernyataan-menerima-siswa-pindah', 'Surat Pernyataan Kesediaan Menerima Siswa Pindah', 'Menyatakan kesediaan menerima kepindahan siswa ke SMA Negeri 1 Bancar.', '[{"key":"siswa_nama","label":"Nama siswa","type":"text","required":true,"placeholder":"Contoh: Nama Siswa Contoh"},{"key":"siswa_ttl","label":"Tempat/tanggal lahir siswa","type":"text","required":true,"placeholder":"Contoh: Tuban, 1 Januari 2010"},{"key":"siswa_kelas","label":"Kelas","type":"text","required":true,"placeholder":"Contoh: X"},{"key":"siswa_jk","label":"Jenis kelamin siswa","type":"select","required":true,"placeholder":"Pilih jenis kelamin","options":["Laki-laki","Perempuan"]},{"key":"siswa_asal_sekolah","label":"Asal sekolah","type":"text","required":true,"placeholder":"Contoh: SMA Negeri Contoh"},{"key":"siswa_alamat","label":"Alamat rumah siswa","type":"textarea","required":true,"placeholder":"Contoh: Desa Contoh, Kecamatan Bancar, Kabupaten Tuban"},{"key":"alasan_pindah","label":"Alasan pindah/mutasi","type":"textarea","required":true,"placeholder":"Contoh: - Permintaan orang tua\n- Lebih dekat dengan sekolah"}]'::jsonb, 'Yang bertanda tangan di bawah ini:
Nama : {nama_penandatangan}
NIP : {nip_penandatangan}
Pangkat/Gol. Ruang : {pangkat_penandatangan}
Jabatan : Kepala Sekolah
Unit Kerja : SMA Negeri 1 Bancar Tuban

dengan ini menyatakan tidak keberatan menerima kepindahan dari:
Nama Siswa : {siswa_nama}
Tempat/Tanggal Lahir : {siswa_ttl}
Kelas : {siswa_kelas}
Jenis Kelamin : {siswa_jk}
Asal Sekolah : {siswa_asal_sekolah}
Alamat Rumah : {siswa_alamat}
Alasan Pindah/Mutasi : {alasan_pindah}

sebagai siswa di SMA Negeri 1 Bancar Tuban karena masih ada tempat.', '', 'Demikian surat pernyataan ini kami buat dengan sebenar-benarnya untuk dapat dipergunakan sebagaimana mestinya.', '400.3.12.1', 'biasa', 'Perihal', 'judul', 'unit', false, 'tidak', true, false, 16),
  ('sekolah', 'surat-perjalanan-dinas', 'Surat Perintah Perjalanan Dinas (SPPD)', 'Formulir Surat Perintah Perjalanan Dinas beserta pengesahan berangkat/tiba dan catatan perjalanan.', '[{"key":"lembar_ke","label":"Lembar ke","type":"text","required":false,"placeholder":"Contoh: 1"},{"key":"kuasa_pengguna_anggaran","label":"Kuasa Pengguna Anggaran","type":"text","required":true,"placeholder":"Contoh: Nama Kepala Sekolah Contoh"},{"key":"pegawai_nama_nip","label":"Nama/NIP pegawai yang melaksanakan perjalanan dinas","type":"text","required":true,"placeholder":"Contoh: Nama Pegawai Contoh / 19xxxxxxxxxxxxxx"},{"key":"pegawai_pangkat","label":"Pangkat dan golongan pegawai","type":"text","required":false,"placeholder":"Contoh: Penata Muda, III/a"},{"key":"pegawai_jabatan_instansi","label":"Jabatan/instansi pegawai","type":"text","required":true,"placeholder":"Contoh: Operator Layanan Operasional/SMAN 1 Bancar"},{"key":"tingkat_biaya","label":"Tingkat biaya perjalanan dinas","type":"text","required":false,"placeholder":"Contoh: -"},{"key":"maksud_perjalanan","label":"Maksud perjalanan dinas","type":"textarea","required":true,"placeholder":"Contoh: melaksanakan tugas dalam rangka ..."},{"key":"alat_angkutan","label":"Alat angkutan yang dipergunakan","type":"text","required":true,"placeholder":"Contoh: Kendaraan sepeda motor"},{"key":"tempat_berangkat","label":"Tempat berangkat","type":"text","required":true,"placeholder":"Contoh: SMA Negeri 1 Bancar - Kab. Tuban"},{"key":"tempat_tujuan","label":"Tempat tujuan","type":"text","required":true,"placeholder":"Contoh: Kantor Cabang Dinas Pendidikan Wilayah Bojonegoro di Tuban"},{"key":"lama_perjalanan","label":"Lamanya perjalanan dinas","type":"text","required":true,"placeholder":"Contoh: 1 hari"},{"key":"tanggal_berangkat","label":"Tanggal berangkat","type":"date","required":true,"placeholder":""},{"key":"tanggal_kembali","label":"Tanggal harus kembali/tiba","type":"date","required":true,"placeholder":""},{"key":"pengikut","label":"Pengikut (nama, tanggal lahir, keterangan)","type":"textarea","required":false,"placeholder":"Contoh: tidak ada"},{"key":"pembebanan_instansi","label":"Pembebanan anggaran: instansi","type":"text","required":false,"placeholder":"Contoh: SMA Negeri 1 Bancar"},{"key":"pembebanan_akun","label":"Pembebanan anggaran: akun/kode rekening","type":"text","required":false,"placeholder":"Contoh: Kode rekening ..."},{"key":"keterangan_lain","label":"Keterangan lain-lain/dasar tugas","type":"textarea","required":false,"placeholder":"Contoh: Dasar: tugas pokok sebagai ..."},{"key":"pengesahan_perjalanan","label":"Pengesahan berangkat/tiba dan catatan perjalanan","type":"textarea","required":false,"placeholder":"Contoh: I. Berangkat dari ... ke ... pada tanggal ..."}]'::jsonb, '1. Kuasa Pengguna Anggaran : {kuasa_pengguna_anggaran}
2. Nama/NIP Pegawai yang melaksanakan Perjalanan Dinas : {pegawai_nama_nip}
3. Pangkat dan Golongan : {pegawai_pangkat}
Jabatan/Instansi : {pegawai_jabatan_instansi}
Tingkat Biaya Perjalanan Dinas : {tingkat_biaya}
4. Maksud Perjalanan Dinas : {maksud_perjalanan}
5. Alat Angkutan yang dipergunakan : {alat_angkutan}
6. Tempat berangkat : {tempat_berangkat}
Tempat tujuan : {tempat_tujuan}
7. Lamanya Perjalanan Dinas : {lama_perjalanan}
Tanggal Berangkat : {tanggal_berangkat}
Tanggal Harus Kembali/Tiba di Tempat : {tanggal_kembali}
8. Pengikut : {pengikut}
9. Pembebanan Anggaran
Instansi : {pembebanan_instansi}
Akun : {pembebanan_akun}
10. Keterangan lain-lain : {keterangan_lain}

Dikeluarkan di : Bancar
Tanggal : {tanggal_surat}
Kuasa Pengguna Anggaran : {kuasa_pengguna_anggaran}

Pengesahan berangkat/tiba:
{pengesahan_perjalanan}

Catatan lain-lain dan perhatian: Pengguna Anggaran/Kuasa Pengguna Anggaran/Pejabat Pembuat Komitmen yang menerbitkan Surat Perintah Perjalanan Dinas (SPPD), pegawai yang melakukan perjalanan dinas, para pejabat yang mengesahkan tanggal berangkat/tiba, serta bendahara pengeluaran bertanggung jawab berdasarkan peraturan-peraturan Keuangan Negara, apabila Negara menderita rugi akibat kesalahan, kelalaian, dan kealpaannya.', '', '', '400.3.10', 'biasa', 'Perihal', 'spd', 'unit', false, 'tidak', true, false, 17),
  ('sekolah', 'laporan-perjalanan-dinas', 'Laporan Perjalanan Dinas', 'Laporan hasil perjalanan dinas berdasarkan Surat Perintah Tugas Kepala SMA Negeri 1 Bancar.', '[{"key":"nomor_spt","label":"Nomor Surat Perintah Tugas","type":"text","required":true,"placeholder":"Contoh: 000.1.2.3/.../101.6.22.6/2026"},{"key":"maksud_tujuan","label":"Maksud dan tujuan","type":"textarea","required":true,"placeholder":"Contoh: melaksanakan tugas dalam rangka ..."},{"key":"waktu_perjalanan","label":"Waktu perjalanan","type":"text","required":true,"placeholder":"Contoh: 1 (satu) hari, Kamis, 3 Desember 2026"},{"key":"nama_petugas","label":"Nama petugas","type":"text","required":true,"placeholder":"Contoh: Nama Petugas Contoh"},{"key":"nip_petugas","label":"NIP petugas","type":"text","required":false,"placeholder":"Contoh: 19xxxxxxxxxxxxxx"},{"key":"daerah_tujuan","label":"Daerah tujuan/pertemuan","type":"text","required":true,"placeholder":"Contoh: Dinas Pendidikan Provinsi Jawa Timur"},{"key":"petunjuk_arahan","label":"Petunjuk/arahan yang diberikan","type":"textarea","required":false,"placeholder":"Contoh: -"},{"key":"tujuan_laporan","label":"Tujuan","type":"textarea","required":true,"placeholder":"Contoh: mengikuti kegiatan ..."},{"key":"saran_tindakan","label":"Saran/tindakan","type":"textarea","required":false,"placeholder":"Contoh: -"},{"key":"lain_lain","label":"Lain-lain","type":"textarea","required":false,"placeholder":"Contoh: -"}]'::jsonb, 'DASAR : Surat Perintah Tugas Kepala SMA Negeri 1 Bancar
Nomor : {nomor_spt}
MAKSUD DAN TUJUAN : {maksud_tujuan}
WAKTU PERJALANAN : {waktu_perjalanan}
NAMA PETUGAS : {nama_petugas}
DAERAH TUJUAN/PERTEMUAN : {daerah_tujuan}
PETUNJUK/ARAHAN YANG DIBERIKAN : {petunjuk_arahan}
TUJUAN : {tujuan_laporan}
SARAN/TINDAKAN : {saran_tindakan}
LAIN-LAIN : {lain_lain}

Bancar, {tanggal_surat}
Yang Bertanggungjawab,


{nama_petugas}
NIP. {nip_petugas}', '', '', '000.1.2.3', 'biasa', 'Perihal', 'judul', 'none', false, 'tidak', true, false, 18)
) as v(unit_slug, slug, name, description, fields, body_template, opening,
       closing, default_code, default_sifat, meta_label, meta_style,
       signatory_mode, show_detail_table, participants_mode, titled,
       requires_participants, sort_order)
  on v.unit_slug = u.slug
where t.unit_id = u.id and t.slug = v.slug
  and (
    coalesce(t.body_template, '') = ''
    or (t.slug = 'pemberitahuan-kegiatan-internal'
      and t.body_template like 'Mengharap dengan hormat kehadiran%')
    or (t.slug = 'permohonan-pemateri'
      and t.body_template like 'Sehubungan dengan akan diselenggarakannya%')
  );

-- Kop resmi unit Sekolah dari template terbaru Admin TU.
-- letterhead.logo_path dipertahankan bila Admin sudah mengunggah
-- lambang provinsi sendiri; tanpa unggahan, aplikasi memakai
-- assets/logo-provinsi-jatim.svg sebagai bawaan.
update public.tu_units
set letterhead = jsonb_build_object(
      'lines', jsonb_build_array(
        'PEMERINTAH PROVINSI JAWA TIMUR',
        'DINAS PENDIDIKAN',
        'SEKOLAH MENENGAH ATAS NEGERI 1 BANCAR'
      ),
      'address', 'Jalan Desa Bancar-Ngampelrejo, Bancar, Tuban 62354,',
      'contact', E'Telepon (0356) 4161711, Faksimile: -,\nPos-el: sman1.bancar@yahoo.co.id, Laman: https://sman1bancar.sch.id/',
      'logo', 'provinsi-jawa-timur',
      'logo_path', coalesce(letterhead ->> 'logo_path', '')
    ),
    updated_at = now()
where slug = 'sekolah';

-- ============================================================
-- BAGIAN 08-koreksi-istilah-sppd.sql
-- ============================================================
-- ============================================================
-- TU SMANCAR — Pembaruan 08: koreksi istilah dan gaya SPPD
-- Jalankan seluruh isi file ini di SQL Editor Supabase
-- project tu-smancar. Aman dijalankan ulang (idempoten),
-- berdiri sendiri sesudah SQL 07, dan tidak menghapus data.
--
-- Istilah resmi: SPPD = Surat Perintah Perjalanan Dinas.
-- File sumber Admin TU bernama SPPD, walaupun judul internal
-- DOCX sumber masih tertulis Surat Perjalanan Dinas (SPD).
--
-- Selain nama, file ini membersihkan baris bawaan lama yang
-- meta_style-nya tertinggal di judul/standar dan redaksinya
-- tersimpan rapat sebagai satu paragraf. Redaksi hanya
-- dipulihkan bila isinya sama dengan bawaan setelah spasi/
-- baris baru dinormalisasi; edit Admin yang berbeda tidak
-- ditimpa. Aplikasi juga menormalisasi tampilan sebelum SQL
-- ini dijalankan. Snapshot surat lama tidak diubah.
--
-- Versi terkoreksi 2026-12-28: redaksi bawaan ditulis sekali
-- per template dengan dollar-quoting dan dibandingkan lewat
-- satu normalisasi whitespace, menggantikan regexp_replace
-- berlapis versi sebelumnya yang salah kurung.
--
-- Tanda berhasil: template_sppd = 1, template_spd_lama = 0,
-- meta_sppd = 1, meta_identitas = 5.
-- ============================================================

with canonical(body) as (
  select $tu_body$1. Kuasa Pengguna Anggaran : {kuasa_pengguna_anggaran}
2. Nama/NIP Pegawai yang melaksanakan Perjalanan Dinas : {pegawai_nama_nip}
3. Pangkat dan Golongan : {pegawai_pangkat}
Jabatan/Instansi : {pegawai_jabatan_instansi}
Tingkat Biaya Perjalanan Dinas : {tingkat_biaya}
4. Maksud Perjalanan Dinas : {maksud_perjalanan}
5. Alat Angkutan yang dipergunakan : {alat_angkutan}
6. Tempat berangkat : {tempat_berangkat}
Tempat tujuan : {tempat_tujuan}
7. Lamanya Perjalanan Dinas : {lama_perjalanan}
Tanggal Berangkat : {tanggal_berangkat}
Tanggal Harus Kembali/Tiba di Tempat : {tanggal_kembali}
8. Pengikut : {pengikut}
9. Pembebanan Anggaran
Instansi : {pembebanan_instansi}
Akun : {pembebanan_akun}
10. Keterangan lain-lain : {keterangan_lain}

Dikeluarkan di : Bancar
Tanggal : {tanggal_surat}
Kuasa Pengguna Anggaran : {kuasa_pengguna_anggaran}

Pengesahan berangkat/tiba:
{pengesahan_perjalanan}

Catatan lain-lain dan perhatian: Pengguna Anggaran/Kuasa Pengguna Anggaran/Pejabat Pembuat Komitmen yang menerbitkan Surat Perintah Perjalanan Dinas (SPPD), pegawai yang melakukan perjalanan dinas, para pejabat yang mengesahkan tanggal berangkat/tiba, serta bendahara pengeluaran bertanggung jawab berdasarkan peraturan-peraturan Keuangan Negara, apabila Negara menderita rugi akibat kesalahan, kelalaian, dan kealpaannya.$tu_body$
)
update public.tu_templates t
set
    name = 'Surat Perintah Perjalanan Dinas (SPPD)',
    description = case
      when t.description = 'Formulir Surat Perjalanan Dinas beserta pengesahan berangkat/tiba dan catatan perjalanan.'
        then 'Formulir Surat Perintah Perjalanan Dinas beserta pengesahan berangkat/tiba dan catatan perjalanan.'
      else t.description
    end,
    body_template = case
      when trim(regexp_replace(replace(replace(coalesce(replace(coalesce(t.body_template, ''), 'yang menerbitkan Surat Perjalanan Dinas (SPD)', 'yang menerbitkan Surat Perintah Perjalanan Dinas (SPPD)'), ''), E'\\n', ' '), E'\\r', ' '), '[[:space:]]+', ' ', 'g')) = trim(regexp_replace(replace(replace(coalesce(c.body, ''), E'\\n', ' '), E'\\r', ' '), '[[:space:]]+', ' ', 'g')) then c.body
      else replace(coalesce(t.body_template, ''), 'yang menerbitkan Surat Perjalanan Dinas (SPD)', 'yang menerbitkan Surat Perintah Perjalanan Dinas (SPPD)')
    end,
    meta_style = 'spd',
    titled = true,
    show_detail_table = false,
    updated_at = now()
from canonical c
where t.slug = 'surat-perjalanan-dinas'
  and t.name in ('Surat Perjalanan Dinas (SPD)',
                 'Surat Perintah Perjalanan Dinas (SPPD)');

with canonical(body) as (
  select $tu_body$Yang bertanda tangan di bawah ini:
Nama : {nama_penandatangan}
NIP : {nip_penandatangan}
Pangkat/Gol. Ruang : {pangkat_penandatangan}
Jabatan : Kepala Sekolah
Unit Kerja : SMA Negeri 1 Bancar Tuban

dengan ini menyatakan tidak keberatan untuk menerima Pegawai Negeri Sipil yang tersebut di bawah ini:
Nama : {pegawai_nama}
NIP : {pegawai_nip}
Pangkat/Gol. Ruang : {pegawai_pangkat}
Jabatan : {pegawai_jabatan}
Unit Kerja : {pegawai_unit}

Untuk mutasi ke SMA Negeri 1 Bancar Tuban dengan alasan:
{alasan_mutasi}$tu_body$
)
update public.tu_templates t
set
    body_template = case
      when trim(regexp_replace(replace(replace(coalesce(t.body_template, ''), E'\\n', ' '), E'\\r', ' '), '[[:space:]]+', ' ', 'g')) = trim(regexp_replace(replace(replace(coalesce(c.body, ''), E'\\n', ' '), E'\\r', ' '), '[[:space:]]+', ' ', 'g')) then c.body
      else t.body_template
    end,
    meta_style = 'judul',
    titled = true,
    show_detail_table = false,
    updated_at = now()
from canonical c
where t.slug = 'lolos-butuh-menerima-pns'
  and t.name = 'Surat Pernyataan Lolos Butuh/Kesediaan Menerima PNS';

with canonical(body) as (
  select $tu_body$Berdasarkan {dasar_lolos_butuh} yang bertanda tangan di bawah ini:
Nama : {nama_penandatangan}
NIP : {nip_penandatangan}
Pangkat/Gol. Ruang : {pangkat_penandatangan}
Jabatan : Kepala Sekolah
Unit Kerja : SMA Negeri 1 Bancar, Kabupaten Tuban

Dengan ini menyatakan tidak keberatan untuk melepas Pegawai Negeri Sipil (PNS) yang tersebut di bawah ini:
Nama : {pegawai_nama}
NIP : {pegawai_nip}
Pangkat/Gol. Ruang : {pegawai_pangkat}
Jabatan : {pegawai_jabatan}
Unit Kerja : SMA Negeri 1 Bancar, Kabupaten Tuban

Untuk mutasi penempatan ke {sekolah_tujuan} {alasan_mutasi}.$tu_body$
)
update public.tu_templates t
set
    body_template = case
      when trim(regexp_replace(replace(replace(coalesce(t.body_template, ''), E'\\n', ' '), E'\\r', ' '), '[[:space:]]+', ' ', 'g')) = trim(regexp_replace(replace(replace(coalesce(c.body, ''), E'\\n', ' '), E'\\r', ' '), '[[:space:]]+', ' ', 'g')) then c.body
      else t.body_template
    end,
    meta_style = 'judul',
    titled = true,
    show_detail_table = false,
    updated_at = now()
from canonical c
where t.slug = 'lolos-butuh-melepas-pns'
  and t.name = 'Surat Pernyataan Lolos Butuh Melepas PNS';

with canonical(body) as (
  select $tu_body$Yang bertanda tangan di bawah ini:
Nama : {nama_penandatangan}
NIP : {nip_penandatangan}
Pangkat, Gol./Ruang : {pangkat_penandatangan}
Jabatan : Kepala Sekolah
Unit Kerja : SMA Negeri 1 Bancar Tuban

Menerangkan dengan sesungguhnya bahwa:
Nama : {peneliti_nama}
Tempat dan Tanggal Lahir : {peneliti_ttl}
Jenis Kelamin : {peneliti_jk}
Nama Universitas : {peneliti_universitas}
Fakultas/Prodi : {peneliti_prodi}
NIM/Angkatan : {peneliti_nim}
Alamat : {peneliti_alamat}

bahwa yang bersangkutan tersebut di atas benar-benar telah melaksanakan penelitian di SMA Negeri 1 Bancar terhitung mulai tanggal {waktu_penelitian} dengan mengambil judul “{judul_penelitian}”.$tu_body$
)
update public.tu_templates t
set
    body_template = case
      when trim(regexp_replace(replace(replace(coalesce(t.body_template, ''), E'\\n', ' '), E'\\r', ' '), '[[:space:]]+', ' ', 'g')) = trim(regexp_replace(replace(replace(coalesce(c.body, ''), E'\\n', ' '), E'\\r', ' '), '[[:space:]]+', ' ', 'g')) then c.body
      else t.body_template
    end,
    meta_style = 'judul',
    titled = true,
    show_detail_table = false,
    updated_at = now()
from canonical c
where t.slug = 'keterangan-penelitian'
  and t.name = 'Surat Keterangan Penelitian';

with canonical(body) as (
  select $tu_body$Yang bertanda tangan di bawah ini:
Nama : {nama_penandatangan}
NIP : {nip_penandatangan}
Pangkat/Gol. Ruang : {pangkat_penandatangan}
Jabatan : Kepala Sekolah
Unit Kerja : SMA Negeri 1 Bancar Tuban

dengan ini menyatakan tidak keberatan menerima kepindahan dari:
Nama Siswa : {siswa_nama}
Tempat/Tanggal Lahir : {siswa_ttl}
Kelas : {siswa_kelas}
Jenis Kelamin : {siswa_jk}
Asal Sekolah : {siswa_asal_sekolah}
Alamat Rumah : {siswa_alamat}
Alasan Pindah/Mutasi : {alasan_pindah}

sebagai siswa di SMA Negeri 1 Bancar Tuban karena masih ada tempat.$tu_body$
)
update public.tu_templates t
set
    body_template = case
      when trim(regexp_replace(replace(replace(coalesce(t.body_template, ''), E'\\n', ' '), E'\\r', ' '), '[[:space:]]+', ' ', 'g')) = trim(regexp_replace(replace(replace(coalesce(c.body, ''), E'\\n', ' '), E'\\r', ' '), '[[:space:]]+', ' ', 'g')) then c.body
      else t.body_template
    end,
    meta_style = 'judul',
    titled = true,
    show_detail_table = false,
    updated_at = now()
from canonical c
where t.slug = 'pernyataan-menerima-siswa-pindah'
  and t.name = 'Surat Pernyataan Kesediaan Menerima Siswa Pindah';

with canonical(body) as (
  select $tu_body$DASAR : Surat Perintah Tugas Kepala SMA Negeri 1 Bancar
Nomor : {nomor_spt}
MAKSUD DAN TUJUAN : {maksud_tujuan}
WAKTU PERJALANAN : {waktu_perjalanan}
NAMA PETUGAS : {nama_petugas}
DAERAH TUJUAN/PERTEMUAN : {daerah_tujuan}
PETUNJUK/ARAHAN YANG DIBERIKAN : {petunjuk_arahan}
TUJUAN : {tujuan_laporan}
SARAN/TINDAKAN : {saran_tindakan}
LAIN-LAIN : {lain_lain}

Bancar, {tanggal_surat}
Yang Bertanggungjawab,


{nama_petugas}
NIP. {nip_petugas}$tu_body$
)
update public.tu_templates t
set
    body_template = case
      when trim(regexp_replace(replace(replace(coalesce(t.body_template, ''), E'\\n', ' '), E'\\r', ' '), '[[:space:]]+', ' ', 'g')) = trim(regexp_replace(replace(replace(coalesce(c.body, ''), E'\\n', ' '), E'\\r', ' '), '[[:space:]]+', ' ', 'g')) then c.body
      else t.body_template
    end,
    meta_style = 'judul',
    titled = true,
    show_detail_table = false,
    updated_at = now()
from canonical c
where t.slug = 'laporan-perjalanan-dinas'
  and t.name = 'Laporan Perjalanan Dinas';

comment on column public.tu_templates.meta_style is
  'Gaya meta surat: standar, pemberitahuan Admin TU, judul tengah, atau SPPD (nilai internal lama: spd).';

-- ============================================================
-- VERIFIKASI AKHIR GABUNGAN 02-08 (satu baris hasil)
-- ============================================================
select
  (select count(*) from public.tu_units) as units,
  (select count(*) from public.tu_templates) as templates,
  (select count(*) from public.tu_classification_codes) as classification_codes,
  (select count(*) from public.tu_signatories) as signatories,
  (select count(*) from information_schema.columns
    where table_schema = 'public'
      and ((table_name = 'tu_signatories'
              and column_name in ('signature_path', 'signature_width'))
        or (table_name = 'tu_units'
              and column_name in ('stamp_path', 'stamp_width'))))
    as kolom_aset,
  (select count(*) from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname like 'tu_storage_aset_%') as policy_aset,
  (select count(*) from information_schema.columns
    where table_schema = 'public' and table_name = 'tu_signatories'
      and column_name = 'rank_grade') as kolom_pangkat,
  (select count(*) from information_schema.columns
    where table_schema = 'public' and table_name = 'tu_incoming_letters'
      and column_name in ('agenda_number','agenda_year','origin_number','addressed_to','disposition_note','status','scan_name','scan_mime')) as kolom_surat_masuk,
  (select count(*) from pg_policies
    where schemaname = 'public'
      and policyname in ('tu_units_admin_write','tu_signatories_admin_write','tu_classification_codes_admin_write','tu_templates_admin_write')) as policy_master_admin,
  (select count(*) from pg_policies
    where schemaname = 'public' and tablename = 'tu_incoming_letters'
      and policyname = 'tu_incoming_staff') as policy_surat_masuk,
  (select count(*) from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname like 'tu_storage_masuk_%') as policy_storage_masuk,
  (select count(*) from information_schema.columns
   where table_schema = 'public' and table_name = 'tu_templates'
     and column_name in ('opening','closing','default_code','default_sifat','meta_label','show_detail_table','participants_mode','titled')) as kolom_template_baru,
  (select count(distinct slug) from public.tu_templates
   where coalesce(body_template, '') <> '') as template_berredaksi,
  (select count(*) from pg_policies
   where schemaname = 'public' and tablename = 'tu_templates'
     and policyname = 'tu_templates_admin_write') as policy_template_admin,
  (select count(*) from pg_policies
   where schemaname = 'public' and tablename = 'tu_letters'
     and policyname = 'tu_letters_delete_draft') as policy_hapus_draft,
  (select count(*) from information_schema.columns
   where table_schema = 'public' and table_name = 'tu_letters'
     and column_name in ('creator_name','imported_at','import_source')) as kolom_impor,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'tu_outgoing_agenda') as rpc_agenda,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'tu_import_outgoing_letters') as rpc_impor,
  (select count(*) from storage.buckets where id = 'surat-smancar') as storage_bucket,
  (select count(*) from information_schema.columns
   where table_schema = 'public' and table_name = 'tu_templates'
     and column_name in ('meta_style', 'signatory_mode')) as kolom_template_07,
  (select count(*) from public.tu_classification_codes c
   join public.tu_units u on u.id = c.unit_id
   where u.slug = 'sekolah'
     and c.code in ('400.3.10.8', '400.3.10.1', '400.3.12.1',
       '400.3.10', '000.1.2.3')) as kode_template_terbaru,
  (select count(distinct slug) from public.tu_templates
   where slug in ('lolos-butuh-menerima-pns', 'lolos-butuh-melepas-pns',
     'keterangan-penelitian', 'pernyataan-menerima-siswa-pindah',
     'surat-perjalanan-dinas', 'laporan-perjalanan-dinas')) as template_baru_07,
  (select count(*) from public.tu_units
   where slug = 'sekolah'
     and letterhead ->> 'logo' = 'provinsi-jawa-timur'
     and letterhead ->> 'contact' like '%Faksimile: -%') as kop_sekolah_provinsi,
  (select count(distinct slug) from public.tu_templates
   where slug = 'surat-perjalanan-dinas'
     and name = 'Surat Perintah Perjalanan Dinas (SPPD)') as template_sppd,
  (select count(distinct slug) from public.tu_templates
   where slug = 'surat-perjalanan-dinas'
     and name = 'Surat Perjalanan Dinas (SPD)') as template_spd_lama,
  (select count(distinct slug) from public.tu_templates
   where slug = 'surat-perjalanan-dinas'
     and meta_style = 'spd') as meta_sppd,
  (select count(distinct slug) from public.tu_templates
   where slug in ('lolos-butuh-menerima-pns', 'lolos-butuh-melepas-pns',
     'keterangan-penelitian', 'pernyataan-menerima-siswa-pindah',
     'laporan-perjalanan-dinas')
     and meta_style = 'judul') as meta_identitas;


-- ============================================================
-- TU SMANCAR — Pembaruan 09: format SPPD persis client terbaru
-- Jalankan seluruh isi file ini di SQL Editor Supabase project
-- tu-smancar sesudah SQL 08. Aman dijalankan ulang (idempoten),
-- tidak menghapus data, dan tidak menimpa field/redaksi yang
-- sudah diubah Admin secara berbeda.
--
-- Aplikasi sudah menampilkan format persis sebelum SQL ini
-- dijalankan; SQL ini membersihkan seed database: field
-- pengesahan I-VIII, NIP Kuasa Pengguna Anggaran, tanggal SPT
-- Laporan, meta_style, dan signatory_mode.
--
-- Tanda berhasil: sppd_format_baru = 1, laporan_format_baru = 1,
-- field_pengesahan = 1, field_tanggal_spt = 1.
-- ============================================================

with canonical(fields, body) as (
  select $tu_fields$[{"key":"lembar_ke","label":"Lembar ke","type":"text","required":false,"placeholder":"Contoh: 1","options":[]},{"key":"kuasa_pengguna_anggaran","label":"Kuasa Pengguna Anggaran","type":"text","required":true,"placeholder":"Contoh: Nama Kepala Sekolah Contoh","options":[]},{"key":"pegawai_nama_nip","label":"Nama/NIP pegawai yang melaksanakan perjalanan dinas","type":"text","required":true,"placeholder":"Contoh: Nama Pegawai Contoh / 19xxxxxxxxxxxxxx","options":[]},{"key":"pegawai_pangkat","label":"Pangkat dan golongan pegawai","type":"text","required":false,"placeholder":"Contoh: Penata Muda, III/a","options":[]},{"key":"pegawai_jabatan_instansi","label":"Jabatan/instansi pegawai","type":"text","required":true,"placeholder":"Contoh: Operator Layanan Operasional/SMAN 1 Bancar","options":[]},{"key":"tingkat_biaya","label":"Tingkat biaya perjalanan dinas","type":"text","required":false,"placeholder":"Contoh: -","options":[]},{"key":"maksud_perjalanan","label":"Maksud perjalanan dinas","type":"textarea","required":true,"placeholder":"Contoh: melaksanakan tugas dalam rangka ...","options":[]},{"key":"alat_angkutan","label":"Alat angkutan yang dipergunakan","type":"text","required":true,"placeholder":"Contoh: Kendaraan sepeda motor","options":[]},{"key":"tempat_berangkat","label":"Tempat berangkat","type":"text","required":true,"placeholder":"Contoh: SMA Negeri 1 Bancar - Kab. Tuban","options":[]},{"key":"tempat_tujuan","label":"Tempat tujuan","type":"text","required":true,"placeholder":"Contoh: Kantor Cabang Dinas Pendidikan Wilayah Bojonegoro di Tuban","options":[]},{"key":"lama_perjalanan","label":"Lamanya perjalanan dinas","type":"text","required":true,"placeholder":"Contoh: 1 hari","options":[]},{"key":"tanggal_berangkat","label":"Tanggal berangkat","type":"date","required":true,"placeholder":"","options":[]},{"key":"tanggal_kembali","label":"Tanggal harus kembali/tiba","type":"date","required":true,"placeholder":"","options":[]},{"key":"pengikut","label":"Pengikut (satu orang per baris: Nama | Tanggal Lahir | Keterangan)","type":"textarea","required":false,"placeholder":"Contoh: Nama Pengikut Contoh | 1 Januari 1990 | Pendamping","options":[]},{"key":"pembebanan_instansi","label":"Pembebanan anggaran: instansi","type":"text","required":false,"placeholder":"Contoh: SMA Negeri 1 Bancar","options":[]},{"key":"pembebanan_akun","label":"Pembebanan anggaran: akun/kode rekening","type":"text","required":false,"placeholder":"Contoh: Kode rekening ...","options":[]},{"key":"keterangan_lain","label":"Keterangan lain-lain/dasar tugas","type":"textarea","required":false,"placeholder":"Contoh: Dasar: tugas pokok sebagai ...","options":[]},{"key":"kuasa_pengguna_anggaran_nip","label":"NIP Kuasa Pengguna Anggaran","type":"text","required":false,"placeholder":"Contoh: 19xxxxxxxxxxxxxx","options":[]},{"key":"pengesahan_1","label":"Pengesahan I (berangkat dari tempat kedudukan)","type":"textarea","required":false,"placeholder":"Berangkat dari : SMA Negeri 1 Bancar\nKe : tempat tujuan\nPada Tanggal : tanggal berangkat\nKepala : SMA Negeri 1 Bancar Tuban\nNama : nama penandatangan contoh\nNIP : 19xxxxxxxxxxxxxx","options":[]},{"key":"pengesahan_2_kiri","label":"Pengesahan II kiri (tiba di tujuan)","type":"textarea","required":false,"placeholder":"Tiba di : tempat tujuan\nPada Tanggal : tanggal tiba\nKepala :\nNama :\nNIP :","options":[]},{"key":"pengesahan_2_kanan","label":"Pengesahan II kanan (berangkat dari tujuan)","type":"textarea","required":false,"placeholder":"Berangkat dari : tempat tujuan\nKe : SMA Negeri 1 Bancar Tuban\nPada Tanggal : tanggal berangkat\nKepala :\nNama :\nNIP :","options":[]},{"key":"pengesahan_3_kiri","label":"Pengesahan III kiri (tiba, bila ada)","type":"textarea","required":false,"placeholder":"","options":[]},{"key":"pengesahan_3_kanan","label":"Pengesahan III kanan (berangkat, bila ada)","type":"textarea","required":false,"placeholder":"","options":[]},{"key":"pengesahan_4_kiri","label":"Pengesahan IV kiri (tiba, bila ada)","type":"textarea","required":false,"placeholder":"","options":[]},{"key":"pengesahan_4_kanan","label":"Pengesahan IV kanan (berangkat, bila ada)","type":"textarea","required":false,"placeholder":"","options":[]},{"key":"pengesahan_5_kiri","label":"Pengesahan V kiri (tiba, bila ada)","type":"textarea","required":false,"placeholder":"","options":[]},{"key":"pengesahan_5_kanan","label":"Pengesahan V kanan (berangkat, bila ada)","type":"textarea","required":false,"placeholder":"","options":[]},{"key":"pengesahan_6","label":"Pengesahan VI (tiba kembali di tempat kedudukan)","type":"textarea","required":false,"placeholder":"Tiba di : SMA Negeri 1 Bancar Tuban\nPada Tanggal : tanggal kembali\nKepala : SMA Negeri 1 Bancar Tuban\nNama : nama penandatangan contoh\nNIP : 19xxxxxxxxxxxxxx","options":[]},{"key":"pemeriksaan_perjalanan","label":"Pemeriksaan perjalanan (kanan VI)","type":"textarea","required":false,"placeholder":"Contoh: Telah diperiksa, dengan keterangan bahwa perjalanan tersebut di atas benar dilakukan atas perintahnya dan semata-mata untuk kepentingan jabatan dalam waktu yang sesingkat-singkatnya","options":[]},{"key":"catatan_pengesahan","label":"VII. Catatan lain-lain","type":"textarea","required":false,"placeholder":"","options":[]},{"key":"pengesahan_perjalanan","label":"Pengesahan lama (cadangan data lama)","type":"textarea","required":false,"placeholder":"","options":[]}]$tu_fields$::jsonb,
         $tu_body$1. Kuasa Pengguna Anggaran : {kuasa_pengguna_anggaran}
2. Nama/NIP Pegawai yang melaksanakan Perjalanan Dinas : {pegawai_nama_nip}
3. Pangkat dan Golongan : {pegawai_pangkat}
Jabatan/Instansi : {pegawai_jabatan_instansi}
Tingkat Biaya Perjalanan Dinas : {tingkat_biaya}
4. Maksud Perjalanan Dinas : {maksud_perjalanan}
5. Alat Angkutan yang dipergunakan : {alat_angkutan}
6. Tempat berangkat : {tempat_berangkat}
Tempat tujuan : {tempat_tujuan}
7. Lamanya Perjalanan Dinas : {lama_perjalanan}
Tanggal Berangkat : {tanggal_berangkat}
Tanggal Harus Kembali/Tiba di Tempat : {tanggal_kembali}
8. Pengikut : {pengikut}
9. Pembebanan Anggaran
Instansi : {pembebanan_instansi}
Akun : {pembebanan_akun}
10. Keterangan lain-lain : {keterangan_lain}

Dikeluarkan di : Bancar
Tanggal : {tanggal_surat}
Kuasa Pengguna Anggaran
{kuasa_pengguna_anggaran}
NIP {kuasa_pengguna_anggaran_nip}

I. {pengesahan_1}
II. {pengesahan_2_kiri}
{pengesahan_2_kanan}
III. {pengesahan_3_kiri}
{pengesahan_3_kanan}
IV. {pengesahan_4_kiri}
{pengesahan_4_kanan}
V. {pengesahan_5_kiri}
{pengesahan_5_kanan}
VI. {pengesahan_6}
{pemeriksaan_perjalanan}
VII. Catatan Lain-lain : {catatan_pengesahan}
VIII. PERHATIAN: Pengguna Anggaran/Kuasa Pengguna Anggaran/Pejabat Pembuat Komitmen yang menerbitkan Surat Perintah Perjalanan Dinas (SPPD), pegawai yang melakukan perjalanan dinas, para pejabat yang mengesahkan tanggal berangkat/tiba, serta bendahara pengeluaran bertanggung jawab berdasarkan peraturan-peraturan Keuangan Negara, apabila Negara menderita rugi akibat kesalahan, kelalaian, dan kealpaannya.$tu_body$
)
update public.tu_templates t
set fields = coalesce(t.fields, '[]'::jsonb) || coalesce((
      select jsonb_agg(f.value)
      from jsonb_array_elements(c.fields) f
      where not exists (
        select 1 from jsonb_array_elements(coalesce(t.fields, '[]'::jsonb)) old
        where old ->> 'key' = f.value ->> 'key'
      )
    ), '[]'::jsonb),
    body_template = case
      when t.body_template like '%{pengesahan_perjalanan}%'
       and t.body_template not like '%{pengesahan_1}%'
       and t.name in ('Surat Perjalanan Dinas (SPD)',
                      'Surat Perintah Perjalanan Dinas (SPPD)')
        then c.body
      else t.body_template
    end,
    name = 'Surat Perintah Perjalanan Dinas (SPPD)',
    meta_style = 'spd',
    signatory_mode = 'none',
    titled = true,
    show_detail_table = false,
    updated_at = now()
from canonical c
where t.slug = 'surat-perjalanan-dinas';

with canonical(fields, body) as (
  select $tu_fields$[{"key":"nomor_spt","label":"Nomor Surat Perintah Tugas","type":"text","required":true,"placeholder":"Contoh: 000.1.2.3/.../101.6.22.6/2026","options":[]},{"key":"tanggal_spt","label":"Tanggal Surat Perintah Tugas","type":"date","required":false,"placeholder":"","options":[]},{"key":"maksud_tujuan","label":"Maksud dan tujuan","type":"textarea","required":true,"placeholder":"Contoh: melaksanakan tugas dalam rangka ...","options":[]},{"key":"waktu_perjalanan","label":"Waktu perjalanan","type":"text","required":true,"placeholder":"Contoh: 1 (satu) hari, Kamis, 3 Desember 2026","options":[]},{"key":"nama_petugas","label":"Nama petugas","type":"text","required":true,"placeholder":"Contoh: Nama Petugas Contoh","options":[]},{"key":"nip_petugas","label":"NIP petugas","type":"text","required":false,"placeholder":"Contoh: 19xxxxxxxxxxxxxx","options":[]},{"key":"daerah_tujuan","label":"Daerah tujuan/pertemuan","type":"text","required":true,"placeholder":"Contoh: Dinas Pendidikan Provinsi Jawa Timur","options":[]},{"key":"petunjuk_arahan","label":"Petunjuk/arahan yang diberikan","type":"textarea","required":false,"placeholder":"Contoh: -","options":[]},{"key":"tujuan_laporan","label":"Tujuan","type":"textarea","required":true,"placeholder":"Contoh: mengikuti kegiatan ...","options":[]},{"key":"saran_tindakan","label":"Saran/tindakan","type":"textarea","required":false,"placeholder":"Contoh: -","options":[]},{"key":"lain_lain","label":"Lain-lain","type":"textarea","required":false,"placeholder":"Contoh: -","options":[]}]$tu_fields$::jsonb,
         $tu_body$DASAR : Surat Perintah Tugas Kepala SMA Negeri 1 Bancar
Nomor : {nomor_spt}
tanggal : {tanggal_spt}
MAKSUD DAN TUJUAN : {maksud_tujuan}
WAKTU PERJALANAN : {waktu_perjalanan}
NAMA PETUGAS : {nama_petugas}
DAERAH TUJUAN/PERTEMUAN : {daerah_tujuan}
PETUNJUK/ARAHAN YANG DIBERIKAN : {petunjuk_arahan}
TUJUAN : {tujuan_laporan}
SARAN/TINDAKAN : {saran_tindakan}
LAIN-LAIN : {lain_lain}

Bancar, {tanggal_surat}
Yang Bertanggungjawab,


{nama_petugas}
NIP. {nip_petugas}$tu_body$
)
update public.tu_templates t
set fields = coalesce(t.fields, '[]'::jsonb) || coalesce((
      select jsonb_agg(f.value)
      from jsonb_array_elements(c.fields) f
      where not exists (
        select 1 from jsonb_array_elements(coalesce(t.fields, '[]'::jsonb)) old
        where old ->> 'key' = f.value ->> 'key'
      )
    ), '[]'::jsonb),
    body_template = case
      when t.body_template like 'DASAR : Surat Perintah Tugas Kepala SMA Negeri 1 Bancar%'
       and t.body_template not like '%{tanggal_spt}%'
       and t.name = 'Laporan Perjalanan Dinas'
        then c.body
      else t.body_template
    end,
    meta_style = 'judul',
    signatory_mode = 'none',
    titled = true,
    show_detail_table = false,
    updated_at = now()
from canonical c
where t.slug = 'laporan-perjalanan-dinas';

select
  (select count(distinct slug) from public.tu_templates
   where slug = 'surat-perjalanan-dinas'
     and name = 'Surat Perintah Perjalanan Dinas (SPPD)'
     and meta_style = 'spd' and signatory_mode = 'none') as sppd_format_baru,
  (select count(distinct slug) from public.tu_templates
   where slug = 'laporan-perjalanan-dinas'
     and meta_style = 'judul' and signatory_mode = 'none') as laporan_format_baru,
  (select count(distinct slug) from public.tu_templates
   where slug = 'surat-perjalanan-dinas'
     and fields @> '[{"key":"pengesahan_1"}]'::jsonb
     and fields @> '[{"key":"catatan_pengesahan"}]'::jsonb) as field_pengesahan,
  (select count(distinct slug) from public.tu_templates
   where slug = 'laporan-perjalanan-dinas'
     and fields @> '[{"key":"tanggal_spt"}]'::jsonb) as field_tanggal_spt;
