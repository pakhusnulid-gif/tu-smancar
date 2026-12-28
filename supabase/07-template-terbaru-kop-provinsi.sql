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
-- kop_sekolah_provinsi = 1.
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

-- ------------------------------------------------------------
-- VERIFIKASI AKHIR
-- Tanda berhasil: kolom_template_07 = 2,
-- kode_template_terbaru = 5, template_baru_07 = 6,
-- template_berredaksi >= 18, kop_sekolah_provinsi = 1.
-- ------------------------------------------------------------
select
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
  (select count(distinct slug) from public.tu_templates
   where coalesce(body_template, '') <> '') as template_berredaksi,
  (select count(*) from public.tu_units
   where slug = 'sekolah'
     and letterhead ->> 'logo' = 'provinsi-jawa-timur'
     and letterhead ->> 'contact' like '%Faksimile: -%') as kop_sekolah_provinsi;
