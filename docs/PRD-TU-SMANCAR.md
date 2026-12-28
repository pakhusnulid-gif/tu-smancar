# PRD Ringkas TU SMANCAR

**Aplikasi Surat-Menyurat SMA Negeri 1 Bancar**
Versi: 0.1 — 23 Desember 2026
Status: Draf keputusan untuk dibahas bersama client
Repo: `pakhusnulid-gif/tu-smancar`

---

## 1. Ringkasan Produk

TU SMANCAR adalah aplikasi pengajuan dan administrasi surat sekolah dengan dua role utama: **Guru/Panitia** dan **Staff TU**.

Guru yang menjadi panitia kegiatan dapat membuat surat sendiri melalui template resmi, mengajukan surat, dan langsung memperoleh nomor surat yang terkunci oleh sistem. Staff TU memeriksa pengajuan, meminta revisi bila perlu, menyetujui, mencetak, mencatat pengiriman, dan mengarsipkan surat final.

Produk ini bukan sekadar buku agenda digital. Nilai utamanya adalah:

1. Guru tidak perlu bertanya nomor surat berikutnya.
2. Nomor tidak dobel, tidak direbut pengguna lain, dan tidak hilang tanpa jejak.
3. Kop, pola nomor, template, dan penandatangan mengikuti unit penerbit.
4. Staff TU tetap menjadi pengendali mutu sebelum surat diterbitkan.
5. Setiap surat mempunyai status, riwayat revisi, dan arsip final yang mudah dicari.

## 2. Masalah yang Diselesaikan

Kondisi saat ini berdasarkan contoh surat client:

- Guru/panitia membuat surat sendiri di luar sistem TU.
- Guru bingung menentukan nomor surat berikutnya.
- Format kop tidak selalu seragam; ada kop lama dan kop baru.
- Pola nomor berbeda antara surat Sekolah, DWP, dan OSIS.
- Penandatangan berbeda menurut unit: Kepala Sekolah, Ketua DWP, atau Pembina dan Ketua OSIS.
- Beberapa surat membutuhkan lampiran daftar nama peserta.
- Arsip tersebar sebagai file DOCX/PDF terpisah sehingga sulit dilacak status dan versi finalnya.

## 3. Keputusan Produk Awal

Keputusan berikut dipakai sebagai bawaan MVP dan masih dapat diubah setelah dibahas dengan client.

| Hal | Keputusan bawaan |
|---|---|
| Role utama | Staff TU/Admin TU sebagai **pembuat surat utama**; Guru/Panitia juga dapat mengajukan surat |
| Role pengelola | Admin TU sebagai tingkat akses tertinggi dari Staff TU |
| Unit penerbit MVP | Sekolah, DWP, dan OSIS |
| Pemberian nomor | Nomor dikunci saat pembuat mengajukan/menyetujui langsung, bukan saat draft dibuat |
| Jalur TU | TU memilih **Ajukan untuk Diperiksa** (masuk Inbox) atau **Kunci Nomor & Setujui Langsung** (status langsung Disetujui TU, tanpa Inbox dan tanpa WA ke TU sendiri); guru tidak dapat menyetujui suratnya sendiri |
| Revisi | Nomor tetap sama selama surat direvisi |
| Pembatalan | Nomor ditandai **Batal**, tidak dipakai ulang, wajib ada alasan |
| Penandatangan MVP | Kepala Sekolah, Ketua DWP, Pembina OSIS, dan Ketua OSIS dicatat sebagai data penandatangan; belum wajib login |
| Tanda tangan MVP | Tanda tangan basah, kemudian scan surat final diunggah sebagai arsip resmi |
| Hasil surat | Pratinjau A4, unduh PDF, dan unduh DOCX untuk kebutuhan sunting terbatas |
| Teknologi yang direkomendasikan | Supabase untuk database, login, dan penyimpanan file; Cloudflare Pages untuk frontend |
| Bentuk aplikasi | PWA yang dapat dipasang di layar utama HP, memakai logo resmi SMA Negeri 1 Bancar sebagai ikon |
| Responsif | Wajib responsif dan nyaman dipakai di HP; tabel berubah menjadi kartu, navigasi mudah dijangkau jempol, dan pratinjau A4 menyesuaikan lebar layar |

Alasan teknologi: banyak guru dapat mengajukan surat pada waktu yang sama. Penguncian nomor harus aman di tingkat database agar dua pengajuan tidak menerima nomor yang sama.

## 4. Pengguna dan Hak Akses

### 4.1 Guru/Panitia

Guru adalah pembuat dan pengaju surat untuk kegiatan yang menjadi tanggung jawabnya. Guru bukan satu-satunya pembuat surat: TU adalah pembuat utama (lihat 4.2).

Hak akses:

- Membuat draft dari template yang diizinkan untuk unitnya.
- Menyimpan draft dan melanjutkannya nanti.
- Mengajukan surat dan menerima nomor terkunci.
- Melihat status surat miliknya.
- Merevisi surat yang dikembalikan Staff TU.
- Menduplikat surat lama menjadi draft baru.
- Mengunduh PDF/DOCX surat miliknya setelah disetujui.
- Melihat arsip surat yang pernah ia ajukan.

Batasan:

- Tidak dapat mengubah nomor surat.
- Tidak dapat menyetujui suratnya sendiri.
- Tidak dapat melihat draft guru lain.
- Tidak dapat mengubah kop, pola nomor, dan template resmi.

### 4.2 Staff TU

Staff TU adalah **pembuat surat resmi utama** sekaligus pemeriksa dan pengelola administrasi surat. TU tidak harus menunggu pengajuan guru untuk membuat surat.

Hak akses:

- Membuat surat resmi langsung dari template, dengan Nama Pembuat terisi profil TU dan Peran bawaan Staff TU yang dapat diubah (misalnya atas nama panitia).
- Di pratinjau memilih Simpan Draft, Ajukan untuk Diperiksa (masuk Inbox untuk TU lain), atau Kunci Nomor & Setujui Langsung (nomor terkunci, status langsung Disetujui TU, siap ditandatangani/distempel, tanpa WA konfirmasi ke TU sendiri). Riwayat status mencatat pembuatan dan persetujuan oleh TU yang sama secara jujur.
- Surat buatan TU ditandai label Dibuat TU; statistik menunggu pemeriksaan tidak menghitung surat yang disetujui langsung.
- Melihat inbox seluruh pengajuan.
- Memeriksa isi, penerima, tanggal kegiatan, lampiran, dan penandatangan.
- Mengembalikan surat untuk revisi dengan catatan.
- Menyetujui surat untuk dicetak dan ditandatangani.
- Mencatat surat sudah ditandatangani, terkirim, dan diarsipkan.
- Mengunggah scan surat final bertanda tangan dan berstempel.
- Mengelola buku agenda surat keluar dan surat masuk.
- Mencari arsip berdasarkan nomor, perihal, penerima, pembuat, unit, dan tanggal.
- Membatalkan nomor dengan alasan yang tercatat.

### 4.3 Admin TU

Admin TU adalah Staff TU dengan hak pengaturan, termasuk jalur membuat dan menyetujui langsung yang sama dengan Peran bawaan Admin TU.

Hak akses tambahan:

- Mengelola akun Guru dan Staff TU dari menu **Pengguna** di aplikasi, cukup dari HP tanpa SQL Editor: pengguna baru mendaftar sendiri lewat **Daftar Akun Baru** di halaman masuk (nama, email, kata sandi, nomor HP/WA pilihan) dan otomatis berrole Guru/Panitia; Admin mengubah nama, nomor HP/WA, role (Guru/Panitia, Staff TU, Admin TU), dan aktif/nonaktif, dengan pencarian nama/nomor dan filter role. Perubahan role berlaku saat pengguna memuat ulang/login lagi. Role/status akun Admin sendiri dan Admin aktif terakhir tidak dapat diturunkan/dinonaktifkan dari menu ini. Pengguna nonaktif ditolak masuk dashboard dengan pesan hubungi Admin TU dan tombol keluar; fungsi database juga tidak mengakui role akun nonaktif.
- Mengelola unit penerbit, teks kop, logo kop Provinsi Jawa Timur khusus unit Sekolah, dan penandatangan. Menghapus unggahan logo kop mengembalikan lambang provinsi bawaan, bukan logo sekolah.
- Mengelola kode klasifikasi dan pola penomoran.
- Mengelola template surat dan field formulirnya.
- Mengelola data penerima, guru, dan siswa.
- Melihat audit log perubahan penting.
- Mengatur nomor awal tahun berjalan saat pertama kali aplikasi dipakai.

## 5. Unit Penerbit

Setiap unit penerbit mempunyai identitas administrasi sendiri.

| Unit | Kop | Pola nomor contoh | Penandatangan |
|---|---|---|---|
| Sekolah | Lambang Provinsi Jawa Timur di kiri kop; Pemerintah Provinsi Jawa Timur, Dinas Pendidikan, Sekolah Menengah Atas Negeri 1 Bancar, alamat, telepon/faksimile, pos-el/laman sesuai template terbaru Admin TU | Kode klasifikasi / nomor urut / kode sekolah / tahun | Kepala Sekolah |
| DWP | Dharma Wanita Persatuan Dinas Pendidikan Provinsi Jawa Timur, Cabang Dinas Pendidikan Wilayah Bojonegoro–Tuban, SMA Negeri 1 Bancar | Nomor urut / DWP SMA Negeri 1 Bancar / tahun | Ketua DWP |
| OSIS | Organisasi Siswa Intra Sekolah SMA Negeri 1 Bancar | Nomor urut / kode kegiatan / OSIS SMA Negeri 1 Bancar / bulan Romawi / tahun | Pembina OSIS dan Ketua OSIS |

Logo SMA Negeri 1 Bancar tetap dipakai ikon aplikasi, sidebar, dan halaman masuk, tetapi tidak dipakai pada kop surat unit Sekolah. Arsip template terbaru 28 Desember 2026 hanya berisi unit Sekolah, jadi kop DWP/OSIS tidak diubah berdasarkan arsip tersebut.

Catatan penting: pola di atas adalah pola yang terlihat dari contoh surat. Admin TU harus dapat menyesuaikan pola tanpa mengubah kode aplikasi, misalnya mengganti kode sekolah, menambah bulan Romawi, atau mengubah urutan segmen nomor.

## 6. Alur Utama Surat Keluar

