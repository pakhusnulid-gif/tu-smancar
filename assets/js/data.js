/* Data awal TU SMANCAR: unit, kode, penandatangan, template, dan contoh demo.
 * Semua nama orang dan nomor telepon di file ini fiktif untuk demo. */
(function () {
  'use strict';

  const STATUS = {
    draft: 'Draft',
    diajukan: 'Diajukan',
    perlu_revisi: 'Perlu Revisi',
    disetujui_tu: 'Disetujui TU',
    menunggu_tanda_tangan: 'Menunggu Tanda Tangan',
    terbit: 'Terbit',
    terkirim: 'Terkirim',
    diarsipkan: 'Diarsipkan',
    batal: 'Batal'
  };

  const INCOMING_STATUS = {
    baru: 'Baru',
    didisposisikan: 'Didisposisikan',
    selesai: 'Selesai',
    diarsipkan: 'Diarsipkan'
  };

  const SIFAT = {
    biasa: 'Biasa',
    penting: 'Penting',
    segera: 'Segera',
    rahasia: 'Rahasia'
  };

  const ROLES = {
    guru: 'Guru/Panitia',
    staff_tu: 'Staff TU',
    admin_tu: 'Admin TU'
  };

  const UNITS = [
    {
      id: 'unit-sekolah', slug: 'sekolah', name: 'Sekolah',
      unit_code: '101.6.22.6',
      number_pattern: '{kode}/{nomor}/{unit}/{tahun}',
      sequence_scope: 'code', reset_period: 'yearly', sequence_padding: 3,
      wa_number: '', stamp_path: null, stamp_width: 110,
      letterhead: {
        lines: ['PEMERINTAH PROVINSI JAWA TIMUR', 'DINAS PENDIDIKAN', 'SEKOLAH MENENGAH ATAS NEGERI 1 BANCAR'],
        address: 'Jalan Desa Bancar-Ngampelrejo, Bancar, Tuban 62354,',
        contact: 'Telepon (0356) 4161711, Faksimile: -,\nPos-el: sman1.bancar@yahoo.co.id, Laman: https://sman1bancar.sch.id/',
        logo: 'provinsi-jawa-timur'
      }
    },
    {
      id: 'unit-dwp', slug: 'dwp', name: 'DWP',
      unit_code: 'DWP.SMAN1BANCAR',
      number_pattern: '{nomor}/{unit}/{tahun}',
      sequence_scope: 'unit', reset_period: 'yearly', sequence_padding: 3,
      wa_number: '', stamp_path: null, stamp_width: 110,
      letterhead: {
        lines: ['DHARMA WANITA PERSATUAN', 'DINAS PENDIDIKAN PROVINSI JAWA TIMUR', 'CABANG DINAS PENDIDIKAN WILAYAH BOJONEGORO – TUBAN', 'SEKOLAH MENENGAH ATAS NEGERI 1 BANCAR'],
        address: 'Jalan Desa Bancar-Ngampelrejo, Bancar, Tuban 62354',
        contact: 'Telepon (0356) 4161711'
      }
    },
    {
      id: 'unit-osis', slug: 'osis', name: 'OSIS',
      unit_code: 'OSIS.SMAN1BANCAR',
      number_pattern: '{nomor}/{kegiatan}/{unit}/{bulan_romawi}/{tahun}',
      sequence_scope: 'activity', reset_period: 'yearly', sequence_padding: 3,
      wa_number: '', stamp_path: null, stamp_width: 110,
      letterhead: {
        lines: ['ORGANISASI SISWA INTRA SEKOLAH', 'SMA NEGERI 1 BANCAR'],
        address: 'Jl. Desa Bancar-Ngampelrejo, Tuban 62354',
        contact: 'Pos-el: sman1.bancar@yahoo.co.id'
      }
    }
  ];

  const CODES = [
    { id: 'kode-005', unit_slug: 'sekolah', code: '005', label: 'Undangan dan permohonan kegiatan' },
    { id: 'kode-4003', unit_slug: 'sekolah', code: '400.3', label: 'Rekomendasi' },
    { id: 'kode-420', unit_slug: 'sekolah', code: '420', label: 'Keterangan' },
    { id: 'kode-40038', unit_slug: 'sekolah', code: '400.3.8', label: 'Pemberitahuan kegiatan internal' },
    { id: 'kode-4003108', unit_slug: 'sekolah', code: '400.3.10.8', label: 'Pemberitahuan dan undangan kegiatan' },
    { id: 'kode-4003101', unit_slug: 'sekolah', code: '400.3.10.1', label: 'Lolos butuh dan mutasi pegawai' },
    { id: 'kode-4003121', unit_slug: 'sekolah', code: '400.3.12.1', label: 'Penerimaan siswa pindah' },
    { id: 'kode-400310', unit_slug: 'sekolah', code: '400.3.10', label: 'Perjalanan dinas' },
    { id: 'kode-000123', unit_slug: 'sekolah', code: '000.1.2.3', label: 'Surat perintah tugas' }
  ];

  const SIGNATORIES = [
    { id: 'ttd-kepsek', unit_slug: 'sekolah', position_label: 'Kepala SMA Negeri 1 Bancar', person_name: '', nip: '', rank_label: '', rank_grade: '', is_active: true, signature_path: null, signature_width: 150, sort_order: 1 },
    { id: 'ttd-ketua-dwp', unit_slug: 'dwp', position_label: 'Ketua DWP SMA Negeri 1 Bancar', person_name: '', nip: '', rank_label: '', rank_grade: '', is_active: true, signature_path: null, signature_width: 150, sort_order: 1 },
    { id: 'ttd-pembina-osis', unit_slug: 'osis', position_label: 'Pembina OSIS', person_name: '', nip: '', rank_label: '', rank_grade: '', is_active: true, signature_path: null, signature_width: 150, sort_order: 1 },
    { id: 'ttd-ketua-osis', unit_slug: 'osis', position_label: 'Ketua OSIS', person_name: '', nip: '', rank_label: '', rank_grade: '', is_active: true, signature_path: null, signature_width: 150, sort_order: 2 }
  ];

  /* Template surat: dokumen redaksi yang dapat di-CRUD Admin TU.
   * body berisi paragraf dipisah baris kosong; penanda {nama} diganti
   * isian formulir. fields adalah field khusus per template di luar
   * field baku (penerima, perihal, nama kegiatan, tanggal, tempat). */
  const TEMPLATES = [
    {
      slug: 'permohonan-peminjaman', name: 'Permohonan Peminjaman Alat/Tempat',
      units: ['sekolah'], code: '005', sifat: 'penting', meta_label: 'Perihal',
      opening: 'Dengan hormat,', show_detail_table: true, participants_mode: 'pilihan',
      description: 'Memohon peminjaman alat atau izin pemakaian tempat untuk kegiatan.',
      fields: [{ key: 'alat_dipinjam', label: 'Alat/tempat yang dipinjam', type: 'textarea', required: true, placeholder: 'Contoh: 11 set tenda UMKM' }],
      body: 'Sehubungan dengan kegiatan {nama_kegiatan} yang akan dilaksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini, kami bermaksud mengajukan permohonan peminjaman kepada Bapak/Ibu.\n\nAdapun yang kami mohon untuk dipinjam adalah: {alat_dipinjam}.\n\nBesar harapan kami Bapak/Ibu berkenan memberikan izin atas permohonan peminjaman tersebut.',
      closing: 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.'
    },
    {
      slug: 'permohonan-dispensasi', name: 'Permohonan Dispensasi',
      units: ['sekolah'], code: '005', sifat: 'penting', meta_label: 'Perihal',
      opening: 'Dengan hormat,', show_detail_table: true, participants_mode: 'pilihan',
      description: 'Memohon izin/dispensasi kehadiran guru atau siswa.',
      fields: [{ key: 'nama_dispensasi', label: 'Nama yang dimohonkan dispensasi', type: 'textarea', required: true, placeholder: 'Contoh: guru pendamping kegiatan' }],
      body: 'Sehubungan dengan kegiatan {nama_kegiatan}, kami memohon Bapak/Ibu berkenan memberikan dispensasi kepada: {nama_dispensasi}.\n\nDispensasi tersebut diperlukan untuk mengikuti kegiatan sebagaimana tersebut di bawah ini.',
      closing: 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.'
    },
    {
      slug: 'undangan-kegiatan', name: 'Undangan Kegiatan',
      units: ['sekolah', 'dwp'], code: '005', sifat: 'penting', meta_label: 'Perihal',
      opening: '', show_detail_table: true, participants_mode: 'pilihan',
      description: 'Mengundang penerima menghadiri kegiatan.',
      fields: [{ key: 'keterangan', label: 'Keterangan (ketentuan kehadiran/pakaian)', type: 'list', required: false, placeholder: 'Contoh: hadir tepat waktu' }],
      body: 'Dengan hormat, kami mengundang Bapak/Ibu untuk menghadiri kegiatan {nama_kegiatan} yang akan dilaksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini.\n\nMengingat pentingnya kegiatan tersebut, kami mohon kehadiran Bapak/Ibu tepat pada waktunya.',
      closing: 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.'
    },
    {
      slug: 'surat-tugas', name: 'Surat Tugas',
      units: ['sekolah', 'dwp'], code: '005', sifat: 'penting', meta_label: 'Perihal',
      opening: 'Dengan hormat,', show_detail_table: true, participants_mode: 'wajib',
      description: 'Menugaskan guru/siswa mengikuti kegiatan, dengan lampiran petugas.',
      fields: [{ key: 'tugas_diberikan', label: 'Tugas yang diberikan', type: 'textarea', required: true, placeholder: 'Contoh: mengikuti pelatihan kurikulum' }],
      body: 'Yang bertanda tangan di bawah ini memberikan tugas kepada nama-nama yang tercantum pada lampiran surat ini untuk melaksanakan {tugas_diberikan}.\n\nTugas tersebut dilaksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini. Setelah selesai, yang bersangkutan wajib melaporkan hasilnya.',
      closing: 'Demikian surat tugas ini disampaikan untuk dilaksanakan dengan penuh tanggung jawab.'
    },
    {
      slug: 'keterangan-guru-aktif', name: 'Surat Keterangan Guru Aktif',
      units: ['sekolah'], code: '420', sifat: 'penting', meta_label: 'Perihal', titled: true,
      opening: '', show_detail_table: false, participants_mode: 'pilihan',
      description: 'Menerangkan guru aktif mengajar di sekolah.',
      fields: [{ key: 'mapel_mulai', label: 'Mata pelajaran dan tanggal mulai aktif', type: 'textarea', required: false, placeholder: 'Contoh: mata pelajaran Matematika sejak 1 Juli 2020' }],
      body: 'Yang bertanda tangan di bawah ini menerangkan bahwa guru yang namanya tercantum dalam surat ini adalah guru aktif di SMA Negeri 1 Bancar.\n\nKeterangan tambahan: {mapel_mulai}.',
      closing: 'Demikian surat keterangan ini dibuat dengan sebenarnya agar dapat dipergunakan sebagaimana mestinya.'
    },
    {
      slug: 'keterangan-kelakuan-baik', name: 'Surat Keterangan Kelakuan Baik',
      units: ['sekolah'], code: '420', sifat: 'penting', meta_label: 'Perihal', titled: true,
      opening: '', show_detail_table: false, participants_mode: 'pilihan',
      description: 'Menerangkan kelakuan baik siswa.',
      fields: [{ key: 'keperluan', label: 'Keperluan surat', type: 'text', required: true, placeholder: 'Contoh: persyaratan beasiswa' }],
      body: 'Yang bertanda tangan di bawah ini menerangkan bahwa siswa yang namanya tercantum dalam surat ini berkelakuan baik selama menjadi siswa SMA Negeri 1 Bancar.\n\nSurat keterangan ini dibuat untuk keperluan: {keperluan}.',
      closing: 'Demikian surat keterangan ini dibuat dengan sebenarnya agar dapat dipergunakan sebagaimana mestinya.'
    },
    {
      slug: 'rekomendasi-lomba', name: 'Surat Rekomendasi Lomba/Kegiatan',
      units: ['sekolah'], code: '400.3', sifat: 'penting', meta_label: 'Perihal', titled: true,
      opening: '', show_detail_table: false, participants_mode: 'wajib',
      description: 'Memberikan rekomendasi siswa mengikuti lomba atau kegiatan.',
      fields: [{ key: 'nama_lomba', label: 'Nama lomba/kegiatan', type: 'text', required: true, placeholder: 'Contoh: Lomba Debat Bahasa Indonesia' }],
      body: 'Yang bertanda tangan di bawah ini memberikan rekomendasi kepada siswa-siswa yang namanya tercantum pada lampiran surat ini untuk mengikuti {nama_lomba}.\n\nRekomendasi ini diberikan berdasarkan pertimbangan kemampuan dan kesiapan siswa yang bersangkutan.',
      closing: 'Demikian surat rekomendasi ini dibuat agar dapat dipergunakan sebagaimana mestinya.'
    },
    {
      slug: 'pernyataan-anggota-dwp', name: 'Surat Pernyataan Anggota DWP',
      units: ['dwp'], code: '', sifat: 'penting', meta_label: 'Perihal', titled: true,
      opening: '', show_detail_table: false, participants_mode: 'wajib',
      description: 'Menyatakan daftar nama adalah anggota DWP, dengan lampiran peserta.',
      fields: [{ key: 'keperluan', label: 'Keperluan pernyataan', type: 'text', required: false, placeholder: 'Contoh: kelengkapan administrasi lomba' }],
      body: 'Menyatakan bahwa nama-nama yang terlampir pada halaman lampiran adalah betul-betul Anggota Dharma Wanita Persatuan SMA Negeri 1 Bancar terhitung sampai saat ini.\n\nSurat pernyataan ini dibuat untuk keperluan: {keperluan}.',
      closing: 'Demikian surat pernyataan ini saya buat dengan sebagaimana mestinya. Apabila terbukti telah melanggar ketentuan, saya bersedia menerima sanksi sesuai peraturan yang berlaku.'
    },
    {
      slug: 'ucapan-terima-kasih', name: 'Ucapan Terima Kasih',
      units: ['sekolah'], code: '005', sifat: 'biasa', meta_label: 'Perihal',
      opening: 'Dengan hormat,', show_detail_table: false, participants_mode: 'pilihan',
      description: 'Mengucapkan terima kasih atas dukungan kegiatan.',
      fields: [{ key: 'dukungan', label: 'Dukungan yang diberikan', type: 'textarea', required: true, placeholder: 'Contoh: dukungan sarana kegiatan' }],
      body: 'Puji syukur kami panjatkan atas terselenggaranya kegiatan {nama_kegiatan} dengan baik dan lancar.\n\nSehubungan dengan hal tersebut, kami segenap keluarga besar SMA Negeri 1 Bancar mengucapkan terima kasih yang sebesar-besarnya atas {dukungan}.\n\nSemoga kebaikan Bapak/Ibu mendapat balasan yang berlipat ganda.',
      closing: 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.'
    },
    {
      slug: 'permohonan-pemateri', name: 'Permohonan Pemateri/Narasumber',
      units: ['osis', 'sekolah'], code: '400.3.10.8', sifat: 'biasa', meta_label: 'Perihal', meta_style: 'pemberitahuan',
      opening: 'Dengan hormat,', show_detail_table: true, participants_mode: 'pilihan',
      description: 'Memohon kesediaan menjadi pemateri/narasumber kegiatan, mengikuti format permohonan pemateri IHT Admin TU.',
      fields: [{ key: 'tujuan_kegiatan', label: 'Tujuan/latar belakang kegiatan', type: 'textarea', required: true, placeholder: 'Contoh: peningkatan kompetensi tenaga pendidik' }, { key: 'materi', label: 'Materi yang dimohonkan', type: 'textarea', required: false, placeholder: 'Contoh: pembelajaran mendalam' }, { key: 'lampiran_teks', label: 'Lampiran pada meta surat', type: 'text', required: false, placeholder: 'Contoh: 1 (satu) lembar' }, { key: 'tempat_penerima', label: 'Tempat penerima', type: 'text', required: false, placeholder: 'Contoh: Tuban' }],
      body: 'Dalam rangka {tujuan_kegiatan} pada SMA Negeri 1 Bancar Tuban, maka kami bermaksud mengadakan kegiatan {nama_kegiatan}. Sehubungan dengan hal tersebut dengan ini kami mengajukan permohonan kepada Bapak/Ibu untuk menjadi nara sumber/pemateri pada kegiatan tersebut.\n\nMateri yang kami mohonkan adalah: {materi}. Adapun kegiatan akan kami laksanakan pada waktu dan tempat sebagaimana tersebut di bawah ini.',
      closing: 'Demikian, atas perhatian dan kesediaan Bapak/Ibu kami sampaikan terima kasih.'
    },
    {
      slug: 'pemberitahuan-kegiatan-internal', name: 'Pemberitahuan Kegiatan Internal',
      units: ['sekolah'], code: '400.3.10.8', sifat: 'biasa', meta_label: 'Perihal', meta_style: 'pemberitahuan',
      opening: 'Dengan hormat,', show_detail_table: true, participants_mode: 'tidak',
      description: 'Memberitahukan rapat dinas, upacara hari besar, IHT, dan kegiatan internal kepada Bapak/Ibu Guru dan Staf TAS, mengikuti template terbaru Admin TU.',
      fields: [{ key: 'dasar_pemberitahuan', label: 'Dasar pemberitahuan (bila ada)', type: 'textarea', required: false, placeholder: 'Contoh: Menindaklanjuti nota dinas ... nomor ... tanggal ... perihal ..., dengan ini' }, { key: 'keterangan', label: 'Keterangan (ketentuan kehadiran/pakaian)', type: 'list', required: false, placeholder: 'Contoh: dimohon hadir tepat waktu' }, { key: 'lampiran_teks', label: 'Lampiran pada meta surat', type: 'text', required: false, placeholder: 'Contoh: - (-) lembar' }, { key: 'tempat_penerima', label: 'Tempat penerima', type: 'text', required: false, placeholder: 'Contoh: Bancar' }],
      body: '{dasar_pemberitahuan} mengharap kehadiran {penerima} SMA Negeri 1 Bancar Tuban pada:',
      closing: 'Demikian, atas perhatian dan kehadiran Bapak/Ibu disampaikan terima kasih.'
    },

    {
      slug: 'lolos-butuh-menerima-pns', name: 'Surat Pernyataan Lolos Butuh/Kesediaan Menerima PNS',
      units: ['sekolah'], code: '400.3.10.1', sifat: 'biasa', meta_label: 'Perihal', titled: true,
      opening: '', show_detail_table: false, participants_mode: 'tidak',
      description: 'Menyatakan kesediaan menerima mutasi Pegawai Negeri Sipil ke SMA Negeri 1 Bancar.',
      fields: [
        { key: 'pegawai_nama', label: 'Nama pegawai yang diterima', type: 'text', required: true, placeholder: 'Contoh: Nama Pegawai Contoh, S.Pd.' },
        { key: 'pegawai_nip', label: 'NIP pegawai', type: 'text', required: true, placeholder: 'Contoh: 19xxxxxxxxxxxxxx' },
        { key: 'pegawai_pangkat', label: 'Pangkat/golongan pegawai', type: 'text', required: true, placeholder: 'Contoh: Penata Muda Tingkat I, III/b' },
        { key: 'pegawai_jabatan', label: 'Jabatan pegawai', type: 'text', required: true, placeholder: 'Contoh: Ahli Pertama - Guru Sejarah' },
        { key: 'pegawai_unit', label: 'Unit kerja asal pegawai', type: 'text', required: true, placeholder: 'Contoh: SMA Negeri Contoh' },
        { key: 'alasan_mutasi', label: 'Alasan menerima mutasi', type: 'textarea', required: true, placeholder: 'Contoh: 1. Terdapat kekurangan guru mata pelajaran ...' }
      ],
      body: 'Yang bertanda tangan di bawah ini:\nNama : {nama_penandatangan}\nNIP : {nip_penandatangan}\nPangkat/Gol. Ruang : {pangkat_penandatangan}\nJabatan : Kepala Sekolah\nUnit Kerja : SMA Negeri 1 Bancar Tuban\n\ndengan ini menyatakan tidak keberatan untuk menerima Pegawai Negeri Sipil yang tersebut di bawah ini:\nNama : {pegawai_nama}\nNIP : {pegawai_nip}\nPangkat/Gol. Ruang : {pegawai_pangkat}\nJabatan : {pegawai_jabatan}\nUnit Kerja : {pegawai_unit}\n\nUntuk mutasi ke SMA Negeri 1 Bancar Tuban dengan alasan:\n{alasan_mutasi}',
      closing: 'Demikian surat pernyataan kami buat untuk dipergunakan sebagaimana mestinya.'
    },
    {
      slug: 'lolos-butuh-melepas-pns', name: 'Surat Pernyataan Lolos Butuh Melepas PNS',
      units: ['sekolah'], code: '400.3.10.1', sifat: 'biasa', meta_label: 'Perihal', titled: true,
      opening: '', show_detail_table: false, participants_mode: 'tidak',
      description: 'Menyatakan tidak keberatan melepas Pegawai Negeri Sipil untuk mutasi ke sekolah lain.',
      fields: [
        { key: 'dasar_lolos_butuh', label: 'Dasar surat kesediaan menerima', type: 'textarea', required: true, placeholder: 'Contoh: Surat Keterangan Lolos Butuh/Kesediaan Menerima dari SMA Negeri Contoh Nomor ... tanggal ...' },
        { key: 'pegawai_nama', label: 'Nama pegawai yang dilepas', type: 'text', required: true, placeholder: 'Contoh: Nama Pegawai Contoh, S.Pd.' },
        { key: 'pegawai_nip', label: 'NIP pegawai', type: 'text', required: true, placeholder: 'Contoh: 19xxxxxxxxxxxxxx' },
        { key: 'pegawai_pangkat', label: 'Pangkat/golongan pegawai', type: 'text', required: true, placeholder: 'Contoh: Penata Muda Tingkat I, III/b' },
        { key: 'pegawai_jabatan', label: 'Jabatan pegawai', type: 'text', required: true, placeholder: 'Contoh: Guru Ahli Pertama - Guru Biologi' },
        { key: 'sekolah_tujuan', label: 'Sekolah/unit tujuan mutasi', type: 'text', required: true, placeholder: 'Contoh: SMA Negeri Contoh' },
        { key: 'alasan_mutasi', label: 'Alasan mutasi', type: 'text', required: false, placeholder: 'Contoh: atas permintaan sendiri' }
      ],
      body: 'Berdasarkan {dasar_lolos_butuh} yang bertanda tangan di bawah ini:\nNama : {nama_penandatangan}\nNIP : {nip_penandatangan}\nPangkat/Gol. Ruang : {pangkat_penandatangan}\nJabatan : Kepala Sekolah\nUnit Kerja : SMA Negeri 1 Bancar, Kabupaten Tuban\n\nDengan ini menyatakan tidak keberatan untuk melepas Pegawai Negeri Sipil (PNS) yang tersebut di bawah ini:\nNama : {pegawai_nama}\nNIP : {pegawai_nip}\nPangkat/Gol. Ruang : {pegawai_pangkat}\nJabatan : {pegawai_jabatan}\nUnit Kerja : SMA Negeri 1 Bancar, Kabupaten Tuban\n\nUntuk mutasi penempatan ke {sekolah_tujuan} {alasan_mutasi}.',
      closing: 'Demikian surat pernyataan kami buat untuk dipergunakan sebagaimana mestinya.'
    },
    {
      slug: 'keterangan-penelitian', name: 'Surat Keterangan Penelitian',
      units: ['sekolah'], code: '420', sifat: 'biasa', meta_label: 'Perihal', titled: true,
      opening: '', show_detail_table: false, participants_mode: 'tidak',
      description: 'Menerangkan mahasiswa telah melaksanakan penelitian di SMA Negeri 1 Bancar.',
      fields: [
        { key: 'peneliti_nama', label: 'Nama peneliti', type: 'text', required: true, placeholder: 'Contoh: Nama Mahasiswa Contoh' },
        { key: 'peneliti_ttl', label: 'Tempat dan tanggal lahir peneliti', type: 'text', required: true, placeholder: 'Contoh: Tuban, 1 Januari 2000' },
        { key: 'peneliti_jk', label: 'Jenis kelamin peneliti', type: 'select', required: true, placeholder: 'Pilih jenis kelamin', options: ['Laki-laki', 'Perempuan'] },
        { key: 'peneliti_universitas', label: 'Nama universitas', type: 'text', required: true, placeholder: 'Contoh: Universitas Contoh' },
        { key: 'peneliti_prodi', label: 'Fakultas/program studi', type: 'text', required: true, placeholder: 'Contoh: S1 - Pendidikan' },
        { key: 'peneliti_nim', label: 'NIM/angkatan', type: 'text', required: true, placeholder: 'Contoh: 20xxxxxxxx' },
        { key: 'peneliti_alamat', label: 'Alamat peneliti', type: 'textarea', required: true, placeholder: 'Contoh: Desa Contoh, Kecamatan Bancar, Kabupaten Tuban' },
        { key: 'judul_penelitian', label: 'Judul penelitian', type: 'textarea', required: true, placeholder: 'Contoh: Judul penelitian contoh' },
        { key: 'waktu_penelitian', label: 'Waktu pelaksanaan penelitian', type: 'text', required: true, placeholder: 'Contoh: 22 Mei 2026 s.d. 22 Juni 2026' }
      ],
      body: 'Yang bertanda tangan di bawah ini:\nNama : {nama_penandatangan}\nNIP : {nip_penandatangan}\nPangkat, Gol./Ruang : {pangkat_penandatangan}\nJabatan : Kepala Sekolah\nUnit Kerja : SMA Negeri 1 Bancar Tuban\n\nMenerangkan dengan sesungguhnya bahwa:\nNama : {peneliti_nama}\nTempat dan Tanggal Lahir : {peneliti_ttl}\nJenis Kelamin : {peneliti_jk}\nNama Universitas : {peneliti_universitas}\nFakultas/Prodi : {peneliti_prodi}\nNIM/Angkatan : {peneliti_nim}\nAlamat : {peneliti_alamat}\n\nbahwa yang bersangkutan tersebut di atas benar-benar telah melaksanakan penelitian di SMA Negeri 1 Bancar terhitung mulai tanggal {waktu_penelitian} dengan mengambil judul “{judul_penelitian}”.',
      closing: 'Demikian surat keterangan ini dibuat dengan penuh tanggung jawab dengan mengingat sumpah jabatan dan untuk digunakan sebagaimana mestinya.'
    },
    {
      slug: 'pernyataan-menerima-siswa-pindah', name: 'Surat Pernyataan Kesediaan Menerima Siswa Pindah',
      units: ['sekolah'], code: '400.3.12.1', sifat: 'biasa', meta_label: 'Perihal', titled: true,
      opening: '', show_detail_table: false, participants_mode: 'tidak',
      description: 'Menyatakan kesediaan menerima kepindahan siswa ke SMA Negeri 1 Bancar.',
      fields: [
        { key: 'siswa_nama', label: 'Nama siswa', type: 'text', required: true, placeholder: 'Contoh: Nama Siswa Contoh' },
        { key: 'siswa_ttl', label: 'Tempat/tanggal lahir siswa', type: 'text', required: true, placeholder: 'Contoh: Tuban, 1 Januari 2010' },
        { key: 'siswa_kelas', label: 'Kelas', type: 'text', required: true, placeholder: 'Contoh: X' },
        { key: 'siswa_jk', label: 'Jenis kelamin siswa', type: 'select', required: true, placeholder: 'Pilih jenis kelamin', options: ['Laki-laki', 'Perempuan'] },
        { key: 'siswa_asal_sekolah', label: 'Asal sekolah', type: 'text', required: true, placeholder: 'Contoh: SMA Negeri Contoh' },
        { key: 'siswa_alamat', label: 'Alamat rumah siswa', type: 'textarea', required: true, placeholder: 'Contoh: Desa Contoh, Kecamatan Bancar, Kabupaten Tuban' },
        { key: 'alasan_pindah', label: 'Alasan pindah/mutasi', type: 'textarea', required: true, placeholder: 'Contoh: - Permintaan orang tua\n- Lebih dekat dengan sekolah' }
      ],
      body: 'Yang bertanda tangan di bawah ini:\nNama : {nama_penandatangan}\nNIP : {nip_penandatangan}\nPangkat/Gol. Ruang : {pangkat_penandatangan}\nJabatan : Kepala Sekolah\nUnit Kerja : SMA Negeri 1 Bancar Tuban\n\ndengan ini menyatakan tidak keberatan menerima kepindahan dari:\nNama Siswa : {siswa_nama}\nTempat/Tanggal Lahir : {siswa_ttl}\nKelas : {siswa_kelas}\nJenis Kelamin : {siswa_jk}\nAsal Sekolah : {siswa_asal_sekolah}\nAlamat Rumah : {siswa_alamat}\nAlasan Pindah/Mutasi : {alasan_pindah}\n\nsebagai siswa di SMA Negeri 1 Bancar Tuban karena masih ada tempat.',
      closing: 'Demikian surat pernyataan ini kami buat dengan sebenar-benarnya untuk dapat dipergunakan sebagaimana mestinya.'
    },
    {
      slug: 'surat-perjalanan-dinas', name: 'Surat Perintah Perjalanan Dinas (SPPD)',
      units: ['sekolah'], code: '400.3.10', sifat: 'biasa', meta_label: 'Perihal', titled: true, meta_style: 'spd', signatory_mode: 'none',
      opening: '', show_detail_table: false, participants_mode: 'tidak',
      description: 'Formulir Surat Perintah Perjalanan Dinas beserta pengesahan berangkat/tiba dan catatan perjalanan.',
      fields: [
        { key: 'lembar_ke', label: 'Lembar ke', type: 'text', required: false, placeholder: 'Contoh: 1' },
        { key: 'kuasa_pengguna_anggaran', label: 'Kuasa Pengguna Anggaran', type: 'text', required: true, placeholder: 'Contoh: Nama Kepala Sekolah Contoh' },
        { key: 'pegawai_nama_nip', label: 'Nama/NIP pegawai yang melaksanakan perjalanan dinas', type: 'text', required: true, placeholder: 'Contoh: Nama Pegawai Contoh / 19xxxxxxxxxxxxxx' },
        { key: 'pegawai_pangkat', label: 'Pangkat dan golongan pegawai', type: 'text', required: false, placeholder: 'Contoh: Penata Muda, III/a' },
        { key: 'pegawai_jabatan_instansi', label: 'Jabatan/instansi pegawai', type: 'text', required: true, placeholder: 'Contoh: Operator Layanan Operasional/SMAN 1 Bancar' },
        { key: 'tingkat_biaya', label: 'Tingkat biaya perjalanan dinas', type: 'text', required: false, placeholder: 'Contoh: -' },
        { key: 'maksud_perjalanan', label: 'Maksud perjalanan dinas', type: 'textarea', required: true, placeholder: 'Contoh: melaksanakan tugas dalam rangka ...' },
        { key: 'alat_angkutan', label: 'Alat angkutan yang dipergunakan', type: 'text', required: true, placeholder: 'Contoh: Kendaraan sepeda motor' },
        { key: 'tempat_berangkat', label: 'Tempat berangkat', type: 'text', required: true, placeholder: 'Contoh: SMA Negeri 1 Bancar - Kab. Tuban' },
        { key: 'tempat_tujuan', label: 'Tempat tujuan', type: 'text', required: true, placeholder: 'Contoh: Kantor Cabang Dinas Pendidikan Wilayah Bojonegoro di Tuban' },
        { key: 'lama_perjalanan', label: 'Lamanya perjalanan dinas', type: 'text', required: true, placeholder: 'Contoh: 1 hari' },
        { key: 'tanggal_berangkat', label: 'Tanggal berangkat', type: 'date', required: true, placeholder: '' },
        { key: 'tanggal_kembali', label: 'Tanggal harus kembali/tiba', type: 'date', required: true, placeholder: '' },
        { key: 'pengikut', label: 'Pengikut (satu orang per baris: Nama | Tanggal Lahir | Keterangan)', type: 'textarea', required: false, placeholder: 'Contoh: Nama Pengikut Contoh | 1 Januari 1990 | Pendamping' },
        { key: 'pembebanan_instansi', label: 'Pembebanan anggaran: instansi', type: 'text', required: false, placeholder: 'Contoh: SMA Negeri 1 Bancar' },
        { key: 'pembebanan_akun', label: 'Pembebanan anggaran: akun/kode rekening', type: 'text', required: false, placeholder: 'Contoh: Kode rekening ...' },
        { key: 'keterangan_lain', label: 'Keterangan lain-lain/dasar tugas', type: 'textarea', required: false, placeholder: 'Contoh: Dasar: tugas pokok sebagai ...' },
        { key: 'kuasa_pengguna_anggaran_nip', label: 'NIP Kuasa Pengguna Anggaran', type: 'text', required: false, placeholder: 'Contoh: 19xxxxxxxxxxxxxx' },
        { key: 'pengesahan_1', label: 'Pengesahan I (berangkat dari tempat kedudukan)', type: 'textarea', required: false, placeholder: 'Berangkat dari : SMA Negeri 1 Bancar\nKe : tempat tujuan\nPada Tanggal : tanggal berangkat\nKepala : SMA Negeri 1 Bancar Tuban\nNama : nama penandatangan contoh\nNIP : 19xxxxxxxxxxxxxx' },
        { key: 'pengesahan_2_kiri', label: 'Pengesahan II kiri (tiba di tujuan)', type: 'textarea', required: false, placeholder: 'Tiba di : tempat tujuan\nPada Tanggal : tanggal tiba\nKepala :\nNama :\nNIP :' },
        { key: 'pengesahan_2_kanan', label: 'Pengesahan II kanan (berangkat dari tujuan)', type: 'textarea', required: false, placeholder: 'Berangkat dari : tempat tujuan\nKe : SMA Negeri 1 Bancar Tuban\nPada Tanggal : tanggal berangkat\nKepala :\nNama :\nNIP :' },
        { key: 'pengesahan_3_kiri', label: 'Pengesahan III kiri (tiba, bila ada)', type: 'textarea', required: false, placeholder: '' },
        { key: 'pengesahan_3_kanan', label: 'Pengesahan III kanan (berangkat, bila ada)', type: 'textarea', required: false, placeholder: '' },
        { key: 'pengesahan_4_kiri', label: 'Pengesahan IV kiri (tiba, bila ada)', type: 'textarea', required: false, placeholder: '' },
        { key: 'pengesahan_4_kanan', label: 'Pengesahan IV kanan (berangkat, bila ada)', type: 'textarea', required: false, placeholder: '' },
        { key: 'pengesahan_5_kiri', label: 'Pengesahan V kiri (tiba, bila ada)', type: 'textarea', required: false, placeholder: '' },
        { key: 'pengesahan_5_kanan', label: 'Pengesahan V kanan (berangkat, bila ada)', type: 'textarea', required: false, placeholder: '' },
        { key: 'pengesahan_6', label: 'Pengesahan VI (tiba kembali di tempat kedudukan)', type: 'textarea', required: false, placeholder: 'Tiba di : SMA Negeri 1 Bancar Tuban\nPada Tanggal : tanggal kembali\nKepala : SMA Negeri 1 Bancar Tuban\nNama : nama penandatangan contoh\nNIP : 19xxxxxxxxxxxxxx' },
        { key: 'pemeriksaan_perjalanan', label: 'Pemeriksaan perjalanan (kanan VI)', type: 'textarea', required: false, placeholder: 'Contoh: Telah diperiksa, dengan keterangan bahwa perjalanan tersebut di atas benar dilakukan atas perintahnya dan semata-mata untuk kepentingan jabatan dalam waktu yang sesingkat-singkatnya' },
        { key: 'catatan_pengesahan', label: 'VII. Catatan lain-lain', type: 'textarea', required: false, placeholder: '' },
        { key: 'pengesahan_perjalanan', label: 'Pengesahan lama (cadangan data lama)', type: 'textarea', required: false, placeholder: '' }
      ],
      body: '1. Kuasa Pengguna Anggaran : {kuasa_pengguna_anggaran}\n2. Nama/NIP Pegawai yang melaksanakan Perjalanan Dinas : {pegawai_nama_nip}\n3. Pangkat dan Golongan : {pegawai_pangkat}\nJabatan/Instansi : {pegawai_jabatan_instansi}\nTingkat Biaya Perjalanan Dinas : {tingkat_biaya}\n4. Maksud Perjalanan Dinas : {maksud_perjalanan}\n5. Alat Angkutan yang dipergunakan : {alat_angkutan}\n6. Tempat berangkat : {tempat_berangkat}\nTempat tujuan : {tempat_tujuan}\n7. Lamanya Perjalanan Dinas : {lama_perjalanan}\nTanggal Berangkat : {tanggal_berangkat}\nTanggal Harus Kembali/Tiba di Tempat : {tanggal_kembali}\n8. Pengikut : {pengikut}\n9. Pembebanan Anggaran\nInstansi : {pembebanan_instansi}\nAkun : {pembebanan_akun}\n10. Keterangan lain-lain : {keterangan_lain}\n\nDikeluarkan di : Bancar\nTanggal : {tanggal_surat}\nKuasa Pengguna Anggaran\n{kuasa_pengguna_anggaran}\nNIP {kuasa_pengguna_anggaran_nip}\n\nI. {pengesahan_1}\nII. {pengesahan_2_kiri}\n{pengesahan_2_kanan}\nIII. {pengesahan_3_kiri}\n{pengesahan_3_kanan}\nIV. {pengesahan_4_kiri}\n{pengesahan_4_kanan}\nV. {pengesahan_5_kiri}\n{pengesahan_5_kanan}\nVI. {pengesahan_6}\n{pemeriksaan_perjalanan}\nVII. Catatan Lain-lain : {catatan_pengesahan}\nVIII. PERHATIAN: Pengguna Anggaran/Kuasa Pengguna Anggaran/Pejabat Pembuat Komitmen yang menerbitkan Surat Perintah Perjalanan Dinas (SPPD), pegawai yang melakukan perjalanan dinas, para pejabat yang mengesahkan tanggal berangkat/tiba, serta bendahara pengeluaran bertanggung jawab berdasarkan peraturan-peraturan Keuangan Negara, apabila Negara menderita rugi akibat kesalahan, kelalaian, dan kealpaannya.',
      closing: ''
    },
    {
      slug: 'laporan-perjalanan-dinas', name: 'Laporan Perjalanan Dinas',
      units: ['sekolah'], code: '000.1.2.3', sifat: 'biasa', meta_label: 'Perihal', titled: true, signatory_mode: 'none',
      opening: '', show_detail_table: false, participants_mode: 'tidak',
      description: 'Laporan hasil perjalanan dinas berdasarkan Surat Perintah Tugas Kepala SMA Negeri 1 Bancar.',
      fields: [
        { key: 'nomor_spt', label: 'Nomor Surat Perintah Tugas', type: 'text', required: true, placeholder: 'Contoh: 000.1.2.3/.../101.6.22.6/2026' },
        { key: 'tanggal_spt', label: 'Tanggal Surat Perintah Tugas', type: 'date', required: false, placeholder: '' },
        { key: 'maksud_tujuan', label: 'Maksud dan tujuan', type: 'textarea', required: true, placeholder: 'Contoh: melaksanakan tugas dalam rangka ...' },
        { key: 'waktu_perjalanan', label: 'Waktu perjalanan', type: 'text', required: true, placeholder: 'Contoh: 1 (satu) hari, Kamis, 3 Desember 2026' },
        { key: 'nama_petugas', label: 'Nama petugas', type: 'text', required: true, placeholder: 'Contoh: Nama Petugas Contoh' },
        { key: 'nip_petugas', label: 'NIP petugas', type: 'text', required: false, placeholder: 'Contoh: 19xxxxxxxxxxxxxx' },
        { key: 'daerah_tujuan', label: 'Daerah tujuan/pertemuan', type: 'text', required: true, placeholder: 'Contoh: Dinas Pendidikan Provinsi Jawa Timur' },
        { key: 'petunjuk_arahan', label: 'Petunjuk/arahan yang diberikan', type: 'textarea', required: false, placeholder: 'Contoh: -' },
        { key: 'tujuan_laporan', label: 'Tujuan', type: 'textarea', required: true, placeholder: 'Contoh: mengikuti kegiatan ...' },
        { key: 'saran_tindakan', label: 'Saran/tindakan', type: 'textarea', required: false, placeholder: 'Contoh: -' },
        { key: 'lain_lain', label: 'Lain-lain', type: 'textarea', required: false, placeholder: 'Contoh: -' }
      ],
      body: 'DASAR : Surat Perintah Tugas Kepala SMA Negeri 1 Bancar\nNomor : {nomor_spt}\ntanggal : {tanggal_spt}\nMAKSUD DAN TUJUAN : {maksud_tujuan}\nWAKTU PERJALANAN : {waktu_perjalanan}\nNAMA PETUGAS : {nama_petugas}\nDAERAH TUJUAN/PERTEMUAN : {daerah_tujuan}\nPETUNJUK/ARAHAN YANG DIBERIKAN : {petunjuk_arahan}\nTUJUAN : {tujuan_laporan}\nSARAN/TINDAKAN : {saran_tindakan}\nLAIN-LAIN : {lain_lain}\n\nBancar, {tanggal_surat}\nYang Bertanggungjawab,\n\n\n{nama_petugas}\nNIP. {nip_petugas}',
      closing: ''
    },
    {
      slug: 'surat-umum', name: 'Surat Umum Terstruktur',
      units: ['sekolah', 'dwp', 'osis'], code: '005', sifat: 'biasa', meta_label: 'Perihal',
      opening: 'Dengan hormat,', show_detail_table: false, participants_mode: 'pilihan',
      description: 'Surat umum dengan pembuka, isi utama, dan penutup terstruktur.',
      fields: [{ key: 'isi_utama', label: 'Isi utama surat', type: 'textarea', required: true, placeholder: 'Tulis isi utama surat' }],
      body: 'Sehubungan dengan kegiatan {nama_kegiatan}, kami menyampaikan surat ini kepada Bapak/Ibu.\n\n{isi_utama}',
      closing: 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.'
    }
  ];
  TEMPLATES.forEach((t, i) => {
    t.is_active = true;
    t.sort_order = i + 1;
    t.requires_participants = t.participants_mode === 'wajib';
  });

  const DEMO_USERS = {
    guru: { id: 'demo-guru', full_name: 'Rina Anggraini, S.Pd.', role: 'guru', phone: '080012345678', is_active: true },
    staff_tu: { id: 'demo-staff', full_name: 'Dewi Lestari', role: 'staff_tu', phone: '080012345679', is_active: true },
    admin_tu: { id: 'demo-admin', full_name: 'Admin TU SMANCAR', role: 'admin_tu', phone: '080012345680', is_active: true }
  };

  function isoDaysFromNow(days, hour) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(hour || 8, 0, 0, 0);
    return d.toISOString();
  }
  function isoHoursAgo(hours) {
    return new Date(Date.now() - hours * 3600000).toISOString();
  }
  function dateOnly(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  /* Daftar pengguna contoh untuk menu Pengguna Mode Demo.
   * Semua nama dan nomor fiktif. */
  function seedUsers() {
    return [
      Object.assign({}, DEMO_USERS.admin_tu, { created_at: isoDaysFromNow(-90, 8) }),
      Object.assign({}, DEMO_USERS.staff_tu, { created_at: isoDaysFromNow(-60, 8) }),
      Object.assign({}, DEMO_USERS.guru, { created_at: isoDaysFromNow(-45, 8) }),
      { id: 'demo-guru-2', full_name: 'Budi Santoso, S.Pd.', role: 'guru',
        phone: '080012345681', is_active: true, created_at: isoDaysFromNow(-3, 8) },
      { id: 'demo-guru-3', full_name: 'Ani Rahmawati, S.Pd.', role: 'guru',
        phone: '080012345682', is_active: false, created_at: isoDaysFromNow(-120, 8) }
    ];
  }

  function seedLetters() {
    const year = new Date().getFullYear();
    const mk = (o) => Object.assign({
      id: 'surat-' + Math.random().toString(36).slice(2, 9),
      unit_slug: 'sekolah', template_slug: 'surat-umum', classification_code: '005',
      activity_code: '', created_by: 'demo-guru', creator_name: DEMO_USERS.guru.full_name,
      creator_phone: DEMO_USERS.guru.phone, applicant_role: 'Panitia Kegiatan',
      recipient_name: '', subject: '', letter_date: dateOnly(0),
      event_start: isoDaysFromNow(3, 8), event_end: isoDaysFromNow(3, 12),
      location: 'SMA Negeri 1 Bancar', form_data: {}, participants: [],
      status: 'draft', series_key: null, sequence_number: null, number_full: null,
      history: [], reviews: [], files: [], cancel_reason: null, body_snapshot: null,
      submitted_at: null, created_at: isoDaysFromNow(-1, 9), updated_at: isoDaysFromNow(-1, 9)
    }, o);
    const hist = (to, by, note, days) => ({ from_status: null, to_status: to, changed_by_name: by, note: note || '', created_at: isoDaysFromNow(days || 0, 9) });
    const histAt = (to, by, note, iso) => ({ from_status: null, to_status: to, changed_by_name: by, note: note || '', created_at: iso });

    return [
      mk({
        id: 'demo-surat-diajukan', template_slug: 'permohonan-peminjaman',
        recipient_name: 'Bapak Camat Bancar', subject: 'Permohonan Peminjaman Tenda',
        applicant_role: 'Panitia P5', status: 'diajukan',
        series_key: 'sekolah:005:' + year + ':-', sequence_number: 137,
        number_full: '005/137/101.6.22.6/' + year, submitted_at: isoHoursAgo(2),
        form_data: { activity: 'Gelar Karya P5 dan Unjuk Kreativitas Siswa', alat_dipinjam: '11 set tenda UMKM', sifat: 'penting' },
        history: [histAt('diajukan', DEMO_USERS.guru.full_name, 'Nomor terkunci: 005/137/101.6.22.6/' + year, isoHoursAgo(2))]
      }),
      mk({
        id: 'demo-surat-revisi', template_slug: 'permohonan-dispensasi',
        recipient_name: 'Bapak Kepala SMP Negeri 1 Bancar', subject: 'Permohonan Dispensasi',
        applicant_role: 'Panitia Istigotsah', status: 'perlu_revisi',
        series_key: 'sekolah:005:' + year + ':-', sequence_number: 136,
        number_full: '005/136/101.6.22.6/' + year, submitted_at: isoDaysFromNow(-1, 8),
        form_data: { activity: 'Istigotsah menjelang ujian kelas XII', nama_dispensasi: 'Guru pendamping kegiatan', sifat: 'penting' },
        reviews: [{ action: 'minta_revisi', reviewer_name: DEMO_USERS.staff_tu.full_name, note: 'Tanggal kegiatan belum sesuai jadwal sekolah, mohon diperbaiki.', created_at: isoDaysFromNow(-1, 10) }],
        history: [hist('diajukan', DEMO_USERS.guru.full_name, 'Nomor terkunci: 005/136/101.6.22.6/' + year, -1),
                  hist('perlu_revisi', DEMO_USERS.staff_tu.full_name, 'Tanggal kegiatan belum sesuai jadwal sekolah, mohon diperbaiki.', -1)]
      }),
      mk({
        id: 'demo-surat-draft', template_slug: 'ucapan-terima-kasih',
        recipient_name: 'Bapak Kepala SMP Negeri 2 Semanding', subject: 'Ucapan Terima Kasih',
        applicant_role: 'Panitia Pelepasan Kelas XII', status: 'draft',
        form_data: { activity: 'Pelepasan dan Apresiasi Kelas XII', dukungan: 'dukungan sarana kegiatan', sifat: 'biasa' }
      }),
      mk({
        id: 'demo-surat-guru-lain', template_slug: 'rekomendasi-lomba', classification_code: '400.3',
        created_by: 'demo-guru-2', creator_name: 'Budi Santoso, S.Pd.', creator_phone: '080012345681',
        applicant_role: 'Pembina Ekstrakurikuler', recipient_name: 'Panitia Lomba Debat Kabupaten Tuban',
        subject: 'Surat Rekomendasi Lomba Debat', status: 'diajukan',
        series_key: 'sekolah:400.3:' + year + ':-', sequence_number: 78,
        number_full: '400.3/078/101.6.22.6/' + year, submitted_at: isoHoursAgo(3),
        form_data: { activity: 'Lomba Debat Bahasa Indonesia tingkat kabupaten', nama_lomba: 'Lomba Debat Bahasa Indonesia', sifat: 'penting' },
        participants: [
          { full_name: 'Siswa Contoh Satu', class_or_position: 'XI-1', organization_role: 'Peserta' },
          { full_name: 'Siswa Contoh Dua', class_or_position: 'XI-2', organization_role: 'Peserta' }
        ],
        history: [histAt('diajukan', 'Budi Santoso, S.Pd.', 'Nomor terkunci: 400.3/078/101.6.22.6/' + year, isoHoursAgo(3))]
      }),
      mk({
        id: 'demo-surat-dwp', unit_slug: 'dwp', template_slug: 'pernyataan-anggota-dwp', classification_code: '',
        created_by: 'demo-guru-3', creator_name: 'Sari Wulandari', creator_phone: '080012345682',
        applicant_role: 'Ketua DWP', recipient_name: 'Panitia Lomba Paduan Suara DWP',
        subject: 'Surat Pernyataan Anggota DWP', status: 'disetujui_tu',
        series_key: 'dwp:-:' + year + ':-', sequence_number: 12,
        number_full: '012/DWP.SMAN1BANCAR/' + year, submitted_at: isoDaysFromNow(-2, 8),
        form_data: { activity: 'Lomba Paduan Suara DWP', keperluan: 'kelengkapan administrasi lomba', sifat: 'penting' },
        participants: [
          { full_name: 'Anggota Contoh Satu', class_or_position: '', organization_role: 'Anggota' },
          { full_name: 'Anggota Contoh Dua', class_or_position: '', organization_role: 'Bendahara' },
          { full_name: 'Anggota Contoh Tiga', class_or_position: '', organization_role: 'Anggota' }
        ],
        history: [hist('diajukan', 'Sari Wulandari', 'Nomor terkunci: 012/DWP.SMAN1BANCAR/' + year, -2),
                  hist('disetujui_tu', DEMO_USERS.staff_tu.full_name, 'Isi dan lampiran sudah sesuai.', -2)]
      }),
      mk({
        id: 'demo-surat-osis', unit_slug: 'osis', template_slug: 'permohonan-pemateri', classification_code: '',
        activity_code: 'LDK-OSIS', created_by: 'demo-guru-4', creator_name: 'Bagas Contoh',
        creator_phone: '080012345683', applicant_role: 'Ketua OSIS',
        recipient_name: 'Bapak Narasumber Contoh', subject: 'Permohonan Pemateri LDKS OSIS',
        status: 'terbit', series_key: 'osis:LDK-OSIS:' + year + ':-', sequence_number: 2,
        number_full: '002/LDK-OSIS/OSIS.SMAN1BANCAR/' + roman(new Date().getMonth() + 1) + '/' + year,
        submitted_at: isoDaysFromNow(-4, 8),
        form_data: { activity: 'Latihan Dasar Kepemimpinan Siswa (LDKS)', materi: 'kepemimpinan dan organisasi siswa', sifat: 'penting' },
        history: [hist('diajukan', 'Bagas Contoh', 'Nomor terkunci.', -4),
                  hist('disetujui_tu', DEMO_USERS.staff_tu.full_name, '', -4),
                  hist('terbit', DEMO_USERS.staff_tu.full_name, 'Sudah ditandatangani.', -3)]
      }),
      mk({
        id: 'demo-surat-batal', template_slug: 'undangan-kegiatan',
        recipient_name: 'Bapak/Ibu Wali Murid Kelas X', subject: 'Undangan Sosialisasi Program Sekolah',
        applicant_role: 'Panitia Sosialisasi', status: 'batal',
        series_key: 'sekolah:005:' + year + ':-', sequence_number: 135,
        number_full: '005/135/101.6.22.6/' + year, submitted_at: isoDaysFromNow(-3, 8),
        cancel_reason: 'Kegiatan ditunda, undangan diterbitkan ulang dengan jadwal baru.',
        form_data: { activity: 'Sosialisasi program sekolah', keterangan: ['hadir tepat waktu'], sifat: 'penting' },
        history: [hist('diajukan', DEMO_USERS.guru.full_name, 'Nomor terkunci: 005/135/101.6.22.6/' + year, -3),
                  hist('batal', DEMO_USERS.staff_tu.full_name, 'Kegiatan ditunda, undangan diterbitkan ulang dengan jadwal baru.', -3)]
      })
    ];
  }

  function seedIncoming() {
    const year = new Date().getFullYear();
    const mk = (o) => Object.assign({
      id: 'masuk-' + Math.random().toString(36).slice(2, 9),
      agenda_number: 1, agenda_year: year, incoming_number: '001/' + year,
      received_date: dateOnly(0), letter_date: dateOnly(-2),
      origin_number: '', sender: '', subject: '', sifat: 'biasa',
      addressed_to: 'Kepala SMA Negeri 1 Bancar', disposition_note: '',
      status: 'baru', storage_path: null, scan_name: '', scan_mime: '', scan_data: null,
      recorded_by: 'demo-staff', recorded_by_name: DEMO_USERS.staff_tu.full_name,
      created_at: isoDaysFromNow(0, 9), updated_at: isoDaysFromNow(0, 9)
    }, o);
    return [
      mk({
        id: 'demo-masuk-1', agenda_number: 3, incoming_number: '003/' + year,
        received_date: dateOnly(0), letter_date: dateOnly(-1),
        origin_number: '421.3/118/' + year, sender: 'Dinas Pendidikan Provinsi Jawa Timur',
        subject: 'Undangan rapat koordinasi kepala sekolah', sifat: 'penting',
        addressed_to: 'Kepala SMA Negeri 1 Bancar', status: 'baru'
      }),
      mk({
        id: 'demo-masuk-2', agenda_number: 2, incoming_number: '002/' + year,
        received_date: dateOnly(-2), letter_date: dateOnly(-4),
        origin_number: '005/214/' + year, sender: 'Kecamatan Bancar',
        subject: 'Permohonan data kegiatan sekolah', sifat: 'biasa',
        addressed_to: 'Waka Kesiswaan',
        disposition_note: 'Mohon disiapkan datanya, diteruskan ke Waka Kesiswaan.',
        status: 'didisposisikan'
      }),
      mk({
        id: 'demo-masuk-3', agenda_number: 1, incoming_number: '001/' + year,
        received_date: dateOnly(-6), letter_date: dateOnly(-8),
        origin_number: '800/97/' + year, sender: 'Cabang Dinas Pendidikan Wilayah Bojonegoro - Tuban',
        subject: 'Pemberitahuan jadwal supervisi', sifat: 'segera',
        addressed_to: 'Kepala SMA Negeri 1 Bancar',
        disposition_note: 'Sudah dibaca dan dijadwalkan.', status: 'selesai'
      })
    ];
  }

  function roman(month) {
    return ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][month - 1];
  }

  function seedCounters(letters) {
    const counters = {};
    letters.forEach((l) => {
      if (l.series_key && l.sequence_number) {
        counters[l.series_key] = Math.max(counters[l.series_key] || 0, l.sequence_number);
      }
    });
    return counters;
  }

  window.TU_DATA = { STATUS, INCOMING_STATUS, SIFAT, ROLES, UNITS, CODES, SIGNATORIES, TEMPLATES, DEMO_USERS, seedUsers, seedLetters, seedIncoming, seedCounters, roman };
})();
