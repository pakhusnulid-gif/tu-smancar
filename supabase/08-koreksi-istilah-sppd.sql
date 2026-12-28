-- ============================================================
-- TU SMANCAR — Pembaruan 08: koreksi istilah SPPD
-- Jalankan seluruh isi file ini di SQL Editor Supabase
-- project tu-smancar. Aman dijalankan ulang (idempoten),
-- berdiri sendiri sesudah SQL 07, dan tidak menghapus data.
--
-- Istilah resmi: SPPD = Surat Perintah Perjalanan Dinas.
-- File sumber Admin TU bernama SPPD, walaupun judul internal
-- DOCX sumber masih tertulis Surat Perjalanan Dinas (SPD).
--
-- Slug lama surat-perjalanan-dinas dan nilai internal
-- meta_style 'spd' sengaja dipertahankan agar surat, draft,
-- dan template lama tidak putus. Yang diubah hanya nama,
-- deskripsi, dan frasa catatan yang masih persis bawaan lama.
-- Nama/redaksi khusus hasil edit Admin TU tidak ditimpa.
-- Snapshot surat yang sudah diajukan tidak diubah.
--
-- Tanda berhasil di query terakhir:
-- template_sppd = 1, template_spd_lama = 0.
-- ============================================================

update public.tu_templates
set name = 'Surat Perintah Perjalanan Dinas (SPPD)',
    description = case
      when description = 'Formulir Surat Perjalanan Dinas beserta pengesahan berangkat/tiba dan catatan perjalanan.'
        then 'Formulir Surat Perintah Perjalanan Dinas beserta pengesahan berangkat/tiba dan catatan perjalanan.'
      else description
    end,
    body_template = replace(
      coalesce(body_template, ''),
      'yang menerbitkan Surat Perjalanan Dinas (SPD)',
      'yang menerbitkan Surat Perintah Perjalanan Dinas (SPPD)'
    ),
    updated_at = now()
where slug = 'surat-perjalanan-dinas'
  and name = 'Surat Perjalanan Dinas (SPD)';

comment on column public.tu_templates.meta_style is
  'Gaya meta surat: standar, pemberitahuan Admin TU, judul tengah, atau SPPD (nilai internal lama: spd).';

-- ------------------------------------------------------------
-- VERIFIKASI AKHIR
-- ------------------------------------------------------------
select
  (select count(distinct slug) from public.tu_templates
   where slug = 'surat-perjalanan-dinas'
     and name = 'Surat Perintah Perjalanan Dinas (SPPD)') as template_sppd,
  (select count(distinct slug) from public.tu_templates
   where slug = 'surat-perjalanan-dinas'
     and name = 'Surat Perjalanan Dinas (SPD)') as template_spd_lama;