```text
Guru memilih template
        ↓
Mengisi formulir terstruktur
        ↓
Pratinjau A4
        ↓
Simpan Draft ───────────────→ lanjutkan nanti
        ↓
Ajukan
        ↓
Sistem mengunci nomor surat
        ↓
Inbox Staff TU
        ↓
Perlu Revisi ───────────────→ Guru merevisi, nomor tetap sama
        ↓
Disetujui TU
        ↓
Cetak dan tanda tangan
        ↓
Scan final diunggah
        ↓
Terbit / Terkirim / Diarsipkan
```

### Status surat

| Status | Arti | Pemilik tindakan berikutnya |
|---|---|---|
| Draft | Belum diajukan, belum mempunyai nomor resmi | Guru |
| Diajukan | Nomor sudah terkunci, menunggu pemeriksaan TU | Staff TU |
| Perlu Revisi | TU mengembalikan surat dengan catatan | Guru |
| Disetujui TU | Isi dianggap benar dan siap dicetak | Staff TU/Guru |
| Menunggu Tanda Tangan | Surat sudah dicetak dan menunggu penandatangan | Staff TU |
| Terbit | Surat final sudah ditandatangani | Staff TU |
| Terkirim | Surat sudah disampaikan kepada penerima | Staff TU |
| Diarsipkan | Scan final dan data surat sudah lengkap | Selesai |
| Batal | Pengajuan dibatalkan, nomor tidak dipakai ulang | Selesai |

## 7. Aturan Penomoran

1. Draft tidak mengambil nomor.
2. Saat pembuat menekan **Ajukan** (guru) atau **Kunci Nomor & Setujui Langsung** (TU), sistem mengambil nomor berikutnya dan menguncinya untuk surat tersebut.
3. Nomor dihitung berdasarkan unit penerbit, kode klasifikasi/kegiatan, dan tahun sesuai pola unit.
4. Dua pembuat yang mengajukan pada saat bersamaan harus menerima nomor berbeda.
5. Revisi tidak mengganti nomor.
6. Surat batal tetap tampil di buku agenda dengan status Batal dan alasan pembatalan.
7. Nomor batal tidak boleh diberikan kepada surat lain.
8. Staff TU tidak dapat mengetik nomor resmi secara bebas. Pengecualian hanya untuk migrasi surat lama dan harus tercatat di audit log.
9. Saat pergantian tahun, urutan nomor mengikuti aturan pola unit, umumnya mulai kembali dari awal.
10. Admin TU menetapkan nomor terakhir yang sudah terpakai sebelum aplikasi mulai digunakan agar tidak bentrok dengan buku agenda manual.

## 8. Template MVP

Template awal diambil dari contoh surat yang benar-benar dipakai client.

| No | Template | Unit | Kebutuhan khusus |
|---:|---|---|---|
| 1 | Permohonan Peminjaman Alat/Tempat | Sekolah | Penerima, kegiatan, hari, tanggal, waktu, tempat, daftar alat/keperluan |
| 2 | Permohonan Dispensasi | Sekolah | Nama yang dimohonkan izin, jabatan, kegiatan, waktu |
| 3 | Undangan Kegiatan | Sekolah/DWP | Penerima, kegiatan, waktu, tempat, keterangan ketentuan kehadiran/pakaian (tanpa field dasar undangan) |
| 4 | Surat Tugas | Sekolah/DWP | Daftar petugas, kegiatan, waktu, tempat |
| 5 | Surat Keterangan Guru Aktif | Sekolah | Data guru, mata pelajaran, tanggal mulai aktif |
| 6 | Surat Keterangan Kelakuan Baik | Sekolah | Data siswa, keperluan surat |
| 7 | Surat Rekomendasi Lomba/Kegiatan | Sekolah | Daftar siswa, kelas, kegiatan/lomba |
| 8 | Surat Pernyataan Anggota DWP | DWP | Lampiran daftar anggota/peserta dan jabatan organisasi |
| 9 | Ucapan Terima Kasih | Sekolah | Penerima, kegiatan yang telah berlangsung |
| 10 | Permohonan Pemateri/Narasumber | OSIS/Sekolah | Kode Sekolah 400.3.10.8; meta pemberitahuan Admin TU, tujuan kegiatan, materi, waktu, tempat, lampiran teks bebas, tempat penerima bebas |
| 11 | Surat Umum Terstruktur | Semua unit | Perihal, penerima, isi pembuka, isi utama, penutup |
| 12 | Pemberitahuan Kegiatan Internal | Sekolah | Kode terbaru 400.3.10.8; tanggal kanan atas, Nomor/Lampiran/Perihal tanpa Sifat, penerima Bapak/Ibu Guru dan Staf TAS, dasar pemberitahuan pilihan, hari/tanggal, waktu, tempat, acara, keterangan. Kode lama 400.3.8 dipertahankan untuk riwayat |
| 13 | Surat Pernyataan Lolos Butuh/Kesediaan Menerima PNS | Sekolah | Kode 400.3.10.1; identitas penandatangan dan pegawai, alasan menerima mutasi |
| 14 | Surat Pernyataan Lolos Butuh Melepas PNS | Sekolah | Kode 400.3.10.1; dasar kesediaan menerima, identitas pegawai, sekolah tujuan, alasan |
| 15 | Surat Keterangan Penelitian | Sekolah | Identitas penandatangan dan peneliti, universitas/prodi/NIM, waktu dan judul penelitian |
| 16 | Surat Pernyataan Kesediaan Menerima Siswa Pindah | Sekolah | Kode 400.3.12.1; identitas siswa, asal sekolah, alamat, alasan pindah |
| 17 | Surat Perintah Perjalanan Dinas (SPPD) | Sekolah | Kode 400.3.10; format persis client terbaru dua halaman A4: meta Lembar ke/Kode Nomor/Nomor, tabel 1–10 subbaris a/b/c, pengikut tiga kolom, blok Kuasa Pengguna Anggaran, pengesahan I–VIII, catatan dan perhatian |
| 18 | Laporan Perjalanan Dinas | Sekolah | Kode rujukan SPT 000.1.2.3; dasar SPT, maksud, waktu, petugas, tujuan, arahan, saran, lain-lain, penanggung jawab petugas |

