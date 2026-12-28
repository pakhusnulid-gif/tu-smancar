# TU SMANCAR — Aplikasi Surat-Menyurat SMA Negeri 1 Bancar

Aplikasi web pembuatan dan administrasi surat untuk **SMA Negeri 1 Bancar** dengan role **Staff TU**, **Admin TU**, dan **Guru/Panitia**. **TU adalah pembuat surat resmi utama**: Staff TU/Admin TU membuat surat langsung dari template resmi, mengunci nomornya, dan dapat menyetujuinya langsung tanpa mampir inbox. Guru yang menjadi panitia kegiatan juga dapat membuat dan mengajukan surat untuk diperiksa TU. TU memeriksa pengajuan, meminta revisi bila perlu, menyetujui, dan mengarsipkan surat final.

> Identitas visual aplikasi mengikuti logo resmi sekolah: biru laut/globe, krem perisai, kuning emas, merah hemat untuk status batal. Logo sekolah dipakai ikon aplikasi, sidebar, dan halaman masuk; **kop surat unit Sekolah memakai lambang Provinsi Jawa Timur** sesuai template terbaru Admin TU.

## Fitur utama

- Dashboard per role (Guru/Panitia, Staff TU, Admin TU) dengan panel **Nomor Surat Terakhir** (nomor, tanggal, unit, status, perihal surat keluar bernomor paling baru dari sumber yang sama dengan daftar Surat Keluar, termasuk hasil impor agenda; keadaan kosong dijelaskan bila belum ada nomor tercatat) dan tombol ke Surat Keluar. Di HP kartu statistik dashboard tampil grid 2 kolom hemat ruang
- **TU pembuat surat utama**: dashboard Staff TU/Admin TU menonjolkan tombol besar **Buat Surat**; di pratinjau wizard TU memilih **Simpan Draft**, **Ajukan untuk Diperiksa** (masuk Inbox untuk TU lain), atau **Kunci Nomor & Setujui Langsung** (jalur utama: nomor terkunci, status langsung Disetujui TU, tanda tangan/stempel tampil resmi, tanpa WA konfirmasi ke TU sendiri). Riwayat status mencatat surat dibuat dan disetujui oleh TU yang sama. Guru tetap hanya Simpan Draft dan Ajukan & Kunci Nomor. Surat buatan TU ditandai label **Dibuat TU** di daftar, inbox, dan detail; label formulir TU memakai Nama/Peran Pembuat dengan peran bawaan Staff TU/Admin TU yang tetap dapat diubah
- Wizard Buat Surat 4 langkah: Jenis Surat → Isi Surat → Lampiran → Pratinjau A4 berkop
- Unit penerbit Sekolah, DWP, dan OSIS dengan kop, pola nomor, dan penandatangan masing-masing
- 18 template: 12 template awal ditambah dari arsip template terbaru Admin TU 28 Desember 2026 berupa lolos butuh/kesediaan menerima PNS, lolos butuh melepas PNS, keterangan penelitian, pernyataan kesediaan menerima siswa pindah, Surat Perintah Perjalanan Dinas (SPPD), dan Laporan Perjalanan Dinas. Pemberitahuan Kegiatan Internal dan Permohonan Pemateri Sekolah mengikuti format terbaru berkode 400.3.10.8: tanggal di kanan atas, Nomor, Lampiran, Perihal, tanpa baris Sifat. Kode baru lain: 400.3.10.1, 400.3.12.1, 400.3.10, dan 000.1.2.3; kode lama 400.3.8 tetap dipertahankan untuk riwayat
- **Template Surat CRUD penuh untuk Admin TU**: tambah/ubah/duplikat/nonaktifkan/hapus template, atur unit pemakai, kode dan sifat bawaan, label Perihal/Hal, gaya meta standar/pemberitahuan Admin TU/judul tengah/SPPD, mode blok penandatangan, sapaan pembuka, paragraf isi, tabel rincian kegiatan, penutup, mode lampiran, dan field formulir khusus (teks pendek/panjang, tanggal, pilihan, daftar bernomor). Penanda isian seperti `{penerima}`, `{nama_kegiatan}`, `{keterangan}` disisipkan lewat tombol klik di editor dengan pratinjau A4 langsung memakai data contoh; penanda tidak dikenal ditolak saat simpan. Redaksi surat dibekukan sebagai snapshot saat diajukan, jadi mengubah template tidak mengubah surat lama; draft mengikuti template terbaru. Template yang sudah dipakai surat hanya dapat dinonaktifkan. Field Keterangan berbentuk daftar bernomor seperti contoh surat TU; tidak ada lagi field "Dasar undangan"
- Menu **Surat Saya** tampil untuk semua role (Guru, Staff TU, Admin TU): draft, pengajuan, revisi, dan arsip surat buatan sendiri, dengan tombol lanjutkan dan hapus draft
- Penomoran terkunci saat pengajuan: Sekolah `kode/nomor/101.6.22.6/tahun`, DWP `nomor/DWP.SMAN1BANCAR/tahun`, OSIS `nomor/kegiatan/OSIS.SMAN1BANCAR/bulan Romawi/tahun`
- Alur status: Draft → Diajukan → Perlu Revisi (nomor tetap sama) → Disetujui TU → Menunggu Tanda Tangan → Terbit → Terkirim → Diarsipkan; Batal wajib alasan dan nomor tidak dipakai ulang
- Inbox Staff TU, Detail Surat dengan riwayat status dan catatan revisi, menu **Surat Keluar** berupa tabel riwayat buku agenda untuk Guru/Staff TU/Admin TU (nomor, tanggal, unit, perihal, penerima, pembuat, status) dengan pencarian, filter tahun/unit/status, dan ekspor CSV untuk Excel. Guru melihat metadata riwayat seluruh sekolah, bukan isi surat orang lain
- Lonceng notifikasi di header dengan badge jumlah belum dibaca: Staff TU/Admin TU menerima pemberitahuan pengajuan baru dan pengajuan ulang setelah revisi; guru menerima kabar suratnya diminta revisi, disetujui, menunggu tanda tangan, terbit, atau dibatalkan. Klik notifikasi membuka Detail Surat terkait; ada tombol Tandai semua dibaca. Notifikasi diturunkan dari riwayat status surat, tanpa tabel tambahan
- Tombol konfirmasi WhatsApp dengan teks formal terisi otomatis (prefilled): guru mengirim konfirmasi ke WA TU setelah mengajukan, Staff TU mengabari guru setelah memutuskan; surat buatan TU sendiri tidak memakai tombol WA ke TU sendiri. Tanpa WhatsApp Business Platform dan tanpa gateway berbayar
- Tanda tangan penandatangan dan stempel unit dapat diunggah Admin TU di Pengaturan Admin. Paling bagus PNG transparan; foto/scan di kertas putih (JPG biasa) juga bisa karena aplikasi menghapus latar putihnya menjadi transparan secara otomatis, dengan pratinjau sebelum/sesudah dan pengatur kekuatan. Lebar gambar di surat dapat diatur, stempel menimpa sebagian tanda tangan seperti praktik surat resmi. Gambar tampil resmi sejak surat disetujui TU; sebelumnya tampil pudar berlabel pratinjau
- Kop unit Sekolah memakai lambang Provinsi Jawa Timur dari template Admin TU, teks kop resmi tiga baris alamat/kontak termasuk faksimile, dan tipografi Arial mengikuti template. Berlaku konsisten di pratinjau wizard, Detail Surat, editor template, mode Perbesar HP, cetak, PDF, JPG, dan DOCX. DWP/OSIS tidak diubah karena arsip terbaru hanya berisi template Sekolah
- Ekspor surat langsung sebagai PDF dan JPG A4 (sekitar 192 dpi) dari Detail Surat dan pratinjau wizard, selain Cetak dan unduh DOCX berkop (DOCX menyematkan lambang provinsi pada kop Sekolah)
- Menu **Surat Masuk** untuk Staff TU/Admin TU: catat surat diterima dengan nomor agenda otomatis per tahun, pengirim, nomor asal, sifat, tujuan, disposisi, status (baru/didisposisikan/selesai/diarsipkan), unggah scan PDF/JPG/PNG, lihat/unduh scan, dan cetak lembar disposisi. Dashboard TU menampilkan surat masuk baru yang belum didisposisikan
- **Pengelolaan pengguna dari HP tanpa SQL Editor**: halaman masuk punya pilihan **Daftar Akun Baru** (nama lengkap, email, kata sandi, nomor HP/WA pilihan); akun baru otomatis berrole Guru/Panitia. Admin TU membuka menu **Pengguna** untuk mencari pengguna, mengubah nama, nomor HP/WA, role (Guru/Panitia, Staff TU, Admin TU), dan aktif/nonaktif, lalu menyimpan; perubahan role berlaku saat pengguna login lagi. Jadi Staff TU baru cukup daftar sendiri di HP-nya, Admin menaikkan rolenya di menu Pengguna, Staff TU login ulang. Role/status akun Admin sendiri dan Admin aktif terakhir dilindungi agar tidak terkunci. Pengguna nonaktif ditolak masuk dashboard dengan pesan hubungi Admin TU, dan role-nya tidak diakui fungsi database. Fitur ini memakai RLS profil yang sudah ada, tanpa SQL baru
- Pengaturan Admin CRUD penuh: tambah/ubah/hapus unit penerbit (nama, kode unit, nomor WhatsApp TU, pola nomor, kop), penandatangan (unit, jabatan, nama, **pangkat/golongan**, NIP tanpa awalan NIP, urutan, aktif/nonaktif), dan kode klasifikasi (unik per unit), dan logo kop Provinsi Jawa Timur khusus unit Sekolah. Menghapus unggahan logo kop mengembalikan lambang provinsi bawaan aplikasi, bukan logo sekolah. Data yang sudah dipakai surat dilindungi: kode terpakai dan unit berisi data ditolak dihapus dengan penjelasan, penandatangan bertanda tangan dinonaktifkan. Blok tanda tangan surat menampilkan jabatan, tanda tangan/stempel, nama, pangkat/golongan, lalu NIP
- Notifikasi toast di dalam aplikasi (sukses hijau, gagal merah, info biru laut) untuk semua aksi, modal konfirmasi aplikasi untuk hapus/batal, overlay dan spinner loading pada tombol proses, serta indikator progres saat berpindah halaman. Tidak memakai dialog bawaan browser
- Isian wizard Buat Surat tersimpan otomatis di perangkat setiap perubahan (per pengguna login): pindah menu, refresh, atau tab tertutup tidak menghilangkan isian; Memilih unit/template saja tidak memicu simpanan otomatis; autosave dan tombol **Kosongkan Isian** hanya muncul sesudah isian formulir sungguhan diketik. Kembali ke Buat Surat memulihkan isian di langkah terakhir dengan indikator "Tersimpan otomatis" tanpa dialog. Simpanan otomatis dibersihkan setelah surat diajukan atau disimpan sebagai draft resmi
- **Impor agenda surat keluar lama dari Excel/CSV** khusus Admin TU di menu Surat Keluar: unduh template Excel/CSV (Nomor Surat, Tanggal Surat, Unit, Perihal, Penerima, Pengaju, Status), unggah file .xlsx/.csv, periksa pratinjau baris siap/duplikat/bermasalah, lalu impor. Nomor persis seperti di Excel termasuk sisipan desimal, duplikat dilewati, dan penghitung nomor berikutnya mengikuti nomor urut tertinggi hasil impor per unit/kode/tahun sehingga surat baru tidak bentrok dengan agenda lama
- PWA yang dapat dipasang di layar utama HP (manifest, ikon logo sekolah, tombol Pasang Aplikasi, service worker app shell) dan wajib responsif di HP: bottom navigation, sidebar drawer, kartu statistik dashboard grid 2 kolom, tabel menjadi kartu, formulir satu kolom, pratinjau A4 pas lebar layar

