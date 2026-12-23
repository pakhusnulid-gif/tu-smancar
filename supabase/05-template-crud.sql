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

-- ------------------------------------------------------------
-- VERIFIKASI AKHIR
-- Tanda berhasil: kolom_template_baru = 8,
-- template_berredaksi >= 12, policy_template_admin = 1,
-- policy_hapus_draft = 1.
-- ------------------------------------------------------------
select
  (select count(*) from information_schema.columns
   where table_schema = 'public' and table_name = 'tu_templates'
     and column_name in ('opening', 'closing', 'default_code',
       'default_sifat', 'meta_label', 'show_detail_table',
       'participants_mode', 'titled')) as kolom_template_baru,
  (select count(distinct slug) from public.tu_templates
   where coalesce(body_template, '') <> '') as template_berredaksi,
  (select count(*) from pg_policies
   where schemaname = 'public' and tablename = 'tu_templates'
     and policyname = 'tu_templates_admin_write') as policy_template_admin,
  (select count(*) from pg_policies
   where schemaname = 'public' and tablename = 'tu_letters'
     and policyname = 'tu_letters_delete_draft') as policy_hapus_draft;
