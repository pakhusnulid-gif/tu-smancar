# Skema Database MVP TU SMANCAR

Versi: 0.1 — 23 Desember 2026
Database: Supabase (PostgreSQL + Auth + Storage)
File SQL: `01-skema-database-mvp.sql`

Dokumen ini menjelaskan skema yang dibuat dari PRD TU SMANCAR. SQL-nya **belum dijalankan ke database live mana pun**; file disiapkan agar aman dijalankan ulang dan diakhiri query verifikasi.

## Keputusan inti

1. **Draft tidak mengambil nomor.** Nomor resmi baru lahir saat guru menekan Ajukan.
2. **Penguncian nomor atomik di database** lewat fungsi `tu_submit_letter`. Dua guru yang mengajukan pada detik yang sama menerima nomor berbeda karena baris penghitung seri dikunci oleh upsert.
3. **Revisi mempertahankan nomor.** Pengajuan ulang dari status `perlu_revisi` tidak mengambil nomor baru.
4. **Nomor batal tidak dipakai ulang.** Surat batal tetap ada di buku agenda beserta alasannya.
5. **Status dan nomor tidak bisa diubah langsung** dari aplikasi; perubahan wajib lewat `tu_submit_letter` dan `tu_transition_letter` agar aturan alur dan riwayatnya selalu tercatat.
6. **Guru hanya melihat suratnya sendiri.** Staff TU melihat semua pengajuan, Admin TU mengelola master data.

## Peta tabel

```mermaid
erDiagram
  tu_profiles ||--o{ tu_user_units : "boleh mengajukan di"
  tu_units ||--o{ tu_user_units : ""
  tu_units ||--o{ tu_signatories : "penandatangan"
  tu_units ||--o{ tu_classification_codes : "kode klasifikasi"
  tu_units ||--o{ tu_templates : "template"
  tu_units ||--o{ tu_letters : "menerbitkan"
  tu_profiles ||--o{ tu_letters : "mengajukan"
  tu_templates ||--o{ tu_letters : "dipakai"
  tu_classification_codes ||--o{ tu_letters : "mengklasifikasi"
  tu_recipients ||--o{ tu_letters : "ditujukan ke"
  tu_letters ||--o{ tu_letter_participants : "lampiran peserta"
  tu_people ||--o{ tu_letter_participants : "dipilih dari"
  tu_letters ||--o{ tu_letter_files : "pdf/docx/scan"
  tu_letters ||--o{ tu_letter_reviews : "catatan TU"
  tu_letters ||--o{ tu_letter_status_history : "riwayat status"
  tu_units ||--o{ tu_number_counters : "penghitung nomor"
  tu_incoming_letters ||--o{ tu_dispositions : "didisposisikan"
  tu_profiles ||--o{ tu_dispositions : "menerima disposisi"
```

| Kelompok | Tabel | Fungsi |
|---|---|---|
| Pengguna | `tu_profiles`, `tu_user_units` | Role guru/staff_tu/admin_tu dan unit yang boleh dipakai guru |
| Master unit | `tu_units`, `tu_signatories`, `tu_classification_codes` | Kop, pola nomor, penandatangan, kode klasifikasi per unit |
| Master isi | `tu_templates`, `tu_recipients`, `tu_people` | Template surat, penerima, data guru/siswa |
| Surat keluar | `tu_letters`, `tu_letter_participants`, `tu_letter_files` | Surat, lampiran daftar nama, berkas PDF/DOCX/scan final |
| Kendali mutu | `tu_letter_reviews`, `tu_letter_status_history`, `tu_audit_logs` | Catatan revisi, riwayat status, jejak audit |
| Penomoran | `tu_number_counters` | Penghitung urutan nomor per seri, hanya disentuh fungsi resmi |
| Fase 2 | `tu_incoming_letters`, `tu_dispositions` | Surat masuk dan disposisi, tabel disiapkan sejak awal |

View `tu_letter_agenda` menyajikan buku agenda surat keluar termasuk nomor batal, mengikuti hak akses pengguna yang membuka.

## Pola nomor per unit

Pola disimpan sebagai teks dengan token `{kode}`, `{kegiatan}`, `{unit}`, `{nomor}`, `{bulan_romawi}`, `{bulan}`, `{tahun}`, sehingga Admin TU dapat menyesuaikannya tanpa mengubah kode.