## Status penerapan

- Database Supabase **sudah live**: skema `supabase/01-skema-database-mvp.sql` sudah dijalankan dengan hasil verifikasi `units = 3`, `templates = 11`, `classification_codes = 3`, `signatories = 4`, `storage_bucket = 1`.
- Admin TU pertama (`admin@smancar.sch.id`, role `admin_tu`) sudah dibuat.
- `assets/js/config.js` sudah terisi URL dan publishable key project Supabase sekolah, sehingga aplikasi langsung berjalan dalam **Mode Supabase** dan menampilkan layar login email/kata sandi.
- Aplikasi sudah deploy di Cloudflare Pages dan login Admin TU sudah teruji live.
- Pembaruan contoh surat TU 2026 (`supabase/02-pembaruan-contoh-terbaru.sql`), tanda tangan/stempel (`supabase/03-tanda-tangan-stempel.sql`), pangkat/CRUD/surat masuk (`supabase/04-pangkat-crud-surat-masuk.sql`), template CRUD (`supabase/05-template-crud.sql`), dan surat keluar/impor agenda (`supabase/06-surat-keluar-impor-agenda.sql`), template terbaru/kop provinsi (`supabase/07-template-terbaru-kop-provinsi.sql`), serta koreksi istilah SPPD (`supabase/08-koreksi-istilah-sppd.sql`) dan format SPPD persis client terbaru (`supabase/09-format-sppd-client-terbaru.sql`) perlu dijalankan sekali di SQL Editor Supabase; semuanya idempoten dan berdiri sendiri. Tanda berhasil file 04: `kolom_pangkat = 1`, `kolom_surat_masuk = 8`, `policy_master_admin = 4`, `policy_surat_masuk = 1`, `policy_storage_masuk = 4`, `storage_bucket = 1`. Tanda berhasil file 05: `kolom_template_baru = 8`, `template_berredaksi >= 12`, `policy_template_admin = 1`, `policy_hapus_draft = 1`. File 05 hanya mengisi redaksi template yang masih kosong, jadi template yang sudah diubah Admin TU tidak ditimpa. Tanda berhasil file 06: `kolom_impor = 3`, `rpc_agenda = 1`, `rpc_impor = 1`. Tanda berhasil file 07: `kolom_template_07 = 2`, `kode_template_terbaru = 5`, `template_baru_07 = 6`, `template_berredaksi >= 18`, `kop_sekolah_provinsi = 1`. Tanda berhasil file 08: `template_sppd = 1`, `template_spd_lama = 0`, `meta_sppd = 1`, `meta_identitas = 5`. Tanda berhasil file 09: `sppd_format_baru = 1`, `laporan_format_baru = 1`, `field_pengesahan = 1`, `field_tanggal_spt = 1`. File gabungan terbaru `supabase/SQL-GABUNGAN-02-sampai-09-tu-smancar.sql` menjalankan pembaruan 02–09 sekali Run dan tidak menimpa redaksi yang sudah diubah Admin, kecuali dua template lama yang masih persis bawaan sebelum arsip terbaru.
- Langkah berikutnya: isi nomor WhatsApp TU per unit, nama dan pangkat/golongan penandatangan, unggah tanda tangan dan stempel, label kode klasifikasi, dan impor agenda surat keluar lama dari Excel TU lewat menu Surat Keluar (sekaligus menetapkan nomor berikutnya).

