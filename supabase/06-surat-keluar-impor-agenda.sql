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

-- ------------------------------------------------------------
-- VERIFIKASI AKHIR
-- Tanda berhasil: kolom_impor = 3, rpc_agenda = 1, rpc_impor = 1.
-- ------------------------------------------------------------
select
  (select count(*) from information_schema.columns
   where table_schema = 'public' and table_name = 'tu_letters'
     and column_name in ('creator_name', 'imported_at', 'import_source'))
    as kolom_impor,
  (select count(*) from pg_proc p
   join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'tu_outgoing_agenda')
    as rpc_agenda,
  (select count(*) from pg_proc p
   join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'tu_import_outgoing_letters')
    as rpc_impor;