### Prinsip formulir template

- Guru mengisi field terstruktur, bukan mengetik seluruh surat dari halaman kosong.
- Nama hari dihitung otomatis dari tanggal.
- Penerima dipilih dari master penerima atau ditambah sebagai penerima baru.
- Daftar peserta dapat ditambah per baris dan diimpor dari Excel pada fase berikutnya.
- Lampiran yang disebut dalam isi surat wajib mempunyai isi.
- Pratinjau A4 berubah langsung mengikuti isian.
- Teks baku template hanya dapat diubah Admin TU.
- Template adalah dokumen redaksi yang dapat di-CRUD Admin TU secara mandiri: nama, unit pemakai, kode dan sifat bawaan, label Perihal/Hal, gaya meta standar/pemberitahuan Admin TU/judul tengah/SPPD, mode blok penandatangan, sapaan pembuka, paragraf isi, tabel rincian kegiatan (hari/tanggal, waktu, tempat, acara, keterangan), penutup, mode lampiran (wajib/pilihan/tidak ada), aktif/nonaktif, dan duplikat.
- Penanda isian (`{penerima}`, `{perihal}`, `{nama_kegiatan}`, `{hari_tanggal}`, `{waktu}`, `{tempat}`, `{keterangan}`, `{nama_pengaju}`, `{peran_pengaju}`, dan penanda field khusus) disisipkan lewat tombol klik di editor; pratinjau A4 editor berubah langsung memakai data contoh; penanda tidak dikenal menghalangi simpan.
- Field formulir khusus per template diatur Admin TU: label, nama penanda, jenis teks pendek/teks panjang/tanggal/pilihan/daftar bernomor, wajib/pilihan, contoh isian. Field Keterangan berjenis daftar bernomor, guru menambah baris satu-satu dan tampil bernomor di surat.
- Saat surat diajukan, redaksi hasil jadi dibekukan sebagai snapshot di surat; mengubah template sesudahnya tidak mengubah surat lama. Draft mengikuti template terbaru; pengajuan ulang sesudah revisi memperbarui snapshot.
- Template yang sudah dipakai surat tidak dapat dihapus, hanya dinonaktifkan. Staff TU dan Guru hanya memakai template aktif.
- Menu Surat Saya tampil untuk semua role termasuk Staff TU dan Admin TU, berisi draft/pengajuan/revisi/arsip buatan sendiri dengan tombol lanjutkan dan hapus draft.

## 9. Peta Menu

Navigasi utama memakai sidebar. Menu yang tampil menyesuaikan role pengguna.

### 9.1 Menu Guru/Panitia

```text
TU SMANCAR
├── Dashboard Saya
│   ├── Draft belum diajukan
│   ├── Menunggu pemeriksaan TU
│   ├── Perlu revisi
│   └── Surat terbit bulan ini
├── Buat Surat
│   ├── Pilih Unit Penerbit
│   ├── Pilih Template
│   ├── Isi Formulir
│   ├── Lampiran
│   └── Pratinjau dan Ajukan
├── Surat Saya
│   ├── Semua
│   ├── Draft
│   ├── Diajukan
│   ├── Perlu Revisi
│   ├── Disetujui
│   └── Terbit/Diarsipkan
├── Template
│   ├── Template Favorit
│   ├── Template Sekolah
│   ├── Template DWP
│   └── Template OSIS
├── Arsip Saya
└── Profil Saya
```

### 9.2 Menu Staff TU

```text
TU SMANCAR
├── Dashboard TU
│   ├── Pengajuan masuk hari ini
│   ├── Menunggu pemeriksaan
│   ├── Perlu revisi
│   ├── Menunggu tanda tangan
│   └── Surat terbit bulan ini
├── Inbox Pengajuan
│   ├── Baru Diajukan
│   ├── Perlu Revisi
│   ├── Disetujui
│   └── Menunggu Tanda Tangan
├── Surat Keluar
│   ├── Daftar Surat Keluar (buku agenda)
│   ├── Nomor Batal
│   └── Ekspor Agenda
├── Surat Masuk
│   ├── Catat Surat Masuk
│   ├── Disposisi
│   └── Tindak Lanjut
├── Arsip Surat
│   ├── Cari Arsip
│   ├── Arsip per Unit
│   └── Arsip per Tahun
├── Laporan
│   ├── Rekap per Bulan
│   ├── Rekap per Unit
│   └── Rekap per Jenis Surat
└── Profil Saya
```

### 9.3 Menu Admin TU