## Dua mode data

### 1. Mode Supabase (produksi, bawaan saat ini)

Aplikasi terhubung ke project Supabase sekolah melalui `assets/js/config.js`. Publishable key di file tersebut adalah kunci publik aplikasi web; jangan pernah menulis `service_role` key atau secret apa pun di file itu karena file tersebut terkirim ke browser setiap pengguna. Keamanan data dijaga Row Level Security di database.

Pada mode ini pengguna login dengan email/kata sandi Supabase Auth, role dibaca dari tabel `tu_profiles`, pengajuan memakai RPC `tu_submit_letter` (penguncian nomor atomik), perubahan status memakai RPC `tu_transition_letter`; jalur Kunci Nomor & Setujui Langsung TU memakai kedua RPC itu berurutan sehingga tidak perlu SQL tambahan, dan bila persetujuan gagal surat tetap diajukan bernomor tanpa nomor dobel, dan scan final diunggah ke bucket privat `surat-smancar`.

### 2. Mode Demo (cadangan)

Bila `assets/js/config.js` dikosongkan, aplikasi berjalan sebagai **Mode Demo**: data contoh fiktif tersimpan di `localStorage` perangkat, ada pengalih role Guru/Staff TU/Admin TU di bagian atas, dan seluruh alur dapat dicoba penuh tanpa server. Cocok untuk presentasi dan pelatihan.

