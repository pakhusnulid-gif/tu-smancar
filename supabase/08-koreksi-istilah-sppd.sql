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

-- ------------------------------------------------------------
-- VERIFIKASI AKHIR
-- ------------------------------------------------------------
select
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
