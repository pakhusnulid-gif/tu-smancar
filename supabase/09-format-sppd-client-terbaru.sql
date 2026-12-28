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