Catatan: data demo hanya ada di browser masing-masing pengguna dan dapat diatur ulang dari menu **Atur Ulang Data Demo**.

## Menjalankan lokal

Tidak ada build step. Cukup sajikan folder ini dengan server statis, misalnya:

```bash
python3 -m http.server 8080
# atau
npx serve .
```

Lalu buka `http://localhost:8080`. Membuka `index.html` langsung dari file juga bisa untuk melihat tampilannya, tetapi service worker dan PWA memerlukan http/https.

## Deploy ke Cloudflare Pages

1. Hubungkan repo ini ke Cloudflare Pages (Workers & Pages → Create → Pages → Connect to Git).
2. Framework preset: **None**. Build command dikosongkan. Build output directory: `/` (root repo).
3. Deploy. Alamat `nama-proyek.pages.dev` yang dihasilkan adalah alamat aplikasi; custom domain dapat ditambahkan kemudian.
4. Setelah domain final diketahui, tautan detail surat pada pesan WhatsApp otomatis mengikuti domain tersebut.

## Menghubungkan Supabase

Langkah 1–6 di bawah **sudah selesai** untuk project TU SMANCAR saat ini; dicantumkan sebagai catatan bila suatu saat perlu memasang ulang di project baru.

1. Buat project Supabase khusus TU SMANCAR.
2. Buka **SQL Editor → New query**, tempel seluruh isi `supabase/01-skema-database-mvp.sql`, lalu **Run**.
3. Tanda berhasil: query verifikasi terakhir menghasilkan `units = 3`, `templates = 18`, `classification_codes = 9`, `signatories = 4`, `storage_bucket = 1`.
4. Database yang sudah terlanjur jalan dengan skema versi sebelumnya cukup menjalankan `supabase/02-pembaruan-contoh-terbaru.sql` (idempoten) untuk menambah kode 400.3.8 dan template Pemberitahuan Kegiatan Internal; tanda berhasilnya `templates = 18`, `classification_codes = 9`.
4. Isi `assets/js/config.js` dengan URL dan anon key project tersebut, lalu deploy ulang.
5. Daftar sebagai pengguna pertama lewat halaman login/Auth. Pengguna baru otomatis berrole Guru/Panitia.
6. Jadikan Admin TU pertama lewat SQL Editor, mengganti alamat emailnya:

```sql
update public.tu_profiles
set role = 'admin_tu'
where id = (select id from auth.users where email = 'email-admin@contoh.sch.id');
```

7. Admin TU kemudian mengatur pengguna lain dari menu **Pengguna** di aplikasi (pengguna baru daftar sendiri lewat **Daftar Akun Baru** di halaman masuk berrole Guru/Panitia, Admin menaikkan role Staff TU dari HP tanpa SQL Editor), nama penandatangan, label kode klasifikasi, nomor WhatsApp TU per unit, dan nomor awal migrasi dari buku agenda manual. Penjelasan lengkap ada di `supabase/SKEMA-DATABASE-MVP.md`.

## Struktur repo

```text
index.html                  Halaman utama aplikasi
offline.html                Halaman cadangan saat offline
manifest.webmanifest        Manifest PWA
sw.js                       Service worker app shell
assets/css/app.css          Seluruh gaya, termasuk responsif HP dan cetak A4
assets/js/config.js         Konfigurasi Supabase sekolah (terisi = Mode Supabase)
assets/js/data.js           Unit, kode, penandatangan, template, data contoh demo
assets/js/store.js          Lapisan data Mode Demo dan Mode Supabase
assets/js/letter.js         Isi surat, pratinjau A4, pesan WA formal, DOCX
assets/js/app.js            Antarmuka: dashboard, wizard, inbox, surat keluar, detail, pengaturan
assets/js/import-agenda.js  Parser CSV/XLSX mandiri dan template impor agenda lama
assets/js/pwa.js            Tombol Pasang Aplikasi dan status offline
assets/logo.svg             Logo sekolah untuk ikon/sidebar/login (raster resmi disematkan)
assets/logo-provinsi-jatim.svg Lambang Provinsi Jawa Timur untuk kop surat Sekolah
assets/logo.png             Logo asli SMA Negeri 1 Bancar
assets/icons/               Ikon PWA 192/512/maskable/apple-touch dari logo
docs/PRD-TU-SMANCAR.md      PRD ringkas dan peta menu
supabase/                   Skema database MVP dan penjelasannya
```

