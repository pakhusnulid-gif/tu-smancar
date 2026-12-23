-- ============================================================
-- TU SMANCAR - Skema Database MVP (Supabase / PostgreSQL)
-- SMA Negeri 1 Bancar
-- Versi: 0.1 - 23 Desember 2026
--
-- Cara pakai: Supabase Dashboard > SQL Editor > New query >
-- tempel SELURUH file ini > Run.
-- File ini aman dijalankan ulang (rerunnable): tabel memakai
-- IF NOT EXISTS, policy di-drop lalu dibuat lagi, seed memakai
-- ON CONFLICT DO NOTHING.
--
-- Prinsip utama:
-- 1. Draft TIDAK mengambil nomor.
-- 2. Nomor dikunci atomik saat guru menekan Ajukan
--    (fungsi tu_submit_letter), dua pengajuan bersamaan
--    tidak akan menerima nomor yang sama.
-- 3. Revisi mempertahankan nomor yang sama.
-- 4. Nomor batal tidak dipakai ulang dan tetap di buku agenda.
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- 1. PENGGUNA DAN ROLE
-- ------------------------------------------------------------

create table if not exists public.tu_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  role text not null default 'guru'
    check (role in ('guru', 'staff_tu', 'admin_tu')),
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.tu_profiles is
  'Profil pengguna TU SMANCAR. Role: guru, staff_tu, admin_tu.';

-- ------------------------------------------------------------
-- 2. UNIT PENERBIT, PENANDATANGAN, KODE KLASIFIKASI
-- ------------------------------------------------------------