```text
Pengaturan Admin
├── Pengguna dan Role
├── Unit Penerbit dan Kop
├── Penomoran
│   ├── Pola Nomor
│   ├── Kode Klasifikasi
│   ├── Kode Kegiatan
│   └── Nomor Awal Migrasi
├── Template Surat
├── Penandatangan
├── Data Penerima
├── Data Guru
├── Data Siswa
└── Audit Log
```

## 10. Halaman Kunci

### 10.1 Dashboard Guru

Menampilkan tindakan yang harus dilakukan guru, bukan sekadar statistik. Kartu terpenting adalah surat **Perlu Revisi**, draft yang belum diajukan, dan pengajuan yang sedang menunggu TU.

Dashboard semua role (Guru/Panitia, Staff TU, Admin TU) menampilkan panel ringkas **Nomor Surat Terakhir** di bawah sambutan: nomor surat keluar bernomor paling baru beserta tanggal, unit, status, dan perihal, diambil dari sumber yang sama dengan daftar Surat Keluar (termasuk hasil impor agenda lama; draft tidak dihitung), dengan tombol ke Surat Keluar. Bila belum ada nomor tercatat, panel menjelaskan nomor akan tampil setelah surat diajukan atau agenda lama diimpor. Panel ini info nomor terakhir saja, bukan janji nomor berikutnya karena urutan berjalan per kode/unit. Di HP kartu statistik dashboard tampil sebagai grid 2 kolom hemat ruang dengan label utuh; jumlah kartu ganjil membuat kartu terakhir melebar dua kolom.

### 10.2 Wizard Buat Surat

Empat langkah:

1. **Jenis Surat** — pilih unit, template, dan kode klasifikasi/kegiatan.
2. **Isi Surat** — formulir sesuai template.
3. **Lampiran** — daftar peserta, jadwal, atau berkas pendukung.
4. **Pratinjau** — tampilan A4 persis hasil cetak, lalu Simpan Draft atau Ajukan.

### 10.3 Pengguna (Admin TU)

Menu khusus Admin TU di sidebar/drawer HP berisi petunjuk menambah Staff TU dari HP (Staff TU baru membuka aplikasi, Daftar Akun Baru, Admin membuka Pengguna, ubah role menjadi Staff TU, simpan, Staff TU login lagi), pencarian nama/nomor HP, filter role, dan kartu pengguna (nama, role, nomor HP/WA, status aktif, tanggal bergabung) yang dapat diubah dan disimpan dengan toast/loading dalam aplikasi. Di HP kartu bertumpuk satu kolom; di desktop grid multi-kolom. Mode Demo menampilkan pengguna contoh dan perubahan tersimpan lokal. Staff TU dan Guru tidak melihat menu ini.

### 10.4 Detail Surat

Satu halaman untuk melihat seluruh riwayat surat:

- Nomor dan status
- Pengaju dan unit penerbit
- Penerima dan perihal
- Tanggal surat dan tanggal kegiatan
- Pratinjau surat
- Catatan revisi TU
- Riwayat perubahan status
- PDF, JPG, DOCX, dan scan final
- Tanda tangan penandatangan dan stempel unit pada blok tanda tangan
- Tombol tindakan sesuai role dan status

### 10.4 Inbox Staff TU

Daftar pengajuan diurutkan berdasarkan kedekatan tanggal kegiatan dan waktu pengajuan. Staff TU dapat membuka pratinjau, memberi catatan revisi, menyetujui, atau membatalkan dengan alasan.

### 10.5 Daftar Surat Keluar (Buku Agenda)

Menu **Surat Keluar** menampilkan tabel riwayat seluruh nomor yang pernah dikunci, termasuk nomor batal: nomor surat, tanggal, unit, perihal, penerima, pengaju, dan status. Menu ini tampil untuk Guru, Staff TU, dan Admin TU dengan pencarian serta filter tahun/unit/status, lalu dapat diekspor ke CSV/Excel. Guru melihat metadata riwayat seluruh sekolah, bukan isi surat orang lain. Daftar terisi otomatis setiap surat diajukan dan mendapat nomor; draft belum masuk daftar ini, dan keadaan kosong menjelaskannya dengan bahasa sederhana.

Admin TU dapat mengimpor agenda surat keluar lama dari file Excel (.xlsx) atau CSV TU: tersedia template unduhan berkolom Nomor Surat, Tanggal Surat, Unit, Perihal, Penerima, Pengaju, Status; unggahan menampilkan pratinjau baris siap/duplikat/bermasalah dengan pemetaan kolom otomatis; nomor persis seperti di Excel termasuk sisipan desimal; duplikat dilewati dan dilaporkan; penghitung nomor berikutnya diperbarui mengikuti nomor urut tertinggi hasil impor per unit/kode/tahun.

### 10.6 Arsip

Pencarian berdasarkan nomor, perihal, penerima, nama pengaju, unit, jenis surat, dan rentang tanggal. Arsip final mengutamakan scan bertanda tangan; PDF hasil sistem tetap disimpan sebagai versi digitalnya.

## 11. Pemeriksaan Otomatis Sebelum Pengajuan

Sistem memberi peringatan atau menolak pengajuan bila:

- Field wajib belum diisi.
- Tanggal kegiatan lebih awal dari tanggal surat tanpa alasan yang jelas.
- Hari tidak sesuai tanggal; karena hari dihitung otomatis, kesalahan ini seharusnya tidak terjadi.
- Lampiran disebut tetapi daftar lampirannya kosong.
- Penerima belum dipilih.
- Penandatangan unit belum ditentukan.
- Ada surat sangat mirip dengan penerima, perihal, dan tanggal kegiatan yang sama.
- Format NIP/NISN tidak sesuai pola yang ditetapkan Admin TU.
- Guru memilih template dari unit yang tidak menjadi hak aksesnya.

Peringatan kemiripan tidak langsung memblokir, tetapi guru harus mengonfirmasi bahwa surat tersebut memang pengajuan baru.

## 12. Surat Masuk dan Disposisi

Fitur ini disiapkan sebagai bagian produk, tetapi dapat dikerjakan setelah alur surat keluar stabil.

Staff TU mencatat:

- Tanggal diterima
- Nomor dan tanggal surat masuk
- Pengirim
- Perihal
- Sifat surat
- Berkas scan
- Tujuan disposisi
- Batas tindak lanjut
- Status tindak lanjut

Guru yang menerima disposisi melihat surat tersebut di dashboardnya dan dapat menandai tindak lanjut selesai dengan catatan.

## 13. Data Inti

Entitas utama aplikasi:

- Pengguna dan role
- Unit penerbit
- Kop dan penandatangan
- Kode klasifikasi/kegiatan
- Pola penomoran
- Template dan field template
- Surat keluar
- Lampiran daftar nama
- Penerima
- Data guru
- Data siswa
- Catatan revisi
- Riwayat status
- Berkas PDF, DOCX, dan scan final
- Surat masuk dan disposisi
- Audit log

## 14. Ruang Lingkup MVP

### Masuk MVP

- Login Guru, Staff TU, dan Admin TU
- Unit Sekolah, DWP, dan OSIS
- Kop dan pola nomor per unit
- Penguncian nomor saat pengajuan
- Wizard buat surat dengan pratinjau A4
- 18 template termasuk enam template terbaru Admin TU
- Workflow Draft → Diajukan → Perlu Revisi → Disetujui → Terbit → Diarsipkan
- Inbox pemeriksaan Staff TU
- Lonceng notifikasi di header dengan badge jumlah belum dibaca: Staff TU dan Admin TU menerima pemberitahuan pengajuan surat baru serta pengajuan ulang setelah revisi; guru menerima kabar suratnya diminta revisi, disetujui TU, menunggu tanda tangan, terbit, atau dibatalkan, lengkap dengan catatan TU bila ada. Klik notifikasi membuka Detail Surat terkait sekaligus menandainya terbaca, dan tersedia tombol Tandai semua dibaca. Notifikasi diturunkan dari riwayat status surat, tanpa tabel tambahan; status terbaca disimpan lokal per pengguna
- Buku agenda dan nomor batal
- Unduh PDF dan JPG A4 langsung dari Detail Surat dan pratinjau wizard, selain Cetak dan DOCX
- Unggah tanda tangan per penandatangan dan stempel per unit oleh Admin TU: PNG transparan dianjurkan, foto/scan JPG di kertas putih diterima dan latar putihnya dihapus otomatis menjadi transparan di browser dengan pratinjau sebelum/sesudah dan pengatur kekuatan; lebar gambar di surat dapat diatur dan stempel menimpa sebagian tanda tangan. Gambar tampil resmi sejak surat disetujui TU; pada draft/diajukan/revisi/batal tampil pudar berlabel pratinjau agar surat belum sah tidak terlihat sudah ditandatangani resmi. Di Mode Supabase gambar PNG tersimpan di bucket privat `surat-smancar` folder `aset/` (tulis hanya Admin TU, baca pengguna login lewat signed URL); di Mode Demo tersimpan sebagai dataURL di perangkat
- Unggah scan final
- Pencarian arsip dasar
- Ekspor buku agenda ke Excel
- PWA: manifest, ikon dari logo sekolah, tombol Pasang Aplikasi, dan app shell yang dapat dibuka kembali saat offline setelah kunjungan pertama
- Tombol konfirmasi WhatsApp dengan teks terisi otomatis (prefilled): setelah guru mengajukan, muncul tombol **Kirim Konfirmasi ke WA TU** menuju nomor WA TU yang diatur Admin; setelah Staff TU memutuskan, muncul tombol **Kabari Guru via WA** menuju nomor WA guru pengaju. Pesan berisi nomor surat, perihal, status/catatan, dan tautan detail surat. Cara ini tidak memakai WhatsApp Business Platform maupun gateway berbayar; pengguna tinggal menekan tombol kirim di WhatsApp. Isi pesan memakai bahasa formal dengan format baku berikut; sebutan untuk panitia dan sejenisnya adalah **Peran**, bukan Jabatan, karena bukan jabatan struktural:

```text
Assalamu'alaikum warahmatullahi wabarakatuh.

Yth. Bapak/Ibu Staff Tata Usaha
SMA Negeri 1 Bancar
di tempat

Dengan hormat,
Saya yang bertanda tangan di bawah ini:

Nama   : {nama_pengaju}
Peran  : {peran_pengaju, misalnya Panitia P5}
Unit   : {unit_penerbit}

Mengajukan permohonan pemeriksaan surat melalui aplikasi TU SMANCAR dengan keterangan sebagai berikut:

Nomor Surat    : {nomor_surat}
Perihal        : {perihal}
Tanggal Kegiatan : {tanggal_kegiatan}

Mohon berkenan Bapak/Ibu memeriksa pengajuan tersebut melalui tautan berikut:
{tautan_detail_surat}

Demikian permohonan ini saya sampaikan. Atas perhatian Bapak/Ibu, saya mengucapkan terima kasih.

Wassalamu'alaikum warahmatullahi wabarakatuh.
```

