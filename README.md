# TU SMANCAR — Aplikasi Surat-Menyurat SMA Negeri 1 Bancar

Aplikasi web pengajuan dan administrasi surat untuk **SMA Negeri 1 Bancar** dengan role **Guru/Panitia**, **Staff TU**, dan **Admin TU**. Guru yang menjadi panitia kegiatan membuat surat sendiri lewat template resmi, mengajukan, dan langsung memperoleh nomor surat yang terkunci sistem. Staff TU memeriksa, meminta revisi bila perlu, menyetujui, dan mengarsipkan surat final.

> Motto sekolah: *Satwika Bhakti Mayadnya*. Identitas visual aplikasi mengikuti logo resmi sekolah: biru laut/globe, krem perisai, kuning emas, merah hemat untuk status batal.

## Fitur utama

- Dashboard per role (Guru/Panitia, Staff TU, Admin TU)
- Wizard Buat Surat 4 langkah: Jenis Surat → Isi Surat → Lampiran → Pratinjau A4 berkop
- Unit penerbit Sekolah, DWP, dan OSIS dengan kop, pola nomor, dan penandatangan masing-masing
- 11 template awal: peminjaman alat/tempat, dispensasi, undangan, surat tugas, keterangan guru aktif, keterangan kelakuan baik, rekomendasi lomba, pernyataan anggota DWP, ucapan terima kasih, permohonan pemateri, dan surat umum terstruktur
- Penomoran terkunci saat pengajuan: Sekolah `kode/nomor/101.6.22.6/tahun`, DWP `nomor/DWP.SMAN1BANCAR/tahun`, OSIS `nomor/kegiatan/OSIS.SMAN1BANCAR/bulan Romawi/tahun`
- Alur status: Draft → Diajukan → Perlu Revisi (nomor tetap sama) → Disetujui TU → Menunggu Tanda Tangan → Terbit → Terkirim → Diarsipkan; Batal wajib alasan dan nomor tidak dipakai ulang
- Inbox Staff TU, Detail Surat dengan riwayat status dan catatan revisi, Buku Agenda dengan filter unit/status/pencarian dan ekspor CSV untuk Excel
- Lonceng notifikasi di header dengan badge jumlah belum dibaca: Staff TU/Admin TU menerima pemberitahuan pengajuan baru dan pengajuan ulang setelah revisi; guru menerima kabar suratnya diminta revisi, disetujui, menunggu tanda tangan, terbit, atau dibatalkan. Klik notifikasi membuka Detail Surat terkait; ada tombol Tandai semua dibaca. Notifikasi diturunkan dari riwayat status surat, tanpa tabel tambahan
- Tombol konfirmasi WhatsApp dengan teks formal terisi otomatis (prefilled): guru mengirim konfirmasi ke WA TU setelah mengajukan, Staff TU mengabari guru setelah memutuskan. Tanpa WhatsApp Business Platform dan tanpa gateway berbayar
- Cetak/PDF lewat print stylesheet A4 bersih dan unduh DOCX
- PWA yang dapat dipasang di layar utama HP (manifest, ikon logo sekolah, tombol Pasang Aplikasi, service worker app shell) dan wajib responsif di HP: bottom navigation, sidebar drawer, tabel menjadi kartu, formulir satu kolom, pratinjau A4 pas lebar layar

## Dua mode data

### 1. Mode Demo (bawaan)

Bila `assets/js/config.js` kosong, aplikasi berjalan sebagai **Mode Demo**: data contoh fiktif tersimpan di `localStorage` perangkat, ada pengalih role Guru/Staff TU/Admin TU di bagian atas, dan seluruh alur dapat dicoba penuh tanpa server. Cocok untuk presentasi ke client dan pelatihan.

Catatan: data demo hanya ada di browser masing-masing pengguna dan dapat diatur ulang dari menu **Atur Ulang Data Demo**.

### 2. Mode Supabase (produksi)

Isi `assets/js/config.js` dengan URL dan anon/publishable key project Supabase sekolah:

```js
window.TU_CONFIG = {
  SUPABASE_URL: 'https://abcdefgh.supabase.co',
  SUPABASE_ANON_KEY: 'anon-key-anda'
};
```

Jangan pernah menulis `service_role` key atau secret apa pun di file tersebut karena file itu terkirim ke browser setiap pengguna. Keamanan data dijaga Row Level Security di database.

Pada mode ini pengguna login dengan email/kata sandi Supabase Auth, role dibaca dari tabel `tu_profiles`, pengajuan memakai RPC `tu_submit_letter` (penguncian nomor atomik), perubahan status memakai RPC `tu_transition_letter`, dan scan final diunggah ke bucket privat `surat-smancar`.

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

1. Buat project Supabase khusus TU SMANCAR.
2. Buka **SQL Editor → New query**, tempel seluruh isi `supabase/01-skema-database-mvp.sql`, lalu **Run**.
3. Tanda berhasil: query verifikasi terakhir menghasilkan `units = 3`, `templates = 11`, `classification_codes = 3`, `signatories = 4`, `storage_bucket = 1`.
4. Isi `assets/js/config.js` dengan URL dan anon key project tersebut, lalu deploy ulang.
5. Daftar sebagai pengguna pertama lewat halaman login/Auth. Pengguna baru otomatis berrole Guru/Panitia.
6. Jadikan Admin TU pertama lewat SQL Editor, mengganti alamat emailnya:

```sql
update public.tu_profiles
set role = 'admin_tu'
where id = (select id from auth.users where email = 'email-admin@contoh.sch.id');
```

7. Admin TU kemudian mengatur role Staff TU, keanggotaan unit guru, nama penandatangan, label kode klasifikasi, nomor WhatsApp TU per unit, dan nomor awal migrasi dari buku agenda manual. Penjelasan lengkap ada di `supabase/SKEMA-DATABASE-MVP.md`.

## Struktur repo

```text
index.html                  Halaman utama aplikasi
offline.html                Halaman cadangan saat offline
manifest.webmanifest        Manifest PWA
sw.js                       Service worker app shell
assets/css/app.css          Seluruh gaya, termasuk responsif HP dan cetak A4
assets/js/config.js         Konfigurasi Supabase (kosong = Mode Demo)
assets/js/data.js           Unit, kode, penandatangan, template, data contoh demo
assets/js/store.js          Lapisan data Mode Demo dan Mode Supabase
assets/js/letter.js         Isi surat, pratinjau A4, pesan WA formal, DOCX
assets/js/app.js            Antarmuka: dashboard, wizard, inbox, agenda, detail, pengaturan
assets/js/pwa.js            Tombol Pasang Aplikasi dan status offline
assets/logo.svg             Logo sekolah (raster resmi disematkan)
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
