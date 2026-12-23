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
        address: 'Jalan Desa Bancar-Ngampelrejo, Bancar, Tuban 62354',
        contact: 'Telepon (0356) 4161711 · Pos-el: sman1.bancar@yahoo.co.id · Laman: https://sman1bancar.sch.id/'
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
    { id: 'kode-40038', unit_slug: 'sekolah', code: '400.3.8', label: 'Pemberitahuan kegiatan internal' }
  ];

  const SIGNATORIES = [
    { id: 'ttd-kepsek', unit_slug: 'sekolah', position_label: 'Kepala SMA Negeri 1 Bancar', person_name: '', nip: '', rank_label: '', rank_grade: '', is_active: true, signature_path: null, signature_width: 150, sort_order: 1 },
    { id: 'ttd-ketua-dwp', unit_slug: 'dwp', position_label: 'Ketua DWP SMA Negeri 1 Bancar', person_name: '', nip: '', rank_label: '', rank_grade: '', is_active: true, signature_path: null, signature_width: 150, sort_order: 1 },
    { id: 'ttd-pembina-osis', unit_slug: 'osis', position_label: 'Pembina OSIS', person_name: '', nip: '', rank_label: '', rank_grade: '', is_active: true, signature_path: null, signature_width: 150, sort_order: 1 },
    { id: 'ttd-ketua-osis', unit_slug: 'osis', position_label: 'Ketua OSIS', person_name: '', nip: '', rank_label: '', rank_grade: '', is_active: true, signature_path: null, signature_width: 150, sort_order: 2 }
  ];

  /* Template 12 sesuai PRD (termasuk pemberitahuan internal dari contoh TU 2026). units: unit yang boleh memakai template. */
  const TEMPLATES = [
    { slug: 'permohonan-peminjaman', name: 'Permohonan Peminjaman Alat/Tempat', units: ['sekolah'], code: '005', requires_participants: false, extra_label: 'Alat/tempat yang dipinjam', description: 'Memohon peminjaman alat atau izin pemakaian tempat untuk kegiatan.' },
    { slug: 'permohonan-dispensasi', name: 'Permohonan Dispensasi', units: ['sekolah'], code: '005', requires_participants: false, extra_label: 'Nama yang dimohonkan dispensasi', description: 'Memohon izin/dispensasi kehadiran guru atau siswa.' },
    { slug: 'undangan-kegiatan', name: 'Undangan Kegiatan', units: ['sekolah', 'dwp'], code: '005', requires_participants: false, extra_label: 'Dasar undangan', description: 'Mengundang penerima menghadiri kegiatan.' },
    { slug: 'surat-tugas', name: 'Surat Tugas', units: ['sekolah', 'dwp'], code: '005', requires_participants: true, extra_label: 'Tugas yang diberikan', description: 'Menugaskan guru/siswa mengikuti kegiatan, dengan lampiran petugas.' },
    { slug: 'keterangan-guru-aktif', name: 'Surat Keterangan Guru Aktif', units: ['sekolah'], code: '420', requires_participants: false, extra_label: 'Mata pelajaran dan tanggal mulai aktif', description: 'Menerangkan guru aktif mengajar di sekolah.', titled: true },
    { slug: 'keterangan-kelakuan-baik', name: 'Surat Keterangan Kelakuan Baik', units: ['sekolah'], code: '420', requires_participants: false, extra_label: 'Keperluan surat', description: 'Menerangkan kelakuan baik siswa.', titled: true },
    { slug: 'rekomendasi-lomba', name: 'Surat Rekomendasi Lomba/Kegiatan', units: ['sekolah'], code: '400.3', requires_participants: true, extra_label: 'Nama lomba/kegiatan', description: 'Memberikan rekomendasi siswa mengikuti lomba atau kegiatan.', titled: true },
    { slug: 'pernyataan-anggota-dwp', name: 'Surat Pernyataan Anggota DWP', units: ['dwp'], code: '', requires_participants: true, extra_label: 'Keperluan pernyataan', description: 'Menyatakan daftar nama adalah anggota DWP, dengan lampiran peserta.', titled: true },
    { slug: 'ucapan-terima-kasih', name: 'Ucapan Terima Kasih', units: ['sekolah'], code: '005', requires_participants: false, extra_label: 'Dukungan yang diberikan', description: 'Mengucapkan terima kasih atas dukungan kegiatan.' },
    { slug: 'permohonan-pemateri', name: 'Permohonan Pemateri/Narasumber', units: ['osis', 'sekolah'], code: '005', requires_participants: false, extra_label: 'Materi yang dimohonkan', description: 'Memohon kesediaan menjadi pemateri kegiatan.' },
    { slug: 'pemberitahuan-kegiatan-internal', name: 'Pemberitahuan Kegiatan Internal', units: ['sekolah'], code: '400.3.8', requires_participants: false, extra_label: 'Keterangan (ketentuan kehadiran/pakaian)', description: 'Memberitahukan rapat dinas, upacara hari besar, purna siswa, dan kegiatan internal kepada Dewan Guru dan Staf TAS.' },
    { slug: 'surat-umum', name: 'Surat Umum Terstruktur', units: ['sekolah', 'dwp', 'osis'], code: '005', requires_participants: false, extra_label: 'Isi utama surat', description: 'Surat umum dengan pembuka, isi utama, dan penutup terstruktur.' }
  ];

  const DEMO_USERS = {
    guru: { id: 'demo-guru', full_name: 'Rina Anggraini, S.Pd.', role: 'guru', phone: '080012345678' },
    staff_tu: { id: 'demo-staff', full_name: 'Dewi Lestari', role: 'staff_tu', phone: '080012345679' },
    admin_tu: { id: 'demo-admin', full_name: 'Admin TU SMANCAR', role: 'admin_tu', phone: '080012345680' }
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
      history: [], reviews: [], files: [], cancel_reason: null,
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
        form_data: { activity: 'Gelar Karya P5 dan Unjuk Kreativitas Siswa', extra: '11 set tenda UMKM' },
        history: [histAt('diajukan', DEMO_USERS.guru.full_name, 'Nomor terkunci: 005/137/101.6.22.6/' + year, isoHoursAgo(2))]
      }),
      mk({
        id: 'demo-surat-revisi', template_slug: 'permohonan-dispensasi',
        recipient_name: 'Bapak Kepala SMP Negeri 1 Bancar', subject: 'Permohonan Dispensasi',
        applicant_role: 'Panitia Istigotsah', status: 'perlu_revisi',
        series_key: 'sekolah:005:' + year + ':-', sequence_number: 136,
        number_full: '005/136/101.6.22.6/' + year, submitted_at: isoDaysFromNow(-1, 8),
        form_data: { activity: 'Istigotsah menjelang ujian kelas XII', extra: 'Guru pendamping kegiatan' },
        reviews: [{ action: 'minta_revisi', reviewer_name: DEMO_USERS.staff_tu.full_name, note: 'Tanggal kegiatan belum sesuai jadwal sekolah, mohon diperbaiki.', created_at: isoDaysFromNow(-1, 10) }],
        history: [hist('diajukan', DEMO_USERS.guru.full_name, 'Nomor terkunci: 005/136/101.6.22.6/' + year, -1),
                  hist('perlu_revisi', DEMO_USERS.staff_tu.full_name, 'Tanggal kegiatan belum sesuai jadwal sekolah, mohon diperbaiki.', -1)]
      }),
      mk({
        id: 'demo-surat-draft', template_slug: 'ucapan-terima-kasih',
        recipient_name: 'Bapak Kepala SMP Negeri 2 Semanding', subject: 'Ucapan Terima Kasih',
        applicant_role: 'Panitia Pelepasan Kelas XII', status: 'draft',
        form_data: { activity: 'Pelepasan dan Apresiasi Kelas XII', extra: 'Dukungan sarana kegiatan' }
      }),
      mk({
        id: 'demo-surat-guru-lain', template_slug: 'rekomendasi-lomba', classification_code: '400.3',
        created_by: 'demo-guru-2', creator_name: 'Budi Santoso, S.Pd.', creator_phone: '080012345681',
        applicant_role: 'Pembina Ekstrakurikuler', recipient_name: 'Panitia Lomba Debat Kabupaten Tuban',
        subject: 'Surat Rekomendasi Lomba Debat', status: 'diajukan',
        series_key: 'sekolah:400.3:' + year + ':-', sequence_number: 78,
        number_full: '400.3/078/101.6.22.6/' + year, submitted_at: isoHoursAgo(3),
        form_data: { activity: 'Lomba Debat Bahasa Indonesia tingkat kabupaten', extra: 'Lomba Debat Bahasa Indonesia' },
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
        form_data: { activity: 'Lomba Paduan Suara DWP', extra: 'Kelengkapan administrasi lomba' },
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
        form_data: { activity: 'Latihan Dasar Kepemimpinan Siswa (LDKS)', extra: 'Kepemimpinan dan organisasi siswa' },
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
        form_data: { activity: 'Sosialisasi program sekolah', extra: 'Program kerja tahun ajaran berjalan' },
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

  window.TU_DATA = { STATUS, INCOMING_STATUS, SIFAT, ROLES, UNITS, CODES, SIGNATORIES, TEMPLATES, DEMO_USERS, seedLetters, seedIncoming, seedCounters, roman };
})();