## Catatan

- Nama orang dan nomor telepon pada Mode Demo adalah contoh fiktif.
- Nomor WhatsApp TU per unit diatur Admin TU di menu **Pengaturan Admin**; selama belum diisi, tombol konfirmasi WA menampilkan petunjuk untuk mengaturnya, bukan tautan rusak.
- Isi pesan WhatsApp memakai bahasa formal; sebutan untuk panitia adalah **Peran**, bukan Jabatan.
- Konfirmasi resmi tetap dilakukan di aplikasi agar tercatat; WhatsApp hanya sarana pemberitahuan.
- Surat lama yang sudah diajukan snapshot redaksinya tidak berubah. Kop adalah identitas unit saat surat dirender, jadi surat lama yang dibuka atau diekspor ulang memakai kop provinsi terbaru; scan final lama tidak berubah
- Pratinjau surat A4 di HP tampil full selebar layar (diskalakan proporsional, tanpa terpotong kanan) dengan tombol Perbesar layar penuh berzoom Pas Layar/−/＋ dan Tutup; ekspor PDF/JPG/cetak tetap A4 penuh.


Istilah resmi template perjalanan adalah **SPPD (Surat Perintah Perjalanan Dinas)**. Nama file sumber Admin TU memakai SPPD, walaupun judul internal DOCX sumber masih tertulis Surat Perjalanan Dinas (SPD); aplikasi mengikuti istilah resmi SPPD. Slug lama `surat-perjalanan-dinas` dan nilai internal `meta_style=spd` dipertahankan agar data lama tidak putus. Snapshot surat yang sudah diajukan tidak diubah; draft dan surat baru memakai SPPD.

WYSIWYG SPPD format client terbaru: halaman 1 kop provinsi, meta Lembar ke/Kode Nomor/Nomor, judul SPPD, tabel 1–10 dengan subbaris a/b/c, pengikut Nama/Tanggal Lahir/Keterangan, dan blok Dikeluarkan di/Tanggal/Kuasa Pengguna Anggaran; halaman 2 tabel pengesahan I–VIII dan blok Kuasa Pengguna Anggaran. Laporan Perjalanan Dinas mengikuti format I–IX bergaris titik tanpa kop. Pratinjau editor/wizard/detail, cetak browser, PDF, dan JPG memakai render A4 yang sama; DOCX memakai struktur tabel yang sama. Dokumen client berukuran Letter, aplikasi menormalkannya ke A4 agar konsisten dengan surat lain.
- Normalisasi SPPD/identitas: baris database lama yang meta_style-nya tertinggal di judul/standar atau redaksinya tersimpan rapat satu paragraf tetap dirender sebagai meta SPPD dan tabel formulir/identitas, tanpa menunggu SQL 08/09. Field pengesahan I–VIII dan tanggal SPT disuntikkan ke template lama saat dimuat. SQL 08/09 juga membersihkan meta_style dan redaksi bawaan rapat di database tanpa menimpa edit Admin yang berbeda; tanda berhasil `template_sppd = 1`, `template_spd_lama = 0`, `meta_sppd = 1`, `meta_identitas = 5`.