| Unit | Pola awal | Urutan dihitung per | Contoh hasil |
|---|---|---|---|
| Sekolah | `{kode}/{nomor}/{unit}/{tahun}` | Kode klasifikasi + tahun | `005/137/101.6.22.6/2026` |
| DWP | `{nomor}/{unit}/{tahun}` | Unit + tahun | `001/DWP.SMAN1BANCAR/2026` |
| OSIS | `{nomor}/{kegiatan}/{unit}/{bulan_romawi}/{tahun}` | Kode kegiatan + tahun | `002/LDK-OSIS/OSIS.SMAN1BANCAR/X/2026` |

Kunci seri penghitung berbentuk `slug-unit:cakupan:tahun:bulan`, misalnya `sekolah:005:2026:-`, `dwp:-:2026:-`, dan `osis:LDK-OSIS:2026:-`.

### Migrasi nomor awal

Sebelum go-live, Admin TU mengisi penghitung sesuai nomor terakhir buku agenda manual agar nomor tidak bentrok. Contoh: surat Sekolah kode 005 tahun 2026 terakhir bernomor urut 137, maka pengajuan berikutnya menerima 138.

```sql
insert into public.tu_number_counters
  (series_key, unit_id, period_year, last_number)
select 'sekolah:005:2026:-', id, 2026, 137
from public.tu_units where slug = 'sekolah'
on conflict (series_key) do update
  set last_number = excluded.last_number;
```

Angka di atas hanya contoh bentuk perintah; nilai sebenarnya diambil dari buku agenda client.

## Alur status

```text
draft --tu_submit_letter--> diajukan
diajukan --Staff TU--> perlu_revisi --tu_submit_letter--> diajukan (nomor sama)
diajukan --Staff TU--> disetujui_tu --> menunggu_tanda_tangan --> terbit
terbit --> terkirim --> diarsipkan
diajukan/perlu_revisi/disetujui_tu/menunggu_tanda_tangan --Staff TU + alasan--> batal
```

Fungsi `tu_transition_letter` menolak lompatan status yang tidak sah. Status `perlu_revisi` dan `batal` wajib disertai catatan/alasan.

## Keamanan (RLS)

- Semua tabel mengaktifkan Row Level Security.
- Guru membaca dan mengubah hanya draft/revisi miliknya; peserta lampiran hanya dapat diubah pada status tersebut.
- Staff TU membaca semua surat dan mengubah status lewat fungsi resmi; Staff TU tidak mengubah isi surat guru secara langsung.
- Master unit, kop, pola nomor, kode, template, dan penandatangan hanya dapat diubah Admin TU.
- Penghitung nomor tidak mempunyai policy akses langsung; hanya fungsi `tu_submit_letter` yang menyentuhnya.
- Berkas surat disimpan di bucket privat `surat-smancar` dengan jalur `<letter_id>/<nama-berkas>`; akses berkas mengikuti kepemilikan surat.
- Role pengguna hanya dapat diubah Admin TU.

## Seed awal

SQL mengisi data awal berikut:

- 3 unit: Sekolah, DWP, OSIS, lengkap dengan kop dan pola nomor.
- 3 kode klasifikasi Sekolah dari contoh surat: `005`, `400.3`, `420`. Label resminya masih menunggu konfirmasi TU.
- 4 jabatan penandatangan: Kepala Sekolah, Ketua DWP, Pembina OSIS, Ketua OSIS. Nama orangnya sengaja dikosongkan untuk diisi Admin TU.
- 11 template awal sesuai PRD. Definisi field formulir dan teks baku tiap template diisi pada tahap pembangunan aplikasi.
- Bucket Storage privat `surat-smancar`.

## Cara menjalankan

1. Buat project Supabase khusus TU SMANCAR.
2. Buka **SQL Editor > New query**.
3. Tempel seluruh isi `01-skema-database-mvp.sql`, lalu klik **Run**.
4. Tanda berhasil: query verifikasi terakhir menghasilkan `units = 3`, `templates = 11`, `classification_codes = 3`, `signatories = 4`, `storage_bucket = 1`.
5. Daftar sebagai pengguna pertama lewat aplikasi/Auth, lalu jadikan Admin TU pertama dengan perintah berikut di SQL Editor, mengganti alamat emailnya:

```sql
update public.tu_profiles
set role = 'admin_tu'
where id = (select id from auth.users where email = 'email-admin@contoh.sch.id');
```

6. Admin TU kemudian mengatur role Staff TU, keanggotaan unit guru, nama penandatangan, label kode klasifikasi, dan nomor awal migrasi.

## Yang belum termasuk

- Definisi field dan teks baku 11 template.
- Impor massal data guru, siswa, dan penerima.
- Notifikasi WhatsApp, QR verifikasi, dan tanda tangan digital.
- Pengujian terhadap database live; SQL ini baru disiapkan dan diperiksa strukturnya, belum di-Run.
