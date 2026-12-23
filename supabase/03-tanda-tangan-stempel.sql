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

-- Verifikasi akhir.
select
  (select count(*) from information_schema.columns
    where table_schema = 'public'
      and ((table_name = 'tu_signatories'
              and column_name in ('signature_path', 'signature_width'))
        or (table_name = 'tu_units'
              and column_name in ('stamp_path', 'stamp_width'))))
    as kolom_baru,
  (select count(*) from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname like 'tu_storage_aset_%')
    as policy_aset,
  (select count(*) from storage.buckets where id = 'surat-smancar')
    as storage_bucket;