Pesan dari Staff TU ke guru memakai format formal yang sama, dengan isi status surat dan catatan TU bila ada.
- Tampilan responsif HP untuk seluruh halaman Guru dan Staff TU

### Fase berikutnya

- Surat masuk dan disposisi lengkap
- Notifikasi WhatsApp otomatis perubahan status bila sekolah kelak mempunyai jalur pengiriman yang layak. Untuk MVP cukup tombol WA dengan teks terisi otomatis; konfirmasi resmi tetap dilakukan di aplikasi agar tercatat, bukan lewat balasan WA.
- QR verifikasi keaslian surat
- Login approval Kepala Sekolah/Ketua DWP/Pembina OSIS
- Tanda tangan digital
- Impor peserta dari Excel
- Impor data guru dan siswa massal
- Laporan statistik lanjutan
- Pengingat batas tindak lanjut disposisi

### Di luar ruang lingkup awal

- Aplikasi persuratan multi-sekolah
- Integrasi langsung dengan sistem Dinas Pendidikan
- Penyuntingan bebas seperti Microsoft Word
- Pengiriman surat otomatis ke instansi penerima

## 15. Kriteria Penerimaan MVP

MVP dianggap siap diuji client bila skenario berikut lulus:

1. Dua guru mengajukan surat pada saat bersamaan dan menerima nomor berbeda.
2. Guru membuat surat peminjaman alat dari template dan melihat pratinjau A4 yang sesuai kop Sekolah.
3. Guru mengajukan surat, nomor terkunci, dan surat muncul di inbox Staff TU.
4. Staff TU meminta revisi; guru memperbaiki surat tanpa nomor berubah.
5. Staff TU menyetujui surat; PDF dan DOCX dapat diunduh.
6. Scan surat bertanda tangan dapat diunggah dan ditemukan kembali dari arsip.
7. Surat DWP memakai kop, pola nomor, dan penandatangan DWP.
8. Surat OSIS memakai kop, pola nomor bulan Romawi, dan dua penandatangan OSIS.
9. Surat dengan lampiran daftar peserta tampil rapi pada halaman lampiran.
10. Nomor batal tetap terlihat di buku agenda beserta alasannya dan tidak dipakai ulang.
11. Guru tidak dapat melihat atau mengubah draft guru lain.
12. Buku agenda dapat difilter dan diekspor ke Excel.
13. Aplikasi dapat dipasang sebagai PWA di layar utama HP dengan ikon logo sekolah dan terbuka dalam mode standalone.
14. Seluruh halaman utama nyaman dipakai pada lebar HP 360–390 px tanpa scroll horizontal, teks terpotong, atau tombol keluar layar.

## 16. Pertanyaan untuk Client

Pertanyaan berikut tidak menghalangi pembuatan mockup, tetapi perlu dikunci sebelum pembangunan penuh:

1. Apakah nomor memang dikunci saat guru mengajukan, atau baru diberikan setelah Staff TU menyetujui?
2. Apakah DWP dan OSIS benar-benar ikut dalam sistem yang sama?
3. Siapa saja yang boleh membuat surat atas nama DWP dan OSIS?
4. Kode klasifikasi apa saja yang resmi dipakai sekolah?
5. Nomor terakhir buku agenda manual tahun berjalan untuk setiap unit dan kode apa?
6. Apakah Kepala Sekolah perlu login untuk menyetujui surat, atau cukup tanda tangan basah?
7. Apakah data guru dan siswa tersedia dalam Excel untuk diimpor?
8. Surat masuk dan disposisi dibutuhkan pada versi pertama atau fase kedua?
9. Format kop resmi terbaru unit Sekolah sudah diterima 28 Desember 2026 dan memakai lambang Provinsi Jawa Timur; kop DWP/OSIS terbaru belum diberikan.
10. Domain atau subdomain apa yang akan dipakai aplikasi?

## 17. Urutan Kerja Berikutnya

1. Client menyetujui PRD ringkas dan keputusan bawaan.
2. Dibuat mockup UI Dashboard Guru, Wizard Buat Surat, Inbox Staff TU, Detail Surat, dan Buku Agenda.
3. Mockup ditinjau bersama client.
4. Struktur database dan aturan penomoran dibangun.
5. MVP dibangun dan diuji memakai contoh surat nyata client.
6. Data awal unit, kop, kode, penandatangan, dan nomor terakhir dimasukkan sebelum go-live.


## 18. Pembaruan 23 Desember 2026 (uji live)

Berdasarkan uji live Admin TU, MVP dilengkapi:

1. **Pangkat/golongan penandatangan** (`tu_signatories.rank_grade`) di Pengaturan Admin, tampil di blok tanda tangan di bawah nama dan di atas NIP pada pratinjau, detail, cetak, DOCX, dan ekspor PDF/JPG. NIP dibersihkan dari awalan "NIP" agar tidak dobel.
2. **CRUD Pengaturan Admin penuh**: unit penerbit (nama, kode unit, nomor WhatsApp TU, pola nomor, kop), penandatangan, kode klasifikasi (unik per unit), serta unggah/ganti/hapus tanda tangan dan stempel. Konfirmasi hapus memakai modal aplikasi. Kode yang sudah dipakai surat dan unit yang masih berisi data ditolak dihapus dengan pesan jelas; penandatangan yang sudah mempunyai tanda tangan dinonaktifkan agar surat lama tidak berubah.
3. **Menu Surat Masuk** untuk Staff TU/Admin TU dalam aplikasi yang sama: nomor agenda otomatis per tahun (dapat diubah), tanggal diterima/surat, nomor asal, pengirim, perihal, sifat, ditujukan kepada, disposisi/catatan, status baru/didisposisikan/selesai/diarsipkan, unggah dan lihat/unduh scan, cetak lembar disposisi, pencarian dan filter bulan/status/sifat, serta ringkasan surat masuk baru di dashboard TU.
4. **Notifikasi dan loading di dalam aplikasi**: toast sukses/gagal/info yang dapat ditutup, modal konfirmasi aplikasi (tanpa dialog bawaan browser), overlay loading saat memuat data, spinner pada tombol proses, dan indikator progres berpindah halaman.
5. **Draft wizard tidak hilang**: isian Buat Surat tersimpan otomatis di perangkat setiap perubahan, dipisah per pengguna login, dipulihkan di langkah terakhir setelah pindah menu/refresh/tab tertutup, dengan indikator waktu tersimpan dan tombol Mulai Surat Baru. Simpanan otomatis dibersihkan setelah pengajuan atau penyimpanan draft resmi.

Database live memerlukan `supabase/04-pangkat-crud-surat-masuk.sql` (idempoten, berdiri sendiri).
- Pratinjau surat A4 di HP tampil full selebar layar (diskalakan proporsional, tanpa terpotong kanan) dengan tombol Perbesar layar penuh berzoom Pas Layar/−/＋ dan Tutup; ekspor PDF/JPG/cetak tetap A4 penuh.


## Pembaruan 28 Desember 2026 — Template Terbaru Admin TU

Arsip `TEMPLATE_SURAT.rar` berisi sembilan DOCX unit Sekolah: pemberitahuan rapat dinas, upacara hari besar, IHT, permohonan pemateri IHT, lolos butuh menerima PNS, lolos butuh melepas PNS, keterangan penelitian, pernyataan menerima siswa pindah, serta SPPD beserta laporan perjalanan dinas. Nama pribadi dan NIP contoh tidak dimasukkan ke seed/repo; field contoh memakai data fiktif.

Kop Sekolah memakai lambang Provinsi Jawa Timur di kiri, teks Pemerintah Provinsi Jawa Timur, Dinas Pendidikan, Sekolah Menengah Atas Negeri 1 Bancar, alamat Jalan Desa Bancar-Ngampelrejo, Bancar, Tuban 62354, telepon (0356) 4161711, faksimile -, pos-el sman1.bancar@yahoo.co.id, dan laman https://sman1bancar.sch.id/. Susunan ini konsisten di wizard, Detail Surat, editor template, Perbesar HP, cetak, PDF, JPG, dan DOCX.

SQL 07, SQL 08, SQL 09, dan gabungan 02–09 idempoten. Redaksi yang sudah diubah Admin tidak ditimpa, kecuali Pemberitahuan Kegiatan Internal dan Permohonan Pemateri yang masih persis bawaan lama. Surat lama snapshot redaksinya tidak berubah; kop surat lama yang dibuka/diekspor ulang mengikuti kop provinsi terbaru, sedangkan scan final lama tetap apa adanya.


Istilah resmi template perjalanan adalah **SPPD (Surat Perintah Perjalanan Dinas)**. Nama file sumber Admin TU memakai SPPD, walaupun judul internal DOCX sumber masih tertulis Surat Perjalanan Dinas (SPD); aplikasi mengikuti istilah resmi SPPD. Slug lama `surat-perjalanan-dinas` dan nilai internal `meta_style=spd` dipertahankan agar data lama tidak putus. Snapshot surat yang sudah diajukan tidak diubah; draft dan surat baru memakai SPPD.

WYSIWYG SPPD format client terbaru dua halaman A4 (dokumen sumber Letter dinormalkan ke A4): tabel 1–10, pengikut tiga kolom, blok Kuasa Pengguna Anggaran, pengesahan I–VIII, catatan/perhatian; Laporan I–IX bergaris titik tanpa kop. Pratinjau editor/wizard/detail, cetak, PDF, JPG memakai render yang sama dan DOCX memakai tabel yang sama.
Normalisasi data lama SPPD/identitas: slug/judul SPPD memaksa gaya meta SPPD dan tabel 1–10 walaupun `meta_style` database lama atau redaksi tersimpan satu paragraf/literal `\n`; template identitas baru memaksa gaya judul dan tabel label–nilai. Normalisasi hanya struktur tampil, redaksi Admin tidak dibuang. Field pengesahan I–VIII/tanggal SPT disuntikkan ke template lama saat dimuat; SQL 08/09 membersihkan meta, field, dan redaksi bawaan di database secara idempoten.
