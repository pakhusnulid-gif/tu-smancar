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

-- ------------------------------------------------------------
-- 6. VERIFIKASI AKHIR
-- Tanda berhasil: kolom_pangkat = 1, kolom_surat_masuk = 8,
-- policy_master_admin = 4, policy_surat_masuk = 1,
-- policy_storage_masuk = 4, storage_bucket = 1.
-- ------------------------------------------------------------
select
  (select count(*) from information_schema.columns
    where table_schema = 'public'
      and table_name = 'tu_signatories'
      and column_name = 'rank_grade') as kolom_pangkat,
  (select count(*) from information_schema.columns
    where table_schema = 'public'
      and table_name = 'tu_incoming_letters'
      and column_name in (
        'agenda_number', 'agenda_year', 'origin_number', 'addressed_to',
        'disposition_note', 'status', 'scan_name', 'scan_mime'
      )) as kolom_surat_masuk,
  (select count(*) from pg_policies
    where schemaname = 'public'
      and policyname in (
        'tu_units_admin_write', 'tu_signatories_admin_write',
        'tu_classification_codes_admin_write', 'tu_templates_admin_write'
      )) as policy_master_admin,
  (select count(*) from pg_policies
    where schemaname = 'public'
      and tablename = 'tu_incoming_letters'
      and policyname = 'tu_incoming_staff') as policy_surat_masuk,
  (select count(*) from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname like 'tu_storage_masuk_%') as policy_storage_masuk,
  (select count(*) from storage.buckets
    where id = 'surat-smancar') as storage_bucket;