create table if not exists public.tu_units (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  unit_code text not null,
  letterhead jsonb not null default '{}'::jsonb,
  logo_path text,
  -- Nomor WA tujuan konfirmasi pengajuan untuk unit ini,
  -- diisi Admin TU. Format bebas, aplikasi menormalkan ke 62...
  wa_number text,
  -- Gambar stempel PNG transparan di bucket surat-smancar:
  -- aset/stempel/<slug-unit>.png, lebar tampil di surat (px).
  stamp_path text,
  stamp_width integer not null default 110,
  -- Token pola: {kode} {kegiatan} {unit} {nomor} {bulan_romawi} {bulan} {tahun}
  number_pattern text not null,
  -- Urutan nomor dihitung per apa:
  --   unit     = satu urutan untuk seluruh unit
  --   code     = urutan terpisah per kode klasifikasi
  --   activity = urutan terpisah per kode kegiatan
  sequence_scope text not null default 'code'
    check (sequence_scope in ('unit', 'code', 'activity')),
  reset_period text not null default 'yearly'
    check (reset_period in ('yearly', 'monthly', 'never')),
  sequence_padding integer not null default 3
    check (sequence_padding between 1 and 6),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.tu_units is
  'Unit penerbit surat: Sekolah, DWP, OSIS. Masing-masing punya kop, pola nomor, dan penandatangan sendiri.';

-- Untuk database yang sudah terlanjur dibuat dari versi sebelumnya.
alter table public.tu_units
  add column if not exists wa_number text;

create table if not exists public.tu_user_units (
  user_id uuid not null references public.tu_profiles (id) on delete cascade,
  unit_id uuid not null references public.tu_units (id) on delete cascade,
  can_submit boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (user_id, unit_id)
);

comment on table public.tu_user_units is
  'Unit yang boleh dipakai seorang guru untuk mengajukan surat. Staff TU dan Admin TU melihat semua unit.';

create table if not exists public.tu_signatories (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.tu_units (id) on delete cascade,
  position_label text not null,
  person_name text,
  nip text,
  rank_label text,
  rank_grade text,
  -- Gambar tanda tangan PNG transparan di bucket surat-smancar:
  -- aset/tanda-tangan/<id>.png, lebar tampil di surat (px).
  signature_path text,
  signature_width integer not null default 150,
  sort_order integer not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tu_classification_codes (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.tu_units (id) on delete cascade,
  code text not null,
  label text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (unit_id, code)
);

comment on table public.tu_classification_codes is
  'Kode klasifikasi surat per unit, misalnya 005, 400.3, 420 untuk unit Sekolah. Label resmi diisi Admin TU.';

-- ------------------------------------------------------------
-- 3. TEMPLATE, PENERIMA, DATA ORANG
-- ------------------------------------------------------------

create table if not exists public.tu_templates (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.tu_units (id) on delete cascade,
  slug text not null,
  name text not null,
  description text,
  -- Definisi field formulir: [{key,label,type,required,options}]
  fields jsonb not null default '[]'::jsonb,
  body_template text not null default '',
  opening text,
  closing text,
  default_code text,
  default_sifat text not null default 'penting',
  meta_label text not null default 'Perihal',
  show_detail_table boolean not null default true,
  participants_mode text not null default 'pilihan'
    check (participants_mode in ('wajib', 'pilihan', 'tidak')),
  titled boolean not null default false,
  requires_participants boolean not null default false,
  sort_order integer not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (unit_id, slug)
);

create table if not exists public.tu_recipients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  organization text,
  address text,
  contact text,
  is_active boolean not null default true,
  created_by uuid references public.tu_profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tu_people (
  id uuid primary key default gen_random_uuid(),
  person_type text not null default 'lainnya'
    check (person_type in ('guru', 'siswa', 'lainnya')),
  full_name text not null,
  identifier_label text,
  identifier_value text,
  class_name text,
  position_label text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists tu_people_identifier_unique
  on public.tu_people (person_type, identifier_value)
  where identifier_value is not null and identifier_value <> '';

comment on table public.tu_people is
  'Master data guru dan siswa untuk dipilih sebagai peserta/petugas surat. identifier_value menampung NIP atau NISN.';

-- ------------------------------------------------------------
-- 4. SURAT KELUAR
-- ------------------------------------------------------------

create table if not exists public.tu_letters (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.tu_units (id),
  template_id uuid references public.tu_templates (id) on delete set null,
  classification_code_id uuid references public.tu_classification_codes (id) on delete set null,
  activity_code text,
  created_by uuid not null references public.tu_profiles (id),
  -- Peran pengaju pada surat ini, misalnya Panitia P5 atau Pembina OSIS.
  -- Disebut Peran, bukan Jabatan, karena bukan jabatan struktural.
  applicant_role text,
  creator_name text,
  imported_at timestamptz,
  import_source text,
  recipient_id uuid references public.tu_recipients (id) on delete set null,
  recipient_name text not null default '',
  subject text not null default '',
  letter_date date not null default current_date,
  event_start timestamptz,
  event_end timestamptz,
  location text,
  form_data jsonb not null default '{}'::jsonb,
  body_snapshot text,
  status text not null default 'draft'
    check (status in (
      'draft', 'diajukan', 'perlu_revisi', 'disetujui_tu',
      'menunggu_tanda_tangan', 'terbit', 'terkirim',
      'diarsipkan', 'batal'
    )),
  series_key text,
  sequence_number integer,
  number_full text,
  submitted_at timestamptz,
  approved_at timestamptz,
  approved_by uuid references public.tu_profiles (id) on delete set null,
  issued_at timestamptz,
  sent_at timestamptz,
  archived_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by uuid references public.tu_profiles (id) on delete set null,
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (event_end is null or event_start is null or event_end >= event_start),
  check (
    (status = 'draft' and number_full is null)
    or status <> 'draft'
  ),
  check (status <> 'batal' or (cancel_reason is not null and cancel_reason <> ''))
);

create unique index if not exists tu_letters_number_full_unique
  on public.tu_letters (number_full)
  where number_full is not null;

create unique index if not exists tu_letters_series_sequence_unique
  on public.tu_letters (series_key, sequence_number)
  where series_key is not null and sequence_number is not null;

create index if not exists tu_letters_status_idx
  on public.tu_letters (status, submitted_at desc);
create index if not exists tu_letters_creator_idx
  on public.tu_letters (created_by, created_at desc);
create index if not exists tu_letters_unit_date_idx
  on public.tu_letters (unit_id, letter_date desc);
create index if not exists tu_letters_subject_idx
  on public.tu_letters using gin (to_tsvector('simple', subject || ' ' || recipient_name));

comment on table public.tu_letters is
  'Surat keluar. Nomor resmi hanya terisi setelah diajukan; nomor batal tetap tersimpan untuk buku agenda.';

-- Untuk database yang sudah terlanjur dibuat dari versi sebelumnya.
alter table public.tu_letters
  add column if not exists applicant_role text,
  add column if not exists creator_name text,
  add column if not exists imported_at timestamptz,
  add column if not exists import_source text;

create table if not exists public.tu_letter_participants (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid not null references public.tu_letters (id) on delete cascade,
  person_id uuid references public.tu_people (id) on delete set null,
  full_name text not null,
  identifier_value text,
  class_or_position text,
  organization_role text,
  sort_order integer not null default 1,
  created_at timestamptz not null default now()
);

create index if not exists tu_letter_participants_letter_idx
  on public.tu_letter_participants (letter_id, sort_order);

comment on table public.tu_letter_participants is
  'Lampiran daftar nama peserta/petugas. Nama disalin sebagai snapshot agar arsip tidak berubah saat master data berubah.';

create table if not exists public.tu_letter_files (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid not null references public.tu_letters (id) on delete cascade,
  file_kind text not null
    check (file_kind in ('pdf', 'docx', 'scan_final', 'lampiran')),
  storage_path text not null unique,
  file_name text not null,
  mime_type text,
  size_bytes bigint,
  uploaded_by uuid references public.tu_profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

comment on table public.tu_letter_files is
  'Berkas surat di Supabase Storage bucket surat-smancar. Jalur berkas: <letter_id>/<nama-berkas>.';

create table if not exists public.tu_letter_reviews (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid not null references public.tu_letters (id) on delete cascade,
  reviewer_id uuid not null references public.tu_profiles (id),
  action text not null
    check (action in ('minta_revisi', 'setujui', 'batal', 'catatan')),
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.tu_letter_status_history (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid not null references public.tu_letters (id) on delete cascade,
  from_status text,
  to_status text not null,
  changed_by uuid references public.tu_profiles (id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists tu_letter_history_letter_idx
  on public.tu_letter_status_history (letter_id, created_at);

-- Penghitung nomor. Hanya disentuh fungsi tu_submit_letter.
create table if not exists public.tu_number_counters (
  series_key text primary key,
  unit_id uuid not null references public.tu_units (id),
  classification_code_id uuid references public.tu_classification_codes (id) on delete set null,
  activity_code text,
  period_year integer,
  period_month integer,
  last_number integer not null default 0 check (last_number >= 0),
  updated_at timestamptz not null default now()
);

comment on table public.tu_number_counters is
  'Penghitung urutan nomor per seri. Untuk migrasi, Admin TU mengisi last_number sesuai nomor terakhir buku agenda manual.';

-- ------------------------------------------------------------
-- 5. SURAT MASUK DAN DISPOSISI (menu Surat Masuk Staff TU)
-- ------------------------------------------------------------

create table if not exists public.tu_incoming_letters (
  id uuid primary key default gen_random_uuid(),
  received_date date not null default current_date,
  agenda_number integer,
  agenda_year integer,
  incoming_number text,
  letter_date date,
  origin_number text,
  sender text not null,
  subject text not null,
  sifat text not null default 'biasa'
    check (sifat in ('biasa', 'penting', 'segera', 'rahasia')),
  addressed_to text,
  disposition_note text,
  status text not null default 'baru'
    check (status in ('baru', 'didisposisikan', 'selesai', 'diarsipkan')),
  storage_path text,
  scan_name text,
  scan_mime text,
  recorded_by uuid references public.tu_profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tu_dispositions (
  id uuid primary key default gen_random_uuid(),
  incoming_letter_id uuid not null
    references public.tu_incoming_letters (id) on delete cascade,
  assigned_to uuid not null references public.tu_profiles (id),
  instruction text,
  due_date date,
  status text not null default 'baru'
    check (status in ('baru', 'dikerjakan', 'selesai')),
  completion_note text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Untuk database yang sudah terlanjur dibuat dari versi sebelumnya
-- (setara 04-pangkat-crud-surat-masuk.sql).
alter table public.tu_signatories
  add column if not exists rank_grade text;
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
create unique index if not exists tu_incoming_agenda_unique
  on public.tu_incoming_letters (agenda_year, agenda_number)
  where agenda_number is not null;

create table if not exists public.tu_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.tu_profiles (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists tu_audit_logs_entity_idx
  on public.tu_audit_logs (entity, entity_id, created_at desc);

-- ------------------------------------------------------------
-- 6. FUNGSI BANTU DAN TRIGGER UMUM
-- ------------------------------------------------------------

create or replace function public.tu_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'tu_profiles', 'tu_units', 'tu_signatories',
    'tu_classification_codes', 'tu_templates', 'tu_recipients',
    'tu_people', 'tu_letters', 'tu_incoming_letters', 'tu_dispositions'
  ]
  loop
    execute format('drop trigger if exists %I_touch on public.%I', t, t);
    execute format(
      'create trigger %I_touch before update on public.%I
       for each row execute function public.tu_touch_updated_at()', t, t);
  end loop;
end;
$$;

create or replace function public.tu_current_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.tu_profiles
  where id = auth.uid() and is_active;
$$;

create or replace function public.tu_is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.tu_current_role() in ('staff_tu', 'admin_tu'), false);
$$;

create or replace function public.tu_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.tu_current_role() = 'admin_tu', false);
$$;

create or replace function public.tu_roman_month(p_month integer)
returns text
language sql
immutable
as $$
  select (array['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'])[p_month];
$$;

create or replace function public.tu_format_number(
  p_pattern text,
  p_code text,
  p_activity text,
  p_unit_code text,
  p_sequence integer,
  p_padding integer,
  p_date date
)
returns text
language sql
immutable
as $$
  select replace(replace(replace(replace(replace(replace(replace(
    p_pattern,
    '{kode}', coalesce(p_code, '')),
    '{kegiatan}', coalesce(p_activity, '')),
    '{unit}', coalesce(p_unit_code, '')),
    '{nomor}', lpad(p_sequence::text, p_padding, '0')),
    '{bulan_romawi}', public.tu_roman_month(extract(month from p_date)::integer)),
    '{bulan}', lpad(extract(month from p_date)::integer::text, 2, '0')),
    '{tahun}', extract(year from p_date)::integer::text);
$$;

-- Profil otomatis saat pengguna baru mendaftar.
create or replace function public.tu_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.tu_profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'guru'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists tu_on_auth_user_created on auth.users;
create trigger tu_on_auth_user_created
  after insert on auth.users
  for each row execute function public.tu_handle_new_user();

-- Cegah perubahan role oleh bukan admin.
create or replace function public.tu_guard_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role
     and auth.uid() is not null
     and not public.tu_is_admin() then
    raise exception 'Hanya Admin TU yang dapat mengubah role pengguna.';
  end if;
  return new;
end;
$$;

drop trigger if exists tu_guard_profile_role on public.tu_profiles;
create trigger tu_guard_profile_role
  before update on public.tu_profiles
  for each row execute function public.tu_guard_profile_role();

-- Status dan nomor surat hanya berubah lewat fungsi resmi.
create or replace function public.tu_guard_letter_protected()
returns trigger
language plpgsql
as $$
begin
  if coalesce(current_setting('tu.internal', true), '') <> '1' then
    if new.status is distinct from old.status
       or new.number_full is distinct from old.number_full
       or new.series_key is distinct from old.series_key
       or new.sequence_number is distinct from old.sequence_number then
      raise exception 'Status dan nomor surat hanya dapat diubah melalui fungsi resmi TU SMANCAR.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists tu_guard_letter_protected on public.tu_letters;
create trigger tu_guard_letter_protected
  before update on public.tu_letters
  for each row execute function public.tu_guard_letter_protected();

-- ------------------------------------------------------------
-- 7. FUNGSI INTI: AJUKAN SURAT DAN KUNCI NOMOR
-- ------------------------------------------------------------

create or replace function public.tu_submit_letter(p_letter_id uuid)
returns public.tu_letters
language plpgsql
security definer
set search_path = public
as $$
declare
  v_letter public.tu_letters;
  v_unit public.tu_units;
  v_code text;
  v_series_key text;
  v_sequence integer;
  v_number text;
  v_year integer;
  v_month integer;
begin
  select * into v_letter
  from public.tu_letters
  where id = p_letter_id
  for update;

  if not found then
    raise exception 'Surat tidak ditemukan.';
  end if;

  if v_letter.created_by <> auth.uid() and not public.tu_is_staff() then
    raise exception 'Anda tidak berhak mengajukan surat ini.';
  end if;

  perform set_config('tu.internal', '1', true);

  -- Pengajuan ulang setelah revisi: nomor tetap sama.
  if v_letter.status = 'perlu_revisi' then
    update public.tu_letters
    set status = 'diajukan', submitted_at = now()
    where id = p_letter_id
    returning * into v_letter;

    insert into public.tu_letter_status_history
      (letter_id, from_status, to_status, changed_by, note)
    values (p_letter_id, 'perlu_revisi', 'diajukan', auth.uid(),
            'Diajukan ulang setelah revisi, nomor tetap sama.');
    return v_letter;
  end if;

  if v_letter.status <> 'draft' then
    raise exception 'Surat berstatus % tidak dapat diajukan.', v_letter.status;
  end if;

  select * into v_unit from public.tu_units where id = v_letter.unit_id;

  select code into v_code
  from public.tu_classification_codes
  where id = v_letter.classification_code_id;

  if v_unit.sequence_scope = 'code' and v_code is null then
    raise exception 'Kode klasifikasi wajib dipilih untuk unit %.', v_unit.name;
  end if;

  if v_unit.sequence_scope = 'activity'
     and coalesce(v_letter.activity_code, '') = '' then
    raise exception 'Kode kegiatan wajib diisi untuk unit %.', v_unit.name;
  end if;

  v_year := case when v_unit.reset_period in ('yearly', 'monthly')
                 then extract(year from v_letter.letter_date)::integer end;
  v_month := case when v_unit.reset_period = 'monthly'
                  then extract(month from v_letter.letter_date)::integer end;

  v_series_key := v_unit.slug
    || ':' || case v_unit.sequence_scope
                when 'code' then coalesce(v_code, '-')
                when 'activity' then coalesce(v_letter.activity_code, '-')
                else '-'
              end
    || ':' || coalesce(v_year::text, 'semua')
    || ':' || coalesce(v_month::text, '-');

  -- Penguncian atomik: baris penghitung dikunci oleh upsert ini,
  -- sehingga dua pengajuan bersamaan menerima nomor berbeda.
  insert into public.tu_number_counters (
    series_key, unit_id, classification_code_id, activity_code,
    period_year, period_month, last_number
  )
  values (
    v_series_key, v_unit.id, v_letter.classification_code_id,
    v_letter.activity_code, v_year, v_month, 1
  )
  on conflict (series_key) do update
    set last_number = public.tu_number_counters.last_number + 1,
        updated_at = now()
  returning last_number into v_sequence;

  v_number := public.tu_format_number(
    v_unit.number_pattern, v_code, v_letter.activity_code,
    v_unit.unit_code, v_sequence, v_unit.sequence_padding,
    v_letter.letter_date
  );

  update public.tu_letters
  set status = 'diajukan',
      series_key = v_series_key,
      sequence_number = v_sequence,
      number_full = v_number,
      submitted_at = now()
  where id = p_letter_id
  returning * into v_letter;

  insert into public.tu_letter_status_history
    (letter_id, from_status, to_status, changed_by, note)
  values (p_letter_id, 'draft', 'diajukan', auth.uid(),
          'Nomor terkunci: ' || v_number);

  insert into public.tu_audit_logs (actor_id, action, entity, entity_id, metadata)
  values (auth.uid(), 'submit_letter', 'tu_letters', p_letter_id,
          jsonb_build_object('number_full', v_number, 'series_key', v_series_key));

  return v_letter;
end;
$$;

-- ------------------------------------------------------------
-- 8. FUNGSI INTI: PERUBAHAN STATUS OLEH STAFF TU
-- ------------------------------------------------------------

create or replace function public.tu_transition_letter(
  p_letter_id uuid,
  p_new_status text,
  p_note text default null
)
returns public.tu_letters
language plpgsql
security definer
set search_path = public
as $$
declare
  v_letter public.tu_letters;
  v_old_status text;
  v_allowed boolean;
begin
  if not public.tu_is_staff() then
    raise exception 'Hanya Staff TU yang dapat mengubah status surat.';
  end if;

  select * into v_letter
  from public.tu_letters
  where id = p_letter_id
  for update;

  if not found then
    raise exception 'Surat tidak ditemukan.';
  end if;

  v_allowed := case
    when v_letter.status = 'diajukan'
         and p_new_status in ('perlu_revisi', 'disetujui_tu', 'batal') then true
    when v_letter.status = 'perlu_revisi'
         and p_new_status = 'batal' then true
    when v_letter.status = 'disetujui_tu'
         and p_new_status in ('menunggu_tanda_tangan', 'batal') then true
    when v_letter.status = 'menunggu_tanda_tangan'
         and p_new_status in ('terbit', 'batal') then true
    when v_letter.status = 'terbit'
         and p_new_status in ('terkirim', 'diarsipkan') then true
    when v_letter.status = 'terkirim'
         and p_new_status = 'diarsipkan' then true
    else false
  end;

  if not v_allowed then
    raise exception 'Perubahan status dari % ke % tidak diizinkan.',
      v_letter.status, p_new_status;
  end if;

  if p_new_status in ('perlu_revisi', 'batal')
     and coalesce(trim(p_note), '') = '' then
    raise exception 'Catatan wajib diisi untuk status %.', p_new_status;
  end if;

  v_old_status := v_letter.status;

  perform set_config('tu.internal', '1', true);

  update public.tu_letters
  set status = p_new_status,
      approved_at = case when p_new_status = 'disetujui_tu'
                         then now() else approved_at end,
      approved_by = case when p_new_status = 'disetujui_tu'
                         then auth.uid() else approved_by end,
      issued_at = case when p_new_status = 'terbit'
                       then now() else issued_at end,
      sent_at = case when p_new_status = 'terkirim'
                     then now() else sent_at end,
      archived_at = case when p_new_status = 'diarsipkan'
                         then now() else archived_at end,
      cancelled_at = case when p_new_status = 'batal'
                          then now() else cancelled_at end,
      cancelled_by = case when p_new_status = 'batal'
                          then auth.uid() else cancelled_by end,
      cancel_reason = case when p_new_status = 'batal'
                           then p_note else cancel_reason end
  where id = p_letter_id
  returning * into v_letter;

  insert into public.tu_letter_status_history
    (letter_id, from_status, to_status, changed_by, note)
  values (p_letter_id, v_old_status, p_new_status, auth.uid(), p_note);

  if p_new_status in ('perlu_revisi', 'disetujui_tu', 'batal') then
    insert into public.tu_letter_reviews (letter_id, reviewer_id, action, note)
    values (
      p_letter_id, auth.uid(),
      case p_new_status
        when 'perlu_revisi' then 'minta_revisi'
        when 'disetujui_tu' then 'setujui'
        else 'batal'
      end,
      p_note
    );
  end if;

  insert into public.tu_audit_logs (actor_id, action, entity, entity_id, metadata)
  values (auth.uid(), 'transition_letter', 'tu_letters', p_letter_id,
          jsonb_build_object('to_status', p_new_status, 'note', p_note));

  return v_letter;
end;
$$;

-- ------------------------------------------------------------
-- 9. VIEW BUKU AGENDA DAN RINGKASAN
-- ------------------------------------------------------------

create or replace view public.tu_letter_agenda
with (security_invoker = true)
as
select
  l.id,
  l.number_full,
  l.letter_date,
  l.subject,
  l.recipient_name,
  l.status,
  l.cancel_reason,
  l.submitted_at,
  u.slug as unit_slug,
  u.name as unit_name,
  c.code as classification_code,
  l.activity_code,
  t.name as template_name,
  p.full_name as created_by_name
from public.tu_letters l
join public.tu_units u on u.id = l.unit_id
left join public.tu_classification_codes c
  on c.id = l.classification_code_id
left join public.tu_templates t on t.id = l.template_id
left join public.tu_profiles p on p.id = l.created_by
where l.number_full is not null;

comment on view public.tu_letter_agenda is
  'Buku agenda surat keluar, termasuk nomor batal. Mengikuti RLS pengguna yang membuka.';

-- ------------------------------------------------------------
-- RPC agenda metadata untuk semua pengguna login
-- ------------------------------------------------------------
create or replace function public.tu_outgoing_agenda()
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



-- ------------------------------------------------------------
-- 10. ROW LEVEL SECURITY
-- ------------------------------------------------------------

alter table public.tu_profiles enable row level security;
alter table public.tu_units enable row level security;
alter table public.tu_user_units enable row level security;
alter table public.tu_signatories enable row level security;
alter table public.tu_classification_codes enable row level security;
alter table public.tu_templates enable row level security;
alter table public.tu_recipients enable row level security;
alter table public.tu_people enable row level security;
alter table public.tu_letters enable row level security;
alter table public.tu_letter_participants enable row level security;
alter table public.tu_letter_files enable row level security;
alter table public.tu_letter_reviews enable row level security;
alter table public.tu_letter_status_history enable row level security;
alter table public.tu_number_counters enable row level security;
alter table public.tu_incoming_letters enable row level security;
alter table public.tu_dispositions enable row level security;
alter table public.tu_audit_logs enable row level security;

-- Profil
drop policy if exists tu_profiles_select on public.tu_profiles;
create policy tu_profiles_select on public.tu_profiles
  for select to authenticated
  using (id = auth.uid() or public.tu_is_staff());

drop policy if exists tu_profiles_update on public.tu_profiles;
create policy tu_profiles_update on public.tu_profiles
  for update to authenticated
  using (id = auth.uid() or public.tu_is_admin())
  with check (id = auth.uid() or public.tu_is_admin());

-- Master data: semua pengguna login boleh membaca, admin mengelola.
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

-- Keanggotaan unit
drop policy if exists tu_user_units_select on public.tu_user_units;
create policy tu_user_units_select on public.tu_user_units
  for select to authenticated
  using (user_id = auth.uid() or public.tu_is_staff());

drop policy if exists tu_user_units_admin_write on public.tu_user_units;
create policy tu_user_units_admin_write on public.tu_user_units
  for all to authenticated
  using (public.tu_is_admin())
  with check (public.tu_is_admin());

-- Penerima dan data orang
drop policy if exists tu_recipients_select on public.tu_recipients;
create policy tu_recipients_select on public.tu_recipients
  for select to authenticated using (true);

drop policy if exists tu_recipients_insert on public.tu_recipients;
create policy tu_recipients_insert on public.tu_recipients
  for insert to authenticated
  with check (created_by = auth.uid());

drop policy if exists tu_recipients_staff_write on public.tu_recipients;
create policy tu_recipients_staff_write on public.tu_recipients
  for update to authenticated
  using (public.tu_is_staff())
  with check (public.tu_is_staff());

drop policy if exists tu_people_select on public.tu_people;
create policy tu_people_select on public.tu_people
  for select to authenticated using (true);

drop policy if exists tu_people_staff_write on public.tu_people;
create policy tu_people_staff_write on public.tu_people
  for all to authenticated
  using (public.tu_is_staff())
  with check (public.tu_is_staff());

-- Surat keluar
drop policy if exists tu_letters_select on public.tu_letters;
create policy tu_letters_select on public.tu_letters
  for select to authenticated
  using (created_by = auth.uid() or public.tu_is_staff());

drop policy if exists tu_letters_insert on public.tu_letters;
create policy tu_letters_insert on public.tu_letters
  for insert to authenticated
  with check (
    created_by = auth.uid()
    and status = 'draft'
    and number_full is null
    and (
      public.tu_is_staff()
      or exists (
        select 1 from public.tu_user_units uu
        where uu.user_id = auth.uid()
          and uu.unit_id = tu_letters.unit_id
          and uu.can_submit
      )
    )
  );

drop policy if exists tu_letters_update_own on public.tu_letters;
create policy tu_letters_update_own on public.tu_letters
  for update to authenticated
  using (created_by = auth.uid() and status in ('draft', 'perlu_revisi'))
  with check (created_by = auth.uid() and status in ('draft', 'perlu_revisi'));

drop policy if exists tu_letters_delete_draft on public.tu_letters;
create policy tu_letters_delete_draft on public.tu_letters
  for delete to authenticated
  using (created_by = auth.uid() and status = 'draft');

-- Lampiran peserta, berkas, ulasan, riwayat mengikuti suratnya.
drop policy if exists tu_participants_select on public.tu_letter_participants;
create policy tu_participants_select on public.tu_letter_participants
  for select to authenticated
  using (
    exists (
      select 1 from public.tu_letters l
      where l.id = letter_id
        and (l.created_by = auth.uid() or public.tu_is_staff())
    )
  );

drop policy if exists tu_participants_write on public.tu_letter_participants;
create policy tu_participants_write on public.tu_letter_participants
  for insert to authenticated
  with check (
    exists (
      select 1 from public.tu_letters l
      where l.id = letter_id
        and l.created_by = auth.uid()
        and l.status in ('draft', 'perlu_revisi')
    )
  );

drop policy if exists tu_participants_update on public.tu_letter_participants;
create policy tu_participants_update on public.tu_letter_participants
  for update to authenticated
  using (
    exists (
      select 1 from public.tu_letters l
      where l.id = letter_id
        and l.created_by = auth.uid()
        and l.status in ('draft', 'perlu_revisi')
    )
  )
  with check (
    exists (
      select 1 from public.tu_letters l
      where l.id = letter_id
        and l.created_by = auth.uid()
        and l.status in ('draft', 'perlu_revisi')
    )
  );

drop policy if exists tu_participants_delete on public.tu_letter_participants;
create policy tu_participants_delete on public.tu_letter_participants
  for delete to authenticated
  using (
    exists (
      select 1 from public.tu_letters l
      where l.id = letter_id
        and l.created_by = auth.uid()
        and l.status in ('draft', 'perlu_revisi')
    )
  );

drop policy if exists tu_files_select on public.tu_letter_files;
create policy tu_files_select on public.tu_letter_files
  for select to authenticated
  using (
    exists (
      select 1 from public.tu_letters l
      where l.id = letter_id
        and (l.created_by = auth.uid() or public.tu_is_staff())
    )
  );

drop policy if exists tu_files_insert on public.tu_letter_files;
create policy tu_files_insert on public.tu_letter_files
  for insert to authenticated
  with check (
    exists (
      select 1 from public.tu_letters l
      where l.id = letter_id
        and (l.created_by = auth.uid() or public.tu_is_staff())
    )
  );

drop policy if exists tu_files_delete on public.tu_letter_files;
create policy tu_files_delete on public.tu_letter_files
  for delete to authenticated
  using (public.tu_is_staff());

drop policy if exists tu_reviews_select on public.tu_letter_reviews;
create policy tu_reviews_select on public.tu_letter_reviews
  for select to authenticated
  using (
    exists (
      select 1 from public.tu_letters l
      where l.id = letter_id
        and (l.created_by = auth.uid() or public.tu_is_staff())
    )
  );

drop policy if exists tu_history_select on public.tu_letter_status_history;
create policy tu_history_select on public.tu_letter_status_history
  for select to authenticated
  using (
    exists (
      select 1 from public.tu_letters l
      where l.id = letter_id
        and (l.created_by = auth.uid() or public.tu_is_staff())
    )
  );

-- Penghitung nomor: tidak ada policy, hanya fungsi resmi yang menyentuh.

-- Surat masuk dan disposisi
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

drop policy if exists tu_dispositions_assignee_update on public.tu_dispositions;
create policy tu_dispositions_assignee_update on public.tu_dispositions
  for update to authenticated
  using (assigned_to = auth.uid())
  with check (assigned_to = auth.uid());

-- Audit log hanya Admin TU.
drop policy if exists tu_audit_admin_select on public.tu_audit_logs;
create policy tu_audit_admin_select on public.tu_audit_logs
  for select to authenticated
  using (public.tu_is_admin());

-- ------------------------------------------------------------
-- 11. STORAGE BERKAS SURAT
-- ------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('surat-smancar', 'surat-smancar', false)
on conflict (id) do nothing;

drop policy if exists tu_storage_select on storage.objects;
create policy tu_storage_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'surat-smancar'
    and exists (
      select 1 from public.tu_letters l
      where l.id::text = split_part(name, '/', 1)
        and (l.created_by = auth.uid() or public.tu_is_staff())
    )
  );

drop policy if exists tu_storage_insert on storage.objects;
create policy tu_storage_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'surat-smancar'
    and exists (
      select 1 from public.tu_letters l
      where l.id::text = split_part(name, '/', 1)
        and (l.created_by = auth.uid() or public.tu_is_staff())
    )
  );

drop policy if exists tu_storage_update on storage.objects;
create policy tu_storage_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'surat-smancar'
    and exists (
      select 1 from public.tu_letters l
      where l.id::text = split_part(name, '/', 1)
        and (l.created_by = auth.uid() or public.tu_is_staff())
    )
  );

drop policy if exists tu_storage_delete on storage.objects;
create policy tu_storage_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'surat-smancar'
    and public.tu_is_staff()
  );

-- Kolom tanda tangan/stempel untuk database yang dibuat dari
-- versi sebelumnya (setara 03-tanda-tangan-stempel.sql).
alter table public.tu_signatories
  add column if not exists signature_path text;
alter table public.tu_signatories
  add column if not exists signature_width integer not null default 150;
alter table public.tu_units
  add column if not exists stamp_path text;
alter table public.tu_units
  add column if not exists stamp_width integer not null default 110;

-- Aset tanda tangan/stempel: baca pengguna login, tulis Admin TU.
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

-- Scan surat masuk: masuk/<id>/..., hanya Staff/Admin TU.
drop policy if exists tu_storage_masuk_select on storage.objects;
create policy tu_storage_masuk_select on storage.objects
  for select to authenticated
  using (bucket_id = 'surat-smancar' and name like 'masuk/%' and public.tu_is_staff());
drop policy if exists tu_storage_masuk_insert on storage.objects;
create policy tu_storage_masuk_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'surat-smancar' and name like 'masuk/%' and public.tu_is_staff());
drop policy if exists tu_storage_masuk_update on storage.objects;
create policy tu_storage_masuk_update on storage.objects
  for update to authenticated
  using (bucket_id = 'surat-smancar' and name like 'masuk/%' and public.tu_is_staff())
  with check (bucket_id = 'surat-smancar' and name like 'masuk/%' and public.tu_is_staff());
drop policy if exists tu_storage_masuk_delete on storage.objects;
create policy tu_storage_masuk_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'surat-smancar' and name like 'masuk/%' and public.tu_is_staff());

-- ------------------------------------------------------------
-- 12. SEED AWAL: UNIT, KODE, PENANDATANGAN, TEMPLATE
-- Nama penandatangan sengaja dikosongkan, diisi Admin TU.
-- ------------------------------------------------------------

insert into public.tu_units
  (slug, name, unit_code, number_pattern, sequence_scope, reset_period, letterhead)
values
  (
    'sekolah', 'Sekolah', '101.6.22.6',
    '{kode}/{nomor}/{unit}/{tahun}', 'code', 'yearly',
    jsonb_build_object(
      'line1', 'PEMERINTAH PROVINSI JAWA TIMUR',
      'line2', 'DINAS PENDIDIKAN',
      'line3', 'SEKOLAH MENENGAH ATAS NEGERI 1 BANCAR',
      'address', 'Jalan Desa Bancar-Ngampelrejo, Bancar, Tuban 62354',
      'phone', '(0356) 4161711',
      'email', 'sman1.bancar@yahoo.co.id',
      'website', 'https://sman1bancar.sch.id/'
    )
  ),
  (
    'dwp', 'DWP', 'DWP.SMAN1BANCAR',
    '{nomor}/{unit}/{tahun}', 'unit', 'yearly',
    jsonb_build_object(
      'line1', 'DHARMA WANITA PERSATUAN',
      'line2', 'DINAS PENDIDIKAN PROVINSI JAWA TIMUR',
      'line3', 'CABANG DINAS PENDIDIKAN WILAYAH BOJONEGORO - TUBAN',
      'line4', 'SEKOLAH MENENGAH ATAS NEGERI 1 BANCAR',
      'address', 'Jalan Desa Bancar-Ngampelrejo, Bancar, Tuban 62354',
      'phone', '(0356) 4161711'
    )
  ),
  (
    'osis', 'OSIS', 'OSIS.SMAN1BANCAR',
    '{nomor}/{kegiatan}/{unit}/{bulan_romawi}/{tahun}',
    'activity', 'yearly',
    jsonb_build_object(
      'line1', 'ORGANISASI SISWA INTRA SEKOLAH',
      'line2', 'SMA NEGERI 1 BANCAR',
      'address', 'Jl. Desa Bancar-Ngampelrejo, Tuban 62354',
      'email', 'sman1.bancar@yahoo.co.id'
    )
  )
on conflict (slug) do nothing;

insert into public.tu_classification_codes (unit_id, code, label)
select u.id, v.code, v.label
from public.tu_units u
join (values
  ('005', 'Undangan dan permohonan kegiatan (label resmi menunggu konfirmasi TU)'),
  ('400.3', 'Rekomendasi (label resmi menunggu konfirmasi TU)'),
  ('420', 'Keterangan (label resmi menunggu konfirmasi TU)'),
  ('400.3.8', 'Pemberitahuan kegiatan internal (label resmi menunggu konfirmasi TU)')
) as v(code, label) on true
where u.slug = 'sekolah'
on conflict (unit_id, code) do nothing;

insert into public.tu_signatories (unit_id, position_label, sort_order)
select u.id, v.position_label, v.sort_order
from public.tu_units u
join (values
  ('sekolah', 'Kepala SMA Negeri 1 Bancar', 1),
  ('dwp', 'Ketua DWP SMA Negeri 1 Bancar', 1),
  ('osis', 'Pembina OSIS', 1),
  ('osis', 'Ketua OSIS', 2)
) as v(slug, position_label, sort_order) on v.slug = u.slug
where not exists (
  select 1 from public.tu_signatories s
  where s.unit_id = u.id and s.position_label = v.position_label
);

insert into public.tu_templates
  (unit_id, slug, name, description, requires_participants, sort_order)
select u.id, v.slug, v.name, v.description, v.requires_participants, v.sort_order
from public.tu_units u
join (values
  ('sekolah', 'permohonan-peminjaman', 'Permohonan Peminjaman Alat/Tempat',
   'Memohon peminjaman alat atau izin pemakaian tempat untuk kegiatan.', false, 1),
  ('sekolah', 'permohonan-dispensasi', 'Permohonan Dispensasi',
   'Memohon izin/dispensasi kehadiran guru atau siswa.', false, 2),
  ('sekolah', 'undangan-kegiatan', 'Undangan Kegiatan',
   'Mengundang penerima menghadiri kegiatan sekolah.', false, 3),
  ('sekolah', 'surat-tugas', 'Surat Tugas',
   'Menugaskan guru/siswa mengikuti kegiatan.', true, 4),
  ('sekolah', 'keterangan-guru-aktif', 'Surat Keterangan Guru Aktif',
   'Menerangkan guru aktif mengajar di sekolah.', false, 5),
  ('sekolah', 'keterangan-kelakuan-baik', 'Surat Keterangan Kelakuan Baik',
   'Menerangkan kelakuan baik siswa.', false, 6),
  ('sekolah', 'rekomendasi-lomba', 'Surat Rekomendasi Lomba/Kegiatan',
   'Memberikan rekomendasi siswa mengikuti lomba atau kegiatan.', true, 7),
  ('sekolah', 'ucapan-terima-kasih', 'Ucapan Terima Kasih',
   'Mengucapkan terima kasih atas dukungan kegiatan.', false, 8),
  ('sekolah', 'pemberitahuan-kegiatan-internal', 'Pemberitahuan Kegiatan Internal',
   'Memberitahukan rapat dinas, upacara hari besar, purna siswa, dan kegiatan internal kepada Dewan Guru dan Staf TAS.', false, 9),
  ('dwp', 'pernyataan-anggota-dwp', 'Surat Pernyataan Anggota DWP',
   'Menyatakan daftar nama adalah anggota DWP, dengan lampiran peserta.', true, 1),
  ('dwp', 'undangan-dwp', 'Undangan DWP',
   'Mengundang anggota DWP menghadiri kegiatan.', false, 2),
  ('osis', 'permohonan-pemateri', 'Permohonan Pemateri/Narasumber',
   'Memohon kesediaan menjadi pemateri kegiatan OSIS.', false, 1)
) as v(unit_slug, slug, name, description, requires_participants, sort_order)
  on v.unit_slug = u.slug
on conflict (unit_id, slug) do nothing;

-- Redaksi awal 12 template + field formulirnya (sama dengan
-- supabase/05-template-crud.sql; hanya mengisi yang masih kosong).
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

-- ------------------------------------------------------------
-- 13. VERIFIKASI AKHIR
-- Tanda berhasil: units = 3, templates = 12 (slug unik),
-- classification_codes = 4, signatories = 4.
-- ------------------------------------------------------------

select
  (select count(*) from public.tu_units) as units,
  (select count(distinct slug) from public.tu_templates) as templates,
  (select count(*) from public.tu_classification_codes) as classification_codes,
  (select count(*) from public.tu_signatories) as signatories,
  (select count(*) from storage.buckets where id = 'surat-smancar') as storage_bucket;
