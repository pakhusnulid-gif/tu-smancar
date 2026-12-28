/* Pembentukan isi surat, pratinjau A4, pesan WhatsApp formal, dan DOCX. */
(function () {
  'use strict';
  const D = window.TU_DATA;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* NIP disimpan tanpa awalan "NIP" agar tampil tidak dobel. */
  function cleanNip(raw) {
    return String(raw == null ? '' : raw).trim().replace(/^nip\.?\s*/i, '').trim();
  }
  function rankOf(s) { return (s && (s.rank_grade || s.rank_label)) || ''; }

  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli',
    'Agustus', 'September', 'Oktober', 'November', 'Desember'];

  function fmtDate(iso) {
    if (!iso) return '-';
    const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso);
    if (isNaN(d)) return '-';
    return HARI[d.getDay()] + ', ' + d.getDate() + ' ' + BULAN[d.getMonth()] + ' ' + d.getFullYear();
  }
  function fmtDateShort(iso) {
    if (!iso) return '-';
    const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso);
    if (isNaN(d)) return '-';
    return d.getDate() + ' ' + BULAN[d.getMonth()] + ' ' + d.getFullYear();
  }
  function fmtTime(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (isNaN(d)) return '-';
    return 'Pukul ' + String(d.getHours()).padStart(2, '0') + '.'
      + String(d.getMinutes()).padStart(2, '0') + ' WIB';
  }

  /* Penanda baku yang dapat disisipkan Admin ke redaksi template,
   * di luar penanda field khusus template itu sendiri. */
  const STANDARD_PLACEHOLDERS = [
    { key: 'penerima', label: 'Penerima surat' },
    { key: 'perihal', label: 'Perihal/Hal' },
    { key: 'nama_kegiatan', label: 'Nama kegiatan' },
    { key: 'hari_tanggal', label: 'Hari, tanggal kegiatan' },
    { key: 'tanggal_kegiatan', label: 'Tanggal kegiatan' },
    { key: 'waktu', label: 'Waktu kegiatan' },
    { key: 'tempat', label: 'Tempat kegiatan' },
    { key: 'keterangan', label: 'Keterangan (daftar)' },
    { key: 'nama_pengaju', label: 'Nama pengaju' },
    { key: 'peran_pengaju', label: 'Peran pengaju' },
    { key: 'tanggal_surat', label: 'Tanggal surat' },
    { key: 'nomor_surat', label: 'Nomor surat' },
    { key: 'unit', label: 'Unit penerbit' },
    { key: 'nama_penandatangan', label: 'Nama penandatangan utama' },
    { key: 'nip_penandatangan', label: 'NIP penandatangan utama' },
    { key: 'pangkat_penandatangan', label: 'Pangkat/golongan penandatangan utama' },
    { key: 'jabatan_penandatangan', label: 'Jabatan penandatangan utama' }
  ];

  function keteranganList(letter) {
    const f = letter.form_data || {};
    let raw = f.keterangan;
    if (raw == null && letter.template_slug === 'pemberitahuan-kegiatan-internal') raw = f.extra;
    if (Array.isArray(raw)) return raw.map((x) => String(x).trim()).filter(Boolean);
    if (typeof raw === 'string') {
      return raw.split(/\n|;/).map((x) => x.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean);
    }
    return [];
  }

  function fieldValueText(letter, field) {
    const f = letter.form_data || {};
    let v = f[field.key];
    if (v == null && f.extra != null && field.key !== 'keterangan') v = f.extra;
    if (v == null) return '';
    if (field.type === 'list') {
      const items = Array.isArray(v) ? v : String(v).split(/\n|;/);
      return items.map((x) => String(x).trim()).filter(Boolean).join('; ');
    }
    if (field.type === 'date' && v) return fmtDateShort(v);
    return String(v);
  }

  function placeholderValues(letter, template, store) {
    const f = letter.form_data || {};
    const unit = store && store.unitBySlug ? store.unitBySlug(letter.unit_slug) : null;
    const signatory = store && store.signatoriesOf
      ? (store.signatoriesOf(letter.unit_slug) || [])[0] : null;
    const values = {
      penerima: letter.recipient_name || '',
      perihal: letter.subject || '',
      nama_kegiatan: f.activity || letter.subject || '',
      hari_tanggal: letter.event_start ? fmtDate(letter.event_start) : '',
      tanggal_kegiatan: letter.event_start ? fmtDateShort(letter.event_start) : '',
      waktu: letter.event_start
        ? fmtTime(letter.event_start).replace('Pukul ', '')
          + (letter.event_end ? ' s.d. ' + fmtTime(letter.event_end).replace('Pukul ', '') : ' s.d. selesai')
        : '',
      tempat: letter.location || '',
      keterangan: keteranganList(letter).join('; '),
      nama_pengaju: letter.creator_name || '',
      peran_pengaju: letter.applicant_role || '',
      tanggal_surat: fmtDateShort(letter.letter_date),
      nomor_surat: letter.number_full || '',
      unit: unit ? unit.name : (letter.unit_slug || ''),
      nama_penandatangan: signatory ? (signatory.person_name || '') : '',
      nip_penandatangan: signatory ? cleanNip(signatory.nip) : '',
      pangkat_penandatangan: signatory ? rankOf(signatory) : '',
      jabatan_penandatangan: signatory ? (signatory.position_label || '') : ''
    };
    ((template && template.fields) || []).forEach((field) => {
      values[field.key] = fieldValueText(letter, field);
    });
    return values;
  }

  function fillPlaceholders(text, values) {
    return String(text || '').replace(/\{([a-z0-9_]+)\}/gi, (m, key) => {
      const k = key.toLowerCase();
      return Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m;
    });
  }

  function findPlaceholders(text) {
    const found = [];
    String(text || '').replace(/\{([a-z0-9_]+)\}/gi, (m, key) => {
      found.push(key.toLowerCase());
      return m;
    });
    return found;
  }

  /* Penanda yang tidak dikenal template: bukan penanda baku dan bukan
   * field khusus template. Dipakai editor untuk menolak simpan. */
  function unknownPlaceholders(template) {
    const known = new Set(STANDARD_PLACEHOLDERS.map((x) => x.key));
    ((template && template.fields) || []).forEach((f) => known.add(f.key));
    const texts = [template && template.opening, template && template.body,
      template && template.closing].join('\n');
    return Array.from(new Set(findPlaceholders(texts).filter((k) => !known.has(k))));
  }

  function splitParagraphs(body) {
    return String(body || '').replace(/\\r\\n|\\n|\\r/g, '\n')
      .split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  }

  function escapeRegExp(text) {
    return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function isSPPDTemplate(letter, template, body) {
    const slug = (template && template.slug) || (letter && letter.template_slug) || '';
    const name = [
      template && template.name,
      body && body.template_name,
      letter && letter.subject
    ].filter(Boolean).join(' ');
    return slug === 'surat-perjalanan-dinas'
      || /surat\s+(?:perintah\s+)?perjalanan\s+dinas\s*\(\s*sppd?\s*\)/i.test(name)
      || /\bSPPD\b/.test(name);
  }

  /* Baris database lama dapat menyimpan redaksi formulir sebagai satu
   * paragraf rapat (spasi, CR saja, atau literal \n), dan meta_style
   * dapat tertinggal di judul/standar. Urutan label resmi dipakai untuk
   * merekonstruksi baris tampil tanpa mengubah redaksi tersimpan atau
   * membuang kalimat tambahan Admin di antara label yang dikenal. */
  function reconstructOrderedMarkers(text, markers) {
    const source = String(text || '').replace(/\\r\\n|\\n|\\r/g, '\n');
    const found = [];
    let cursor = 0;
    markers.forEach((marker) => {
      const label = typeof marker === 'string' ? marker : marker.label;
      const colon = typeof marker === 'string' || marker.colon !== false;
      const pattern = new RegExp(escapeRegExp(label).replace(/\s+/g, '\\s+')
        + (colon ? '\\s*:' : '(?=\\s|$)'), 'i');
      const match = pattern.exec(source.slice(cursor));
      if (!match) return;
      found.push({
        start: cursor + match.index,
        paragraph: !!(marker && marker.paragraph)
      });
      cursor += match.index + match[0].length;
    });
    if (found.length < Math.min(4, markers.length)) return source;
    const lines = source.split('\n').filter((x) => x.trim()).length;
    if (lines >= found.length) return source;
    let out = source.slice(0, found[0].start).trim();
    found.forEach((item, i) => {
      const end = i + 1 < found.length ? found[i + 1].start : source.length;
      const segment = source.slice(item.start, end).trim();
      if (!segment) return;
      out += (out ? (item.paragraph ? '\n\n' : '\n') : '') + segment;
    });
    return out;
  }

  const SPPD_MARKERS = [
    '1. Kuasa Pengguna Anggaran',
    '2. Nama/NIP Pegawai yang melaksanakan Perjalanan Dinas',
    '3. Pangkat dan Golongan',
    'Jabatan/Instansi',
    'Tingkat Biaya Perjalanan Dinas',
    '4. Maksud Perjalanan Dinas',
    '5. Alat Angkutan yang dipergunakan',
    '6. Tempat berangkat',
    'Tempat tujuan',
    '7. Lamanya Perjalanan Dinas',
    'Tanggal Berangkat',
    'Tanggal Harus Kembali/Tiba di Tempat',
    '8. Pengikut',
    { label: '9. Pembebanan Anggaran', colon: false },
    'Instansi',
    'Akun',
    '10. Keterangan lain-lain',
    { label: 'Dikeluarkan di', paragraph: true },
    'Tanggal',
    'Kuasa Pengguna Anggaran',
    { label: 'Pengesahan berangkat/tiba', paragraph: true },
    { label: 'Catatan lain-lain dan perhatian', paragraph: true }
  ];

  const IDENTITY_MARKERS = {
    'lolos-butuh-menerima-pns': [
      'Nama', 'NIP', 'Pangkat/Gol. Ruang', 'Jabatan', 'Unit Kerja',
      { label: 'dengan ini menyatakan tidak keberatan untuk menerima Pegawai Negeri Sipil yang tersebut di bawah ini', paragraph: true },
      'Nama', 'NIP', 'Pangkat/Gol. Ruang', 'Jabatan', 'Unit Kerja',
      { label: 'Untuk mutasi ke SMA Negeri 1 Bancar Tuban dengan alasan', paragraph: true }
    ],
    'lolos-butuh-melepas-pns': [
      'Nama', 'NIP', 'Pangkat/Gol. Ruang', 'Jabatan', 'Unit Kerja',
      { label: 'Dengan ini menyatakan tidak keberatan untuk melepas Pegawai Negeri Sipil (PNS) yang tersebut di bawah ini', paragraph: true },
      'Nama', 'NIP', 'Pangkat/Gol. Ruang', 'Jabatan', 'Unit Kerja',
      { label: 'Untuk mutasi penempatan ke', paragraph: true, colon: false }
    ],
    'keterangan-penelitian': [
      'Nama', 'NIP', 'Pangkat, Gol./Ruang', 'Jabatan', 'Unit Kerja',
      { label: 'Menerangkan dengan sesungguhnya bahwa', paragraph: true },
      'Nama', 'Tempat dan Tanggal Lahir', 'Jenis Kelamin', 'Nama Universitas',
      'Fakultas/Prodi', 'NIM/Angkatan', 'Alamat',
      { label: 'bahwa yang bersangkutan tersebut di atas', paragraph: true, colon: false }
    ],
    'pernyataan-menerima-siswa-pindah': [
      'Nama', 'NIP', 'Pangkat/Gol. Ruang', 'Jabatan', 'Unit Kerja',
      { label: 'dengan ini menyatakan tidak keberatan menerima kepindahan dari', paragraph: true },
      'Nama Siswa', 'Tempat/Tanggal Lahir', 'Kelas', 'Jenis Kelamin',
      'Asal Sekolah', 'Alamat Rumah', 'Alasan Pindah/Mutasi',
      { label: 'sebagai siswa di SMA Negeri 1 Bancar Tuban', paragraph: true, colon: false }
    ],
    'laporan-perjalanan-dinas': [
      'DASAR', 'Nomor', 'MAKSUD DAN TUJUAN', 'WAKTU PERJALANAN',
      'NAMA PETUGAS', 'DAERAH TUJUAN/PERTEMUAN',
      'PETUNJUK/ARAHAN YANG DIBERIKAN', 'TUJUAN', 'SARAN/TINDAKAN', 'LAIN-LAIN'
    ]
  };

  function normalizeRenderedBody(letter, template, body) {
    if (!body || !Array.isArray(body.paras)) return body;
    const out = Object.assign({}, body, { paras: body.paras.slice() });
    const slug = (template && template.slug) || (letter && letter.template_slug) || '';
    if (isSPPDTemplate(letter, template, body)) {
      out.meta_style = 'spd';
      out.signatory_mode = 'none';
      out.titled = true;
      out.show_detail_table = false;
      out.template_name = 'Surat Perintah Perjalanan Dinas (SPPD)';
      out.paras = splitParagraphs(reconstructOrderedMarkers(
        out.paras.join('\n\n'), SPPD_MARKERS));
      return out;
    }
    const markers = IDENTITY_MARKERS[slug];
    if (markers) {
      out.meta_style = 'judul';
      out.titled = true;
      out.show_detail_table = false;
      out.paras = splitParagraphs(reconstructOrderedMarkers(
        out.paras.join('\n\n'), markers));
    }
    return out;
  }

  /* Redaksi hasil jadi dari template + isian surat. */
  function renderTemplateBody(letter, template, store) {
    const values = placeholderValues(letter, template, store);
    return {
      opening: fillPlaceholders(template.opening || '', values).trim(),
      paras: splitParagraphs(template.body).map((p) => fillPlaceholders(p, values).trim()
        .replace(/^([a-z])/, (m) => m.toUpperCase())),
      closing: fillPlaceholders(template.closing || '', values).trim() || null,
      show_detail_table: template.show_detail_table !== false,
      meta_label: template.meta_label || 'Perihal',
      meta_style: template.meta_style || (template.titled ? 'judul' : 'standar'),
      signatory_mode: template.signatory_mode || 'unit',
      titled: !!template.titled,
      template_name: template.name || '',
      sifat: (letter.form_data && letter.form_data.sifat) || template.sifat || 'penting',
      keterangan: keteranganList(letter),
      list_rows: ((template.fields || []).filter((f) => f.type === 'list' && f.key !== 'keterangan')
        .map((f) => {
          const v = (letter.form_data || {})[f.key];
          const items = Array.isArray(v) ? v : String(v || '').split(/\n|;/);
          return {
            label: f.label,
            items: items.map((x) => String(x).trim()).filter(Boolean)
          };
        }).filter((r) => r.items.length)),
      activity: (letter.form_data || {}).activity || letter.subject || ''
    };
  }

  /* Snapshot redaksi dibekukan saat surat diajukan; mengubah template
   * sesudahnya tidak mengubah surat yang sudah diajukan/terbit. */
  function makeSnapshot(letter, template, store) {
    return JSON.stringify(renderTemplateBody(letter, template, store));
  }
  function parseSnapshot(letter) {
    const raw = letter && letter.body_snapshot;
    if (!raw) return null;
    if (typeof raw === 'object') return raw;
    try {
      const parsed = JSON.parse(raw);
      return parsed && Array.isArray(parsed.paras) ? parsed : null;
    } catch (e) { return null; }
  }

  /* Cadangan surat lama tanpa snapshot dan template tanpa redaksi:
   * redaksi generik dari field lama, bukan cabang per slug. */
  function legacyBody(letter, template) {
    const f = letter.form_data || {};
    const activity = f.activity || letter.subject || 'kegiatan sekolah';
    return {
      opening: 'Dengan hormat,',
      paras: [
        'Sehubungan dengan kegiatan ' + activity + ', kami menyampaikan surat ini kepada Bapak/Ibu.',
        f.extra || 'Demikian surat ini kami sampaikan untuk menjadi perhatian.'
      ],
      closing: 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.',
      show_detail_table: true,
      meta_label: 'Perihal',
      meta_style: (template && template.meta_style) || 'standar',
      signatory_mode: (template && template.signatory_mode) || 'unit',
      titled: !!(template && template.titled),
      template_name: (template && template.name) || '',
      sifat: f.sifat || 'penting',
      keterangan: keteranganList(letter),
      activity
    };
  }

  /* Sumber redaksi surat: snapshot untuk surat yang sudah diajukan,
   * template terbaru untuk draft (dan pratinjau wizard yang memaksa
   * memakai template agar revisi isian langsung terlihat). */
  function bodyParagraphs(letter, template, store, forceTemplate) {
    const tpl = template || {};
    let body;
    if (!forceTemplate && letter.status && letter.status !== 'draft') {
      const snap = parseSnapshot(letter);
      if (snap) body = snap;
    }
    if (!body) body = tpl.body ? renderTemplateBody(letter, tpl, store) : legacyBody(letter, tpl);
    return normalizeRenderedBody(letter, tpl, body);
  }

  function multilineHTML(text) {
    return esc(text || '').split('\n').join('<br>');
  }

  /* Paragraf identitas berbentuk "Label : nilai" beberapa baris
   * dirender sebagai tabel rapi seperti template Admin TU. Paragraf
   * lain tetap paragraf biasa dengan baris baru dipertahankan. */
  /* Pecah satu baris "Label : nilai". Label boleh panjang seperti
   * "Nama/NIP Pegawai yang melaksanakan Perjalanan Dinas"; kalimat
   * penjelasan panjang (catatan SPPD) bukan label. */
  function parseLabelLine(line) {
    const at = String(line || '').indexOf(':');
    if (at < 2) return null;
    const label = line.slice(0, at).trim();
    if (label.length > 92 || /[.!?]$/.test(label)) return null;
    return { label, value: line.slice(at + 1).trim() };
  }

  /* Struktur paragraf untuk render HTML dan DOCX yang sama:
   * - SPPD bernomor 1-10 menjadi tabel formulir resmi;
   * - rangkaian Label : nilai menjadi tabel identitas sejajar,
   *   walaupun didahului/diakhiri kalimat pengantar;
   * - baris lanjutan nilai (mis. alasan siswa pindah) tetap
   *   menempel pada nilai terakhir. */
  function paragraphBlocks(text, metaStyle) {
    const lines = String(text || '').replace(/\\r\\n|\\n|\\r/g, '\n')
      .split('\n').map((x) => x.trim()).filter(Boolean);
    if (!lines.length) return [];
    if (metaStyle === 'spd' && /^1\.\s/.test(lines[0])) {
      const rows = [];
      let current = null;
      lines.forEach((line) => {
        const numbered = line.match(/^(\d+)\.\s*(.*)$/);
        if (numbered) {
          current = { number: numbered[1] + '.', entries: [] };
          rows.push(current);
          const parsed = parseLabelLine(numbered[2]);
          current.entries.push(parsed
            ? { label: parsed.label, value: parsed.value, sub: false }
            : { label: numbered[2].trim(), value: '', sub: false });
          return;
        }
        const parsed = parseLabelLine(line);
        if (current && parsed) {
          current.entries.push({ label: parsed.label, value: parsed.value, sub: true });
        } else if (current && current.entries.length) {
          const last = current.entries[current.entries.length - 1];
          last.value = (last.value ? last.value + '\n' : '') + line;
        }
      });
      return [{ type: 'spd', rows }];
    }
    const blocks = [];
    let identity = null;
    const flushIdentity = () => {
      if (identity && identity.length) blocks.push({ type: 'identity', rows: identity });
      identity = null;
    };
    lines.forEach((line) => {
      const parsed = parseLabelLine(line);
      if (parsed && !parsed.value
        && /^(Yang bertanda tangan|Menerangkan dengan|Dengan ini menyatakan)/i.test(parsed.label)) {
        flushIdentity();
        blocks.push({ type: 'p', text: line });
        return;
      }
      if (parsed) {
        if (!identity) identity = [];
        identity.push(parsed);
        return;
      }
      if (identity && identity.length && /^[-•]/.test(line)) {
        const last = identity[identity.length - 1];
        last.value = (last.value ? last.value + '\n' : '') + line;
        return;
      }
      flushIdentity();
      blocks.push({ type: 'p', text: line });
    });
    flushIdentity();
    /* Satu baris label saja bukan blok identitas, kecuali judul
     * pengesahan SPPD yang nilainya menyusul di baris berikutnya. */
    return blocks.map((block) => {
      if (block.type === 'identity' && block.rows.length === 1
        && !/^Pengesahan/i.test(block.rows[0].label)) {
        return { type: 'p', text: block.rows[0].label + ' : ' + block.rows[0].value };
      }
      return block;
    });
  }

  function paragraphHTML(text, metaStyle) {
    return paragraphBlocks(text, metaStyle).map((block) => {
      if (block.type === 'spd') {
        return '<table class="spd-table"><colgroup><col class="spd-col-no">'
          + '<col class="spd-col-label"><col></colgroup><tbody>'
          + block.rows.map((row) => row.entries.map((entry, i) => {
            const number = i === 0
              ? '<td class="spd-no" rowspan="' + row.entries.length + '">' + esc(row.number) + '</td>'
              : '';
            const followerHead = row.number === '8.' && i === 0
              ? '<div class="spd-follower-head"><span>Nama</span><span>Tanggal Lahir</span>'
                + '<span>Keterangan</span></div>'
              : '';
            return '<tr>' + number
              + '<td class="spd-label' + (entry.sub ? ' spd-sub' : '') + '">'
              + esc(entry.label) + '</td>'
              + '<td class="spd-value">' + followerHead + multilineHTML(entry.value) + '</td></tr>';
          }).join('')).join('')
          + '</tbody></table>';
      }
      if (block.type === 'identity') {
        return '<table class="identity-table"><tbody>' + block.rows.map((row) =>
          '<tr><td>' + esc(row.label) + '</td><td>:</td><td>'
          + multilineHTML(row.value) + '</td></tr>').join('')
          + '</tbody></table>';
      }
      return '<p>' + multilineHTML(block.text) + '</p>';
    }).join('');
  }


  /* ---------- format persis SPPD & Laporan client ---------- */
  function isLaporanTemplate(letter, template) {
    return ((template && template.slug) || (letter && letter.template_slug) || '')
      === 'laporan-perjalanan-dinas';
  }
  function bodyEntryMap(body) {
    const map = {};
    (body.paras || []).join('\n').split('\n').forEach((line) => {
      const parsed = parseLabelLine(line.trim());
      if (parsed && !(parsed.label in map)) map[parsed.label.toLowerCase()] = parsed.value;
    });
    return map;
  }
  function formText(letter, key) {
    const v = (letter.form_data || {})[key];
    return v == null ? '' : String(v).trim();
  }
  function dateFieldText(letter, key) {
    const v = formText(letter, key);
    return v ? fmtDateShort(v) : '';
  }
  function sppdValues(letter, template, store, body) {
    const map = bodyEntryMap(body);
    const signatory = (store.signatoriesOf(letter.unit_slug) || [])[0] || {};
    const pick = (key, labels, fallback) => formText(letter, key)
      || labels.map((x) => map[x.toLowerCase()]).find(Boolean) || fallback || '';
    const kuasa = pick('kuasa_pengguna_anggaran', ['1. Kuasa Pengguna Anggaran', 'Kuasa Pengguna Anggaran'],
      signatory.person_name || '');
    const kuasaNip = cleanNip(pick('kuasa_pengguna_anggaran_nip', ['NIP'], signatory.nip || ''));
    const tempatBerangkat = pick('tempat_berangkat', ['Tempat berangkat'], 'SMA Negeri 1 Bancar - Kab. Tuban');
    const tempatTujuan = pick('tempat_tujuan', ['Tempat tujuan']);
    const tglBerangkat = dateFieldText(letter, 'tanggal_berangkat')
      || map['tanggal berangkat'] || fmtDateShort(letter.letter_date);
    const tglKembali = dateFieldText(letter, 'tanggal_kembali')
      || map['tanggal harus kembali/tiba di tempat'] || tglBerangkat;
    const cell = (key, lines) => formText(letter, key) || lines.join('\n');
    return {
      kuasa, kuasaNip,
      pegawai: pick('pegawai_nama_nip', ['2. Nama/NIP Pegawai yang melaksanakan Perjalanan Dinas']),
      pangkat: pick('pegawai_pangkat', ['3. Pangkat dan Golongan', 'Pangkat dan Golongan'], '--'),
      jabatan: pick('pegawai_jabatan_instansi', ['Jabatan/Instansi']),
      tingkat: pick('tingkat_biaya', ['Tingkat Biaya Perjalanan Dinas'], '......-............'),
      maksud: pick('maksud_perjalanan', ['4. Maksud Perjalanan Dinas']),
      alat: pick('alat_angkutan', ['5. Alat Angkutan yang dipergunakan']),
      tempatBerangkat, tempatTujuan,
      lama: pick('lama_perjalanan', ['7. Lamanya Perjalanan Dinas']),
      tglBerangkat, tglKembali,
      pengikut: pick('pengikut', ['8. Pengikut']),
      instansi: pick('pembebanan_instansi', ['Instansi'], 'SMA Negeri 1 Bancar'),
      akun: pick('pembebanan_akun', ['Akun']),
      keterangan: pick('keterangan_lain', ['10. Keterangan lain-lain']),
      tanggalSurat: fmtDateShort(letter.letter_date),
      p1: cell('pengesahan_1', [
        'Berangkat dari : ' + tempatBerangkat.replace(/\s*-\s*Kab\. Tuban$/i, ''),
        '(Tempat Kedudukan) :', 'Ke : ' + tempatTujuan,
        'Pada Tanggal : ' + tglBerangkat, 'Kepala : SMA Negeri 1 Bancar Tuban',
        'Nama : ' + kuasa, 'NIP : ' + kuasaNip]),
      p2k: cell('pengesahan_2_kiri', [
        'Tiba di : ' + tempatTujuan, 'Pada Tanggal : ' + tglBerangkat,
        'Kepala :', 'Nama :', 'NIP :']),
      p2r: cell('pengesahan_2_kanan', [
        'Berangkat dari : ' + tempatTujuan, 'Ke : SMA Negeri 1 Bancar Tuban',
        'Pada Tanggal : ' + tglKembali, 'Kepala :', 'Nama :', 'NIP :']),
      p3k: formText(letter, 'pengesahan_3_kiri'), p3r: formText(letter, 'pengesahan_3_kanan'),
      p4k: formText(letter, 'pengesahan_4_kiri'), p4r: formText(letter, 'pengesahan_4_kanan'),
      p5k: formText(letter, 'pengesahan_5_kiri'), p5r: formText(letter, 'pengesahan_5_kanan'),
      p6: cell('pengesahan_6', [
        'Tiba di : SMA Negeri 1 Bancar Tuban', 'Pada Tanggal : ' + tglKembali,
        'Kepala : SMA Negeri 1 Bancar Tuban', 'Nama : ' + kuasa, 'NIP : ' + kuasaNip]),
      pemeriksaan: pick('pemeriksaan_perjalanan', [],
        'Telah diperiksa, dengan keterangan bahwa perjalanan tersebut di atas benar dilakukan atas perintahnya dan semata-mata untuk kepentingan jabatan dalam waktu yang sesingkat-singkatnya'),
      catatan: formText(letter, 'catatan_pengesahan'),
      perhatian: (body.paras || []).join(' ').match(/Pengguna Anggaran \/ Kuasa Pengguna Anggaran[\s\S]*?kealpaannya\./)?.[0]?.replace('Surat Perjalanan Dinas ( SPD )','Surat Perintah Perjalanan Dinas (SPPD)').replace('Surat Perjalanan Dinas (SPD)','Surat Perintah Perjalanan Dinas (SPPD)')
        || 'Pengguna Anggaran / Kuasa Pengguna Anggaran/Pejabat Pembuat Komitmen yang menerbitkan Surat Perintah Perjalanan Dinas (SPPD), pegawai yang melakukan perjalanan dinas, para pejabat yang mengesahkan tanggal berangkat/tiba, serta bendahara pengeluaran bertanggung jawab berdasarkan peraturan-peraturan Keuangan Negara, apabila Negara menderita rugi akibat kesalahan, kelalaian, dan kealpaannya.'
    };
  }
  function parsePengesahanCell(text, kind) {
    const fallback = kind === 'tiba'
      ? [['Tiba di', ''], ['Pada Tanggal', ''], ['Kepala', '']]
      : [['Berangkat dari', ''], ['Ke', ''], ['Pada Tanggal', ''], ['Kepala', '']];
    const lines = String(text || '').split('\n').map((x) => x.trim()).filter(Boolean);
    if (!lines.length) return { rows: fallback, name: '', nip: '' };
    const rows = []; let name = ''; let nip = '';
    lines.forEach((line) => {
      const parsed = parseLabelLine(line);
      if (!parsed) { rows.push(['', line]); return; }
      if (/^nama$/i.test(parsed.label)) name = parsed.value;
      else if (/^nip\.?$/i.test(parsed.label)) nip = cleanNip(parsed.value);
      else rows.push([parsed.label, parsed.value]);
    });
    return { rows: rows.length ? rows : fallback, name, nip };
  }
  function pengesahanCellHTML(text, kind, roman) {
    const parsed = parsePengesahanCell(text, kind);
    const rows = parsed.rows.map((r, i) => '<div class="sppd-kv">'
      + '<span>' + (i === 0 && roman ? '<strong>' + esc(roman) + '</strong> ' : '')
      + esc(r[0]) + '</span><span>:</span><span>' + multilineHTML(r[1]) + '</span></div>').join('');
    return rows + '<div class="sppd-cell-sign"><div>('
      + (parsed.name ? '<strong>' + esc(parsed.name) + '</strong>'
        : '................................................') + ')</div>'
      + '<div>NIP.' + (parsed.nip ? ' ' + esc(parsed.nip) : '') + '</div></div>';
  }
  function followerRows(text) {
    return String(text || '').split('\n').map((x) => x.trim()).filter(Boolean)
      .filter((x) => !/^tidak ada$/i.test(x)).map((line) => {
        const parts = line.split('|').map((x) => x.trim());
        return parts.length > 1 ? [parts[0], parts[1] || '', parts.slice(2).join(' | ')]
          : [line, '', ''];
      });
  }
  function sppdDisplayNumber(letter) {
    const full = letter.number_full || '— (terkunci saat diajukan)';
    const code = letter.classification_code || '400.3.10';
    return full.startsWith(code + '/') ? full.slice(code.length + 1) : full;
  }
  function sppdHTML(letter, template, store, body, head, visual) {
    const v = sppdValues(letter, template, store, body);
    const number = sppdDisplayNumber(letter);
    const numberHTML = esc(number).replace(/^([^/]+)/, '<strong>$1</strong>');
    const sub = (items) => items.map((x) => '<div class="sppd-subline"><span>'
      + esc(x[0]) + '.</span><span>' + esc(x[1]) + '</span></div>').join('');
    const subVal = (items) => items.map((x) => '<div class="sppd-subline"><span>'
      + esc(x[0]) + '</span><span>' + multilineHTML(x[1]) + '</span></div>').join('');
    const followers = followerRows(v.pengikut);
    const kpaBlock = '<div class="sppd-kpa"><div>Kuasa Pengguna Anggaran</div>'
      + visual + '<div class="sppd-kpa-name">' + esc(v.kuasa || '(nama Kuasa Pengguna Anggaran)')
      + '</div><div>NIP ' + esc(v.kuasaNip) + '</div></div>';
    const row = (no, label, value) => '<tr><td class="spd-no">' + no + '</td><td>'
      + label + '</td><td colspan="2">' + value + '</td></tr>';
    const page1 = '<section class="sppd-page">' + head
      + '<table class="sppd-meta-table"><tbody>'
      + '<tr><td>Lembar ke</td><td>:</td><td>' + esc(formText(letter, 'lembar_ke') || '1') + '</td></tr>'
      + '<tr><td>Kode Nomor</td><td>:</td><td>' + esc(letter.classification_code || '400.3.10') + '</td></tr>'
      + '<tr><td>Nomor</td><td>:</td><td>' + numberHTML + '</td></tr></tbody></table>'
      + '<div class="letter-title">SURAT PERINTAH PERJALANAN DINAS (SPPD)</div>'
      + '<table class="spd-table sppd-main-table"><colgroup><col style="width:4.2%">'
      + '<col style="width:32%"><col style="width:23.5%"><col style="width:40.3%"></colgroup><tbody>'
      + row('1.', 'Kuasa Pengguna Anggaran', '<strong>' + multilineHTML(v.kuasa) + '</strong>')
      + row('2.', 'Nama/NIP Pegawai Yang melaksanakan Perjalanan Dinas', '<strong>' + multilineHTML(v.pegawai) + '</strong>')
      + row('3', sub([['a', 'Pangkat dan Golongan'], ['b', 'Jabatan/Instansi'], ['c', 'Tingkat Biaya Perjalanan Dinas']]),
        subVal([['a.', v.pangkat], ['b.', v.jabatan], ['c.', v.tingkat]]))
      + row('4.', 'Maksud Perjalanan Dinas', multilineHTML(v.maksud))
      + row('5.', 'Alat Angkutan yang dipergunakan', multilineHTML(v.alat))
      + row('6.', sub([['a', 'Tempat berangkat'], ['b', 'Tempat tujuan']]),
        '<div>' + multilineHTML(v.tempatBerangkat) + '</div><div>' + multilineHTML(v.tempatTujuan) + '</div>')
      + row('7.', sub([['a', 'Lamanya Perjalanan Dinas'], ['b', 'Tanggal Berangkat'], ['c', 'Tanggal Harus Kembali/Tiba di Tempat']]),
        subVal([['a', v.lama], ['b', v.tglBerangkat], ['c', v.tglKembali]]))
      + '<tr><td class="spd-no">8.</td><td>Pengikut : Nama</td><td>Tanggal Lahir</td><td>Keterangan</td></tr>'
      + followers.map((f) => '<tr><td></td><td>' + esc(f[0]) + '</td><td>' + esc(f[1])
        + '</td><td>' + esc(f[2]) + '</td></tr>').join('')
      + row('9.', 'Pembebanan Anggaran' + sub([['a', 'Instansi'], ['b', 'Akun']]),
        subVal([['a', v.instansi], ['b', v.akun]]))
      + row('10.', 'Keterangan lain-lain', multilineHTML(v.keterangan))
      + '</tbody></table>'
      + '<div class="sppd-issued"><div class="sppd-kv"><span>Dikeluarkan di</span><span>:</span><span>Bancar</span></div>'
      + '<div class="sppd-kv sppd-issued-date"><span>Tanggal</span><span>:</span><span>'
      + esc(v.tanggalSurat) + '</span></div>' + kpaBlock + '</div></section>';
    const approvalRow = (roman, left, right) => '<tr><td class="spd-no"><strong>' + roman
      + '</strong></td><td>' + left + '</td><td>' + right + '</td></tr>';
    const page2 = '<section class="sppd-page sppd-page-2">'
      + '<table class="spd-table sppd-approval-table"><colgroup><col style="width:4%">'
      + '<col style="width:44%"><col style="width:52%"></colgroup><tbody>'
      + approvalRow('', '', pengesahanCellHTML(v.p1, 'berangkat', 'I.'))
      + approvalRow('II.', pengesahanCellHTML(v.p2k, 'tiba'), pengesahanCellHTML(v.p2r, 'berangkat'))
      + approvalRow('III.', pengesahanCellHTML(v.p3k, 'tiba'), pengesahanCellHTML(v.p3r, 'berangkat'))
      + approvalRow('IV.', pengesahanCellHTML(v.p4k, 'tiba'), pengesahanCellHTML(v.p4r, 'berangkat'))
      + approvalRow('V.', pengesahanCellHTML(v.p5k, 'tiba'), pengesahanCellHTML(v.p5r, 'berangkat'))
      + approvalRow('VI.', pengesahanCellHTML(v.p6, 'tiba'), multilineHTML(v.pemeriksaan))
      + '<tr><td class="spd-no"><strong>VII.</strong></td><td colspan="2"><strong>Catatan Lain-lain</strong>'
      + (v.catatan ? '<div>' + multilineHTML(v.catatan) + '</div>' : '') + '</td></tr>'
      + '<tr><td class="spd-no"><strong>VIII.</strong></td><td colspan="2"><strong>PERHATIAN:</strong><div>'
      + esc(v.perhatian) + '</div></td></tr>'
      + '</tbody></table><div class="sppd-issued">' + kpaBlock + '</div></section>';
    return page1 + page2;
  }
  function laporanValues(letter, body) {
    const map = bodyEntryMap(body);
    const pick = (key, label, fallback) => formText(letter, key) || map[label.toLowerCase()] || fallback || '';
    return {
      nomor: pick('nomor_spt', 'Nomor'),
      tanggalSpt: dateFieldText(letter, 'tanggal_spt') || map.tanggal || '',
      maksud: pick('maksud_tujuan', 'MAKSUD DAN TUJUAN'),
      waktu: pick('waktu_perjalanan', 'WAKTU PERJALANAN'),
      petugas: pick('nama_petugas', 'NAMA PETUGAS'),
      nip: cleanNip(pick('nip_petugas', 'NIP')),
      daerah: pick('daerah_tujuan', 'DAERAH TUJUAN/PERTEMUAN'),
      petunjuk: pick('petunjuk_arahan', 'PETUNJUK/ARAHAN YANG DIBERIKAN'),
      tujuan: pick('tujuan_laporan', 'TUJUAN'),
      saran: pick('saran_tindakan', 'SARAN/TINDAKAN', '-'),
      lain: pick('lain_lain', 'LAIN-LAIN', '-')
    };
  }
  function laporanHTML(letter, body) {
    const v = laporanValues(letter, body);
    const row = (roman, label, value, bold) => '<tr><td>' + roman + '</td><td>' + label
      + '</td><td>:</td><td class="laporan-value">' + (bold ? '<strong>' : '')
      + multilineHTML(value) + (bold ? '</strong>' : '') + '</td></tr>';
    return '<section class="laporan-page"><div class="laporan-title">LAPORAN PERJALANAN DINAS</div>'
      + '<table class="laporan-table"><colgroup><col style="width:7%"><col style="width:34%">'
      + '<col style="width:3%"><col style="width:56%"></colgroup><tbody>'
      + row('I', 'DASAR', 'Surat Perintah Tugas Kepala SMA Negeri 1 Bancar\nNomor : ' + v.nomor
        + (v.tanggalSpt ? '\ntanggal : ' + v.tanggalSpt : ''))
      + row('II', 'MAKSUD DAN TUJUAN', v.maksud)
      + row('III', 'WAKTU PERJALANAN', v.waktu)
      + row('IV', 'NAMA PETUGAS', v.petugas, true)
      + row('V', 'DAERAH TUJUAN/PERTEMUAN', v.daerah)
      + row('VI', 'PETUNJUK/ARAHAN YANG DIBERIKAN', v.petunjuk)
      + row('VII', 'TUJUAN', v.tujuan)
      + row('VIII', 'SARAN/TINDAKAN', v.saran)
      + row('IX', 'LAIN - LAIN', v.lain)
      + '</tbody></table><div class="laporan-sign"><div>Bancar,&nbsp;&nbsp;'
      + esc(fmtDateShort(letter.letter_date)) + '</div><div>Yang Bertanggungjawab,</div>'
      + '<div class="laporan-sign-space"></div><div><strong>' + esc(v.petugas)
      + '</strong></div><div>NIP ' + esc(v.nip) + '</div></div></section>';
  }

  function previewHTML(letter, store, opts) {
    const unit = store.unitBySlug(letter.unit_slug) || D.UNITS[0];
    const template = store.templateBySlug(letter.template_slug) || {};
    const signatories = store.signatoriesOf(letter.unit_slug);
    const lh = unit.letterhead || { lines: [], address: '', contact: '' };
    const body = bodyParagraphs(letter, template, store, opts && opts.forceTemplate);
    const lampiran = (letter.form_data && letter.form_data.lampiran_teks)
      || (letter.participants && letter.participants.length ? '1 (satu) berkas' : '-');
    /* Kop unit Sekolah memakai lambang Provinsi Jawa Timur sesuai
     * template terbaru Admin TU. Logo SMA Negeri 1 Bancar tetap
     * dipakai ikon/sidebar/login aplikasi, bukan kop surat. Admin
     * dapat mengganti gambar kop lewat Pengaturan Admin; bila gambar
     * unggahan dihapus, bawaan provinsi ini kembali tampil. */
    const customKopLogo = lh.logo_url || lh.logo_path || '';
    const kopLogo = letter.unit_slug === 'sekolah'
      ? '<img class="kop-logo" src="' + esc(customKopLogo || 'assets/logo-provinsi-jatim.svg')
        + '" alt="Lambang Provinsi Jawa Timur">' : '';
    const head = '<div class="kop' + (kopLogo ? ' kop-with-logo' : '') + '">' + kopLogo
      + '<div class="kop-text">'
      + lh.lines.map((l, i) => '<div class="kop-line' + (i === lh.lines.length - 1 ? ' kop-strong' : '') + '">' + esc(l) + '</div>').join('')
      + (lh.address ? '<div class="kop-small">' + multilineHTML(lh.address) + '</div>' : '')
      + (lh.contact ? '<div class="kop-small">' + multilineHTML(lh.contact) + '</div>' : '')
      + '</div>' + (kopLogo ? '<div class="kop-spacer" aria-hidden="true"></div>' : '')
      + '</div><div class="kop-rule"></div>';

    const recipientPlace = (letter.form_data && letter.form_data.tempat_penerima) || 'tempat';
    const recipientBlock = '<div class="letter-recipient">Yth.<br>'
      + multilineHTML(letter.recipient_name || 'Bapak/Ibu Penerima')
      + '<br>di<br><span class="indent">' + esc(recipientPlace) + '</span></div>';
    let meta;
    if (body.meta_style === 'spd') {
      meta = '<div class="spd-meta">'
        + '<div>Lembar ke: ' + esc((letter.form_data && letter.form_data.lembar_ke) || '1') + '</div>'
        + '<div>Kode Nomor: ' + esc(letter.classification_code || '400.3.10') + '</div>'
        + '<div>Nomor: ' + esc(letter.number_full || '— (terkunci saat diajukan)') + '</div></div>'
        + '<div class="letter-title">' + esc((body.template_name || template.name || letter.subject).toUpperCase()) + '</div>';
    } else if (body.titled || body.meta_style === 'judul') {
      meta = '<div class="letter-title">' + esc((body.template_name || template.name || letter.subject).toUpperCase()) + '</div>'
        + '<div class="letter-number">Nomor: ' + esc(letter.number_full || '— (terkunci saat diajukan)') + '</div>';
    } else if (body.meta_style === 'pemberitahuan') {
      /* Format undangan/pemberitahuan Admin TU: tanggal di kanan atas,
       * lalu Nomor, Lampiran, Perihal tanpa baris Sifat. */
      meta = '<div class="letter-date-line">Bancar, ' + esc(fmtDateShort(letter.letter_date)) + '</div>'
        + '<table class="letter-meta"><tbody>'
        + '<tr><td>Nomor</td><td>:</td><td>' + esc(letter.number_full || '— (terkunci saat diajukan)') + '</td></tr>'
        + '<tr><td>Lampiran</td><td>:</td><td>' + esc(lampiran) + '</td></tr>'
        + '<tr><td>' + esc(body.meta_label || 'Perihal') + '</td><td>:</td><td>' + esc(letter.subject || '-') + '</td></tr>'
        + '</tbody></table>' + recipientBlock;
    } else {
      meta = '<table class="letter-meta"><tbody>'
        + '<tr><td>Nomor</td><td>:</td><td>' + esc(letter.number_full || '— (terkunci saat diajukan)') + '</td>'
        + '<td class="meta-date">Bancar, ' + esc(fmtDateShort(letter.letter_date)) + '</td></tr>'
        + '<tr><td>Sifat</td><td>:</td><td>' + esc(D.SIFAT[body.sifat] || body.sifat || 'Penting') + '</td><td></td></tr>'
        + '<tr><td>Lampiran</td><td>:</td><td>' + esc(lampiran) + '</td><td></td></tr>'
        + '<tr><td>' + esc(body.meta_label || 'Perihal') + '</td><td>:</td><td><strong>' + esc(letter.subject || '-') + '</strong></td><td></td></tr>'
        + '</tbody></table>' + recipientBlock;
    }

    const ketItems = body.keterangan || keteranganList(letter);
    const eventTable = (body.show_detail_table && letter.event_start)
      ? '<table class="event-table"><tbody>'
        + '<tr><td>hari/tanggal</td><td>:</td><td>' + esc(fmtDate(letter.event_start)) + '</td></tr>'
        + '<tr><td>waktu</td><td>:</td><td>' + esc(fmtTime(letter.event_start).replace('Pukul ', ''))
        + (letter.event_end ? ' s.d. ' + esc(fmtTime(letter.event_end).replace('Pukul ', '')) : ' s.d. selesai') + '</td></tr>'
        + '<tr><td>tempat</td><td>:</td><td>' + esc(letter.location || '-') + '</td></tr>'
        + '<tr><td>acara</td><td>:</td><td>' + esc(body.activity || (letter.form_data || {}).activity || letter.subject || '-') + '</td></tr>'
        + (ketItems.length
          ? '<tr><td>keterangan</td><td>:</td><td>'
            + (ketItems.length > 1
              ? '<ol class="ket-list">' + ketItems.map((k) => '<li>' + esc(k) + '</li>').join('') + '</ol>'
              : esc(ketItems[0]))
            + '</td></tr>' : '')
        + ((body.list_rows || []).map((r) =>
          '<tr><td>' + esc(r.label.toLowerCase()) + '</td><td>:</td><td>'
          + (r.items.length > 1
            ? '<ol class="ket-list">' + r.items.map((k) => '<li>' + esc(k) + '</li>').join('') + '</ol>'
            : esc(r.items[0]))
          + '</td></tr>').join(''))
        + '</tbody></table>'
      : '';

    /* Tanda tangan dan stempel tampil resmi sejak surat disetujui TU.
     * Sebelum itu (draft/diajukan/revisi/batal) gambar ditampilkan pudar
     * berlabel pratinjau agar surat yang belum sah tidak terlihat sudah
     * ditandatangani resmi. */
    const signedStatuses = ['disetujui_tu', 'menunggu_tanda_tangan', 'terbit', 'terkirim', 'diarsipkan'];
    const signedOfficial = signedStatuses.includes(letter.status);
    const hasAssets = signatories.some((s) => s.signature_url) || unit.stamp_url;
    const showSignBlock = body.signatory_mode !== 'none';
    const signBlock = !showSignBlock ? '' : '<div class="sign-row' + (signatories.length > 1 ? ' sign-two' : '') + '">'
      + signatories.map((s, idx) => {
        const stamp = idx === 0 && unit.stamp_url
          ? '<img class="stamp-img" src="' + esc(unit.stamp_url) + '" alt="Stempel '
            + esc(unit.name) + '" style="width:' + (unit.stamp_width || 110) + 'px">'
          : '';
        const signature = s.signature_url
          ? '<img class="sign-img" src="' + esc(s.signature_url) + '" alt="Tanda tangan '
            + esc(s.position_label) + '" style="width:' + (s.signature_width || 150) + 'px">'
          : '';
        const visual = (stamp || signature)
          ? '<div class="sign-visual' + (signedOfficial ? '' : ' sign-preview') + '">'
            + stamp + signature + '</div>'
          : '<div class="sign-space"></div>';
        return '<div class="sign-block">'
          + (signatories.length === 1 && body.meta_style !== 'pemberitahuan' ? '<div>Bancar, ' + esc(fmtDateShort(letter.letter_date)) + '</div>' : '')
          + '<div>' + esc(s.position_label) + ',</div>'
          + visual
          + '<div class="sign-name">' + esc(s.person_name || '(nama penandatangan)') + '</div>'
          + (rankOf(s) ? '<div>' + esc(rankOf(s)) + '</div>' : '')
          + (cleanNip(s.nip) ? '<div>NIP. ' + esc(cleanNip(s.nip)) + '</div>' : '')
          + '</div>';
      }).join('')
      + '</div>'
      + (showSignBlock && hasAssets && !signedOfficial
        ? '<div class="sign-preview-note">Pratinjau tanda tangan dan stempel — '
          + 'tampil resmi setelah surat disetujui Staff TU.</div>'
        : '');

    const firstSignatory = signatories[0] || {};
    const sppdVisual = (unit.stamp_url || firstSignatory.signature_url)
      ? '<div class="sign-visual' + (signedOfficial ? '' : ' sign-preview') + '">'
        + (unit.stamp_url ? '<img class="stamp-img" src="' + esc(unit.stamp_url)
          + '" alt="Stempel" style="width:' + (unit.stamp_width || 110) + 'px">' : '')
        + (firstSignatory.signature_url ? '<img class="sign-img" src="'
          + esc(firstSignatory.signature_url) + '" alt="Tanda tangan" style="width:'
          + (firstSignatory.signature_width || 150) + 'px">' : '') + '</div>'
      : '<div class="sppd-sign-space"></div>';
    if (body.meta_style === 'spd') {
      return '<article class="a4 a4-spd">'
        + sppdHTML(letter, template, store, body, head, sppdVisual) + '</article>';
    }
    if (isLaporanTemplate(letter, template)) {
      return '<article class="a4 a4-laporan">' + laporanHTML(letter, body) + '</article>';
    }
    let lampiranPage = '';
    if (letter.participants && letter.participants.length) {
      lampiranPage = '<div class="lampiran-page"><div class="lampiran-label">Lampiran</div>'
        + '<div class="letter-title">DAFTAR NAMA PESERTA/PETUGAS</div>'
        + '<div class="letter-number">' + esc((letter.subject || '').toUpperCase()) + '</div>'
        + '<table class="participants-table"><thead><tr><th>NO.</th><th>NAMA</th><th>KELAS/JABATAN</th><th>PERAN</th></tr></thead><tbody>'
        + letter.participants.map((p, i) =>
          '<tr><td>' + (i + 1) + '.</td><td>' + esc(p.full_name) + '</td><td>'
          + esc(p.class_or_position || '-') + '</td><td>' + esc(p.organization_role || '-') + '</td></tr>').join('')
        + '</tbody></table>' + signBlock + '</div>';
    }

    return '<article class="a4' + (body.meta_style === 'spd' ? ' a4-spd' : '') + '">' + head + meta
      + (body.opening ? '<p>' + esc(body.opening) + '</p>' : '')
      + body.paras.map((p) => paragraphHTML(p, body.meta_style)).join('')
      + eventTable
      + (body.closing ? '<p>' + esc(body.closing) + '</p>' : '')
      + signBlock + lampiranPage + '</article>';
  }

  function plainText(letter, store, opts) {
    const unit = store.unitBySlug(letter.unit_slug) || D.UNITS[0];
    const template = store.templateBySlug(letter.template_slug) || {};
    const body = bodyParagraphs(letter, template, store, opts && opts.forceTemplate);
    const lines = [];
    (unit.letterhead.lines || []).forEach((l) => lines.push(l));
    if (unit.letterhead.address) lines.push(unit.letterhead.address);
    if (unit.letterhead.contact) lines.push(unit.letterhead.contact);
    lines.push('');
    if (body.meta_style === 'spd') {
      lines.push('Lembar ke: ' + ((letter.form_data && letter.form_data.lembar_ke) || '1'));
      lines.push('Kode Nomor: ' + (letter.classification_code || '400.3.10'));
      lines.push('Nomor: ' + (letter.number_full || '-'));
      lines.push((body.template_name || template.name || letter.subject).toUpperCase());
    } else if (body.titled || body.meta_style === 'judul') {
      lines.push((body.template_name || template.name || letter.subject).toUpperCase());
      lines.push('Nomor: ' + (letter.number_full || '-'));
    } else if (body.meta_style === 'pemberitahuan') {
      lines.push('Bancar, ' + fmtDateShort(letter.letter_date));
      lines.push('Nomor    : ' + (letter.number_full || '-'));
      lines.push('Lampiran : ' + ((letter.form_data && letter.form_data.lampiran_teks)
        || (letter.participants.length ? '1 (satu) berkas' : '-')));
      lines.push(((body.meta_label || 'Perihal') + '        ').slice(0, 9) + ': ' + letter.subject);
      lines.push('');
      lines.push('Yth.');
      lines.push(letter.recipient_name);
      lines.push('di');
      lines.push('    ' + ((letter.form_data && letter.form_data.tempat_penerima) || 'tempat'));
    } else {
      lines.push('Nomor    : ' + (letter.number_full || '-'));
      lines.push('Sifat    : ' + (D.SIFAT[body.sifat] || body.sifat || 'Penting'));
      lines.push('Lampiran : ' + ((letter.form_data && letter.form_data.lampiran_teks)
        || (letter.participants.length ? '1 (satu) berkas' : '-')));
      lines.push(((body.meta_label || 'Perihal') + '        ').slice(0, 9) + ': ' + letter.subject);
      lines.push('');
      lines.push('Yth.');
      lines.push(letter.recipient_name);
      lines.push('di');
      lines.push('    ' + ((letter.form_data && letter.form_data.tempat_penerima) || 'tempat'));
    }
    lines.push('');
    if (body.opening) lines.push(body.opening, '');
    body.paras.forEach((p) => { lines.push(p, ''); });
    if (body.show_detail_table && letter.event_start) {
      lines.push('hari/tanggal : ' + fmtDate(letter.event_start));
      lines.push('waktu        : ' + fmtTime(letter.event_start).replace('Pukul ', '')
        + (letter.event_end ? ' s.d. ' + fmtTime(letter.event_end).replace('Pukul ', '') : ' s.d. selesai'));
      lines.push('tempat       : ' + (letter.location || '-'));
      lines.push('acara        : ' + (body.activity || (letter.form_data || {}).activity || letter.subject));
      const ket = body.keterangan || keteranganList(letter);
      if (ket.length === 1) lines.push('keterangan   : ' + ket[0]);
      else if (ket.length > 1) {
        lines.push('keterangan   :');
        ket.forEach((k, i) => lines.push('               ' + (i + 1) + '. ' + k));
      }
      (body.list_rows || []).forEach((r) => {
        if (r.items.length === 1) lines.push((r.label.toLowerCase() + '            ').slice(0, 13) + ': ' + r.items[0]);
        else {
          lines.push(r.label.toLowerCase() + ':');
          r.items.forEach((k, i) => lines.push('               ' + (i + 1) + '. ' + k));
        }
      });
      lines.push('');
    }
    if (body.closing) lines.push(body.closing, '');
    if (body.signatory_mode !== 'none') store.signatoriesOf(letter.unit_slug).forEach((s) => {
      lines.push('Bancar, ' + fmtDateShort(letter.letter_date));
      lines.push(s.position_label + ',');
      lines.push('', '', '');
      lines.push(s.person_name || '(nama penandatangan)');
      if (rankOf(s)) lines.push(rankOf(s));
      if (cleanNip(s.nip)) lines.push('NIP. ' + cleanNip(s.nip));
      lines.push('');
    });
    if (letter.participants.length) {
      lines.push('', 'Lampiran', 'DAFTAR NAMA PESERTA/PETUGAS', '');
      letter.participants.forEach((p, i) => {
        lines.push((i + 1) + '. ' + p.full_name
          + (p.class_or_position ? ' — ' + p.class_or_position : '')
          + (p.organization_role ? ' — ' + p.organization_role : ''));
      });
    }
    return lines.join('\n');
  }

  /* ---------- WhatsApp prefilled formal ---------- */
  function normalizePhone(raw) {
    let n = String(raw || '').replace(/[^\d]/g, '');
    if (!n) return '';
    if (n.startsWith('0')) n = '62' + n.slice(1);
    else if (n.startsWith('8')) n = '62' + n;
    return n;
  }
  function detailLink(letter) {
    return location.origin + location.pathname + '#/surat/' + letter.id;
  }
  function waTextToTU(letter, store) {
    const unit = store.unitBySlug(letter.unit_slug);
    return [
      "Assalamu'alaikum warahmatullahi wabarakatuh.",
      '',
      'Yth. Bapak/Ibu Staff Tata Usaha',
      'SMA Negeri 1 Bancar',
      'di tempat',
      '',
      'Dengan hormat,',
      'Saya yang bertanda tangan di bawah ini:',
      '',
      'Nama   : ' + letter.creator_name,
      'Peran  : ' + (letter.applicant_role || 'Guru/Panitia'),
      'Unit   : ' + (unit ? unit.name : letter.unit_slug),
      '',
      'Mengajukan permohonan pemeriksaan surat melalui aplikasi TU SMANCAR dengan keterangan sebagai berikut:',
      '',
      'Nomor Surat      : ' + (letter.number_full || '-'),
      'Perihal          : ' + letter.subject,
      'Tanggal Kegiatan : ' + fmtDate(letter.event_start),
      '',
      'Mohon berkenan Bapak/Ibu memeriksa pengajuan tersebut melalui tautan berikut:',
      detailLink(letter),
      '',
      'Demikian permohonan ini saya sampaikan. Atas perhatian Bapak/Ibu, saya mengucapkan terima kasih.',
      '',
      "Wassalamu'alaikum warahmatullahi wabarakatuh."
    ].join('\n');
  }
  function waTextToGuru(letter, store, note) {
    const unit = store.unitBySlug(letter.unit_slug);
    const statusLabel = D.STATUS[letter.status] || letter.status;
    const lines = [
      "Assalamu'alaikum warahmatullahi wabarakatuh.",
      '',
      'Yth. Bapak/Ibu ' + letter.creator_name,
      'di tempat',
      '',
      'Dengan hormat,',
      'Kami sampaikan hasil pemeriksaan pengajuan surat Bapak/Ibu melalui aplikasi TU SMANCAR dengan keterangan sebagai berikut:',
      '',
      'Nomor Surat      : ' + (letter.number_full || '-'),
      'Perihal          : ' + letter.subject,
      'Unit             : ' + (unit ? unit.name : letter.unit_slug),
      'Status           : ' + statusLabel
    ];
    if (note) lines.push('Catatan TU       : ' + note);
    lines.push(
      '',
      'Keterangan selengkapnya dapat Bapak/Ibu lihat melalui tautan berikut:',
      detailLink(letter),
      '',
      'Demikian kami sampaikan. Atas perhatian Bapak/Ibu, kami mengucapkan terima kasih.',
      '',
      "Wassalamu'alaikum warahmatullahi wabarakatuh.",
      '',
      'Staff Tata Usaha',
      'SMA Negeri 1 Bancar'
    );
    return lines.join('\n');
  }
  function waLink(phone, text) {
    const n = normalizePhone(phone);
    if (!n) return null;
    return 'https://wa.me/' + n + '?text=' + encodeURIComponent(text);
  }

  /* ---------- DOCX sederhana tanpa library (zip stored + CRC32) ---------- */
  const CRC_TABLE = (() => {
    const table = [];
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    return table;
  })();
  function crc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function zipStored(files) {
    const enc = new TextEncoder();
    const chunks = [];
    const central = [];
    let offset = 0;
    files.forEach((f) => {
      const nameBytes = enc.encode(f.name);
      const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      const crc = crc32(data);
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(8, 0, true);
      local.setUint32(14, crc, true);
      local.setUint32(18, data.length, true);
      local.setUint32(22, data.length, true);
      local.setUint16(26, nameBytes.length, true);
      chunks.push(new Uint8Array(local.buffer), nameBytes, data);
      const cen = new DataView(new ArrayBuffer(46));
      cen.setUint32(0, 0x02014b50, true);
      cen.setUint16(4, 20, true);
      cen.setUint16(6, 20, true);
      cen.setUint32(16, crc, true);
      cen.setUint32(20, data.length, true);
      cen.setUint32(24, data.length, true);
      cen.setUint16(28, nameBytes.length, true);
      cen.setUint32(42, offset, true);
      central.push(new Uint8Array(cen.buffer), nameBytes);
      offset += 30 + nameBytes.length + data.length;
    });
    const centralSize = central.reduce((a, c) => a + c.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, centralSize, true);
    end.setUint32(16, offset, true);
    return new Blob(chunks.concat(central, [new Uint8Array(end.buffer)]),
      { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }
  function base64ToBytes(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  async function kopLogoPngBytes(letter, store) {
    if (!letter || letter.unit_slug !== 'sekolah') return null;
    const unit = store.unitBySlug(letter.unit_slug) || {};
    const custom = unit.letterhead && (unit.letterhead.logo_url || unit.letterhead.logo_path);
    if (custom && custom.startsWith('data:image/png;base64,')) {
      return base64ToBytes(custom.split(',')[1]);
    }
    try {
      const res = await fetch('assets/logo-provinsi-jatim.svg');
      if (!res.ok) return null;
      const text = await res.text();
      const match = text.match(/data:image\/png;base64,([A-Za-z0-9+/=]+)/);
      return match ? base64ToBytes(match[1]) : null;
    } catch (e) {
      return null;
    }
  }

  function docxParagraph(line, opts) {
    const o = opts || {};
    const bold = o.bold != null ? o.bold : /^[A-Z][A-Z /()]{8,}$/.test(String(line).trim());
    const size = o.size || 22; // half-points: 11 pt
    const runs = String(line == null ? '' : line).split('\n').map((part, i) =>
      (i ? '<w:r><w:br/></w:r>' : '')
      + '<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="' + size + '"/>'
      + (bold ? '<w:b/>' : '') + (o.underline ? '<w:u w:val="single"/>' : '')
      + '</w:rPr><w:t xml:space="preserve">' + esc(part) + '</w:t></w:r>').join('');
    return '<w:p><w:pPr>'
      + (o.align ? '<w:jc w:val="' + o.align + '"/>' : '')
      + (o.indent ? '<w:ind w:left="' + o.indent + '"/>' : '')
      +  '<w:spacing w:after="' + (o.after == null ? 60 : o.after) + '" w:line="' + (o.line || 300) + '" w:lineRule="auto"/></w:pPr>'
      + runs + '</w:p>';
  }

  function docxTable(rows, widths, borders, fontSize) {
    const border = borders
      ? '<w:tblBorders><w:top w:val="single" w:sz="6" w:color="333333"/>'
        + '<w:left w:val="single" w:sz="6" w:color="333333"/>'
        + '<w:bottom w:val="single" w:sz="6" w:color="333333"/>'
        + '<w:right w:val="single" w:sz="6" w:color="333333"/>'
        + '<w:insideH w:val="single" w:sz="6" w:color="333333"/>'
        + '<w:insideV w:val="single" w:sz="6" w:color="333333"/></w:tblBorders>'
      : '<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/>'
        + '<w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>';
    return '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/>' + border
      + '<w:tblCellMar><w:top w:w="25" w:type="dxa"/><w:left w:w="100" w:type="dxa"/>'
      + '<w:bottom w:w="25" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr>'
      + '<w:tblGrid>' + widths.map((w) => '<w:gridCol w:w="' + w + '"/>').join('') + '</w:tblGrid>'
      + rows.map((row) => '<w:tr>' + row.map((cell, i) =>
        '<w:tc><w:tcPr><w:tcW w:w="' + (cell.width || widths[cell.col == null ? i : cell.col]) + '" w:type="dxa"/>'
        + (cell.colspan ? '<w:gridSpan w:val="' + cell.colspan + '"/>' : '')
        + (cell.borderBottom ? '<w:tcBorders><w:bottom w:val="' + cell.borderBottom + '" w:sz="8" w:color="555555"/></w:tcBorders>' : '')
        + (cell.rowspan ? '<w:vMerge w:val="restart"/>' : '')
        + (cell.vmerge ? '<w:vMerge/>' : '')
        + '<w:vAlign w:val="top"/></w:tcPr>'
        + docxParagraph(cell.text || '', {
          bold: cell.bold, align: cell.align, after: 0,
          indent: cell.sub ? 260 : 0, size: cell.size || fontSize || 22, line: fontSize ? 275 : 300
        }) + '</w:tc>').join('') + '</w:tr>').join('')
      + '</w:tbl>' + (fontSize ? docxParagraph('', { after: 0, size: 2, line: 1 }) : docxParagraph('', { after: 80 }));
  }

  function docxBlocks(text, metaStyle) {
    const spd = metaStyle === 'spd';
    const size = spd ? 20 : 22;
    return paragraphBlocks(text, metaStyle).map((block) => {
      if (block.type === 'spd') {
        const rows = [];
        block.rows.forEach((row) => {
          row.entries.forEach((entry, i) => {
            const follower = row.number === '8.' && i === 0
              ? 'Nama | Tanggal Lahir | Keterangan\n' : '';
            rows.push([
              i === 0 ? { text: row.number, align: 'center', rowspan: row.entries.length > 1 }
                : { text: '', vmerge: true },
              { text: entry.label, sub: entry.sub },
              { text: follower + entry.value }
            ]);
          });
        });
        return docxTable(rows, [560, 4100, 5436], true, size);
      }
      if (block.type === 'identity') {
        return docxTable(block.rows.map((row) => [
          { text: row.label }, { text: ':' }, { text: row.value }
        ]), spd ? [3700, 250, 6146] : [3400, 250, 5550], false, size);
      }
      return docxParagraph(block.text, { align: 'both', after: spd ? 50 : 120, size, line: spd ? 275 : 300 });
    }).join('');
  }


  function docxPengesahanCell(text, kind, roman) {
    const parsed = parsePengesahanCell(text, kind);
    return parsed.rows.map((r, i) => (i === 0 && roman ? roman + ' ' : '')
      + r[0] + ' : ' + r[1]).join('\n')
       + '\n\n(' + (parsed.name || '................................................') + ')\nNIP.'
      + (parsed.nip ? ' ' + parsed.nip : '');
  }
  function docxSPPD(letter, template, store, body, kopXml) {
    const v = sppdValues(letter, template, store, body);
    const sub = (items) => items.map((x) => x[0] + '. ' + x[1]).join('\n');
    const subVal = (items) => items.map((x) => (x[0] ? x[0] + ' ' : '') + x[1]).join('\n');
    const row = (no, label, value, bold) => [
      { text: no, align: 'center' }, { text: label },
      { text: value, colspan: 2, col: 2, width: 6436, bold: !!bold }];
    const followers = followerRows(v.pengikut).map((f) => [
      { text: '' }, { text: f[0] }, { text: f[1] }, { text: f[2] }]);
    const kpa = docxTable([[{ text: '' }, {
      text: 'Kuasa Pengguna Anggaran\n\n\n' + v.kuasa + '\nNIP ' + v.kuasaNip
    }]], [5800, 4296], false, 20);
    let xml = kopXml
      + docxTable([
        [{ text: '' }, { text: 'Lembar ke' }, { text: ':' }, { text: formText(letter, 'lembar_ke') || '1' }],
        [{ text: '' }, { text: 'Kode Nomor' }, { text: ':' }, { text: letter.classification_code || '400.3.10' }],
        [{ text: '' }, { text: 'Nomor' }, { text: ':' }, { text: sppdDisplayNumber(letter) }]
      ], [5200, 1800, 250, 2846], false, 20)
      + docxParagraph('SURAT PERINTAH PERJALANAN DINAS (SPPD)',
        { align: 'center', bold: true, underline: true, size: 25, after: 110 })
      + docxTable([
        row('1.', 'Kuasa Pengguna Anggaran', v.kuasa, true),
        row('2.', 'Nama/NIP Pegawai Yang melaksanakan Perjalanan Dinas', v.pegawai, true),
        row('3', sub([['a', 'Pangkat dan Golongan'], ['b', 'Jabatan/Instansi'], ['c', 'Tingkat Biaya Perjalanan Dinas']]),
          subVal([['a.', v.pangkat], ['b.', v.jabatan], ['c.', v.tingkat]])),
        row('4.', 'Maksud Perjalanan Dinas', v.maksud),
        row('5.', 'Alat Angkutan yang dipergunakan', v.alat),
        row('6.', sub([['a', 'Tempat berangkat'], ['b', 'Tempat tujuan']]),
          v.tempatBerangkat + '\n' + v.tempatTujuan),
        row('7.', sub([['a', 'Lamanya Perjalanan Dinas'], ['b', 'Tanggal Berangkat'], ['c', 'Tanggal Harus Kembali/Tiba di Tempat']]),
          subVal([['a', v.lama], ['b', v.tglBerangkat], ['c', v.tglKembali]])),
        [{ text: '8.', align: 'center' }, { text: 'Pengikut : Nama' },
          { text: 'Tanggal Lahir' }, { text: 'Keterangan' }]
      ].concat(followers, [
        row('9.', 'Pembebanan Anggaran\n' + sub([['a', 'Instansi'], ['b', 'Akun']]),
          subVal([['a', v.instansi], ['b', v.akun]])),
        row('10.', 'Keterangan lain-lain', v.keterangan)
      ]), [520, 3140, 2364, 4072], true, 20)
      + docxTable([[{ text: '' }, {
        text: 'Dikeluarkan di : Bancar\nTanggal : ' + v.tanggalSurat
      }]], [5800, 4296], false, 20)
      + kpa
      + '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'
      + docxTable([
        [{ text: '' }, { text: '' }, { text: docxPengesahanCell(v.p1, 'berangkat', 'I.') }],
        [{ text: 'II.', bold: true }, { text: docxPengesahanCell(v.p2k, 'tiba') },
          { text: docxPengesahanCell(v.p2r, 'berangkat') }],
        [{ text: 'III.', bold: true }, { text: docxPengesahanCell(v.p3k, 'tiba') },
          { text: docxPengesahanCell(v.p3r, 'berangkat') }],
        [{ text: 'IV.', bold: true }, { text: docxPengesahanCell(v.p4k, 'tiba') },
          { text: docxPengesahanCell(v.p4r, 'berangkat') }],
        [{ text: 'V.', bold: true }, { text: docxPengesahanCell(v.p5k, 'tiba') },
          { text: docxPengesahanCell(v.p5r, 'berangkat') }],
        [{ text: 'VI.', bold: true }, { text: docxPengesahanCell(v.p6, 'tiba') },
          { text: v.pemeriksaan }],
        [{ text: 'VII.', bold: true },
          { text: 'Catatan Lain-lain' + (v.catatan ? '\n' + v.catatan : ''), colspan: 2, col: 1, width: 9512 }],
        [{ text: 'VIII.', bold: true },
          { text: 'PERHATIAN:\n' + v.perhatian, colspan: 2, col: 1, width: 9512 }]
      ], [560, 4300, 5212], true, 19)
      + kpa;
    return xml;
  }
  function docxLaporan(letter, body) {
    const v = laporanValues(letter, body);
    const row = (roman, label, value, bold) => [
      { text: roman, bold: false }, { text: label, bold: false }, { text: ':', bold: false },
      { text: value, bold: !!bold, borderBottom: 'dotted' }];
    return docxParagraph('LAPORAN PERJALANAN DINAS',
      { align: 'center', bold: true, size: 26, after: 420 })
      + docxTable([
        row('I', 'DASAR', 'Surat Perintah Tugas Kepala SMA Negeri 1 Bancar\nNomor : ' + v.nomor
          + (v.tanggalSpt ? '\ntanggal : ' + v.tanggalSpt : '')),
        row('II', 'MAKSUD DAN TUJUAN', v.maksud),
        row('III', 'WAKTU PERJALANAN', v.waktu),
        row('IV', 'NAMA PETUGAS', v.petugas, true),
        row('V', 'DAERAH TUJUAN/PERTEMUAN', v.daerah),
        row('VI', 'PETUNJUK/ARAHAN YANG DIBERIKAN', v.petunjuk),
        row('VII', 'TUJUAN', v.tujuan),
        row('VIII', 'SARAN/TINDAKAN', v.saran),
        row('IX', 'LAIN - LAIN', v.lain)
      ], [700, 3400, 300, 5696], false, 22)
      + docxTable([[{ text: '' }, {
        text: 'Bancar,  ' + fmtDateShort(letter.letter_date)
          + '\nYang Bertanggungjawab,\n\n\n\n' + v.petugas + '\nNIP ' + v.nip
      }]], [5800, 4296], false, 22);
  }

  async function docxBlob(letter, store, opts) {
    const unit = store.unitBySlug(letter.unit_slug) || D.UNITS[0];
    const lh = unit.letterhead || { lines: [], address: '', contact: '' };
    const template = store.templateBySlug(letter.template_slug) || {};
    const body = bodyParagraphs(letter, template, store, opts && opts.forceTemplate);
    const spdDocx = body.meta_style === 'spd';
    const logoBytes = await kopLogoPngBytes(letter, store);
    const kopLines = [];
    (lh.lines || []).forEach((line, i) => kopLines.push({
      text: line, bold: i === lh.lines.length - 1, size: spdDocx ? (i === 0 ? 26 : 28) : (i === 0 ? 28 : 30)
    }));
    if (lh.address) lh.address.split('\n').forEach((line) => kopLines.push({ text: line, size: spdDocx ? 20 : 22 }));
    if (lh.contact) lh.contact.split('\n').forEach((line) => kopLines.push({ text: line, size: spdDocx ? 20 : 22 }));
    const kopText = kopLines.map((line) => docxParagraph(line.text, {
      align: 'center', bold: line.bold, size: line.size, after: 0, line: spdDocx ? 275 : 300
    })).join('');
    let kopXml;
    if (logoBytes) {
      const imageXml = '<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:after="0"/></w:pPr><w:r><w:drawing>'
        + '<wp:inline distT="0" distB="0" distL="0" distR="0">'
        + '<wp:extent cx="620395" cy="985520"/><wp:effectExtent l="0" t="0" r="0" b="0"/>'
        + '<wp:docPr id="1" name="Lambang Provinsi Jawa Timur"/>'
        + '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">'
        + '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">'
        + '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">'
        + '<pic:nvPicPr><pic:cNvPr id="0" name="logo-provinsi-jatim.png"/><pic:cNvPicPr/></pic:nvPicPr>'
        + '<pic:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
        + '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="620395" cy="985520"/></a:xfrm>'
        + '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>'
        + '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
      kopXml = '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/>'
        + '<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/>'
        + '<w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders></w:tblPr>'
        + '<w:tblGrid><w:gridCol w:w="1100"/><w:gridCol w:w="8000"/><w:gridCol w:w="1100"/></w:tblGrid>'
        + '<w:tr><w:tc><w:tcPr><w:tcW w:w="1100" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>'
        + imageXml + '</w:tc>'
        + '<w:tc><w:tcPr><w:tcW w:w="8000" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>'
        + kopText + '</w:tc>'
        + '<w:tc><w:tcPr><w:tcW w:w="1100" w:type="dxa"/></w:tcPr><w:p/></w:tc></w:tr></w:tbl>';
    } else {
      kopXml = kopText;
    }
    kopXml += '<w:p><w:pPr><w:pBdr><w:bottom w:val="double" w:sz="12" w:space="1" w:color="111111"/></w:pBdr>'
      + '<w:spacing w:after="' + (spdDocx ? 100 : 180) + '"/></w:pPr></w:p>';

    if (body.meta_style === 'spd' || isLaporanTemplate(letter, template)) {
      const paras = body.meta_style === 'spd'
        ? docxSPPD(letter, template, store, body, kopXml)
        : docxLaporan(letter, body);
      const documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        + '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" '
        + 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
        + 'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>'
        + paras
        + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>'
        + (body.meta_style === 'spd'
          ? '<w:pgMar w:top="300" w:right="740" w:bottom="300" w:left="850"/></w:sectPr>'
          : '<w:pgMar w:top="1000" w:right="900" w:bottom="700" w:left="1000"/></w:sectPr>')
        + '</w:body></w:document>';
      const files = [
        { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>' },
        { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
        { name: 'word/document.xml', data: documentXml }
      ];
      if (logoBytes && body.meta_style === 'spd') {
        files.push(
          { name: 'word/_rels/document.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo-provinsi-jatim.png"/></Relationships>' },
          { name: 'word/media/logo-provinsi-jatim.png', data: logoBytes }
        );
      }
      return zipStored(files);
    }
    /* DOCX memakai struktur blok yang sama dengan pratinjau HTML:
     * tabel SPPD dan tabel identitas tidak diratakan jadi paragraf. */
    const lampiran = (letter.form_data && letter.form_data.lampiran_teks)
      || (letter.participants && letter.participants.length ? '1 (satu) berkas' : '-');
    let paras = '';
    if (body.meta_style === 'spd') {
      paras += docxParagraph('Lembar ke: ' + ((letter.form_data && letter.form_data.lembar_ke) || '1'), { align: 'right', after: 0, size: 20, line: 285 });
      paras += docxParagraph('Kode Nomor: ' + (letter.classification_code || '400.3.10'), { align: 'right', after: 0, size: 20, line: 285 });
      paras += docxParagraph('Nomor: ' + (letter.number_full || '— (terkunci saat diajukan)'), { align: 'right', after: 100, size: 20, line: 285 });
      paras += docxParagraph((body.template_name || template.name || letter.subject).toUpperCase(),
        { align: 'center', bold: true, underline: true, size: 25, after: 110 });
    } else if (body.titled || body.meta_style === 'judul') {
      paras += docxParagraph((body.template_name || template.name || letter.subject).toUpperCase(),
        { align: 'center', bold: true, underline: true, size: 26, after: 80 });
      paras += docxParagraph('Nomor: ' + (letter.number_full || '— (terkunci saat diajukan)'),
        { align: 'center', after: 180 });
    } else if (body.meta_style === 'pemberitahuan') {
      paras += docxParagraph('Bancar, ' + fmtDateShort(letter.letter_date), { align: 'right', after: 100 });
      paras += docxTable([
        [{ text: 'Nomor' }, { text: ':' }, { text: letter.number_full || '— (terkunci saat diajukan)' }],
        [{ text: 'Lampiran' }, { text: ':' }, { text: lampiran }],
        [{ text: body.meta_label || 'Perihal' }, { text: ':' }, { text: letter.subject || '-' }]
      ], [1700, 250, 7250], false);
      paras += docxParagraph('Yth.\n' + (letter.recipient_name || 'Bapak/Ibu Penerima')
        + '\ndi\n    ' + ((letter.form_data && letter.form_data.tempat_penerima) || 'tempat'), { after: 160 });
    } else {
      paras += docxTable([
        [{ text: 'Nomor' }, { text: ':' }, { text: letter.number_full || '— (terkunci saat diajukan)' },
          { text: 'Bancar, ' + fmtDateShort(letter.letter_date), align: 'right' }],
        [{ text: 'Sifat' }, { text: ':' }, { text: D.SIFAT[body.sifat] || body.sifat || 'Penting' }, { text: '' }],
        [{ text: 'Lampiran' }, { text: ':' }, { text: lampiran }, { text: '' }],
        [{ text: body.meta_label || 'Perihal' }, { text: ':' },
          { text: letter.subject || '-', bold: true }, { text: '' }]
      ], [1700, 250, 4550, 2700], false);
      paras += docxParagraph('Yth.\n' + (letter.recipient_name || 'Bapak/Ibu Penerima')
        + '\ndi\n    ' + ((letter.form_data && letter.form_data.tempat_penerima) || 'tempat'), { after: 160 });
    }
    if (body.opening) paras += docxParagraph(body.opening, { after: 120 });
    paras += body.paras.map((para) => docxBlocks(para, body.meta_style)).join('');
    if (body.show_detail_table && letter.event_start) {
      const ket = body.keterangan || keteranganList(letter);
      const rows = [
        ['hari/tanggal', fmtDate(letter.event_start)],
        ['waktu', fmtTime(letter.event_start).replace('Pukul ', '')
          + (letter.event_end ? ' s.d. ' + fmtTime(letter.event_end).replace('Pukul ', '') : ' s.d. selesai')],
        ['tempat', letter.location || '-'],
        ['acara', body.activity || (letter.form_data || {}).activity || letter.subject || '-']
      ];
      if (ket.length) rows.push(['keterangan', ket.map((k, i) => (ket.length > 1 ? (i + 1) + '. ' : '') + k).join('\n')]);
      (body.list_rows || []).forEach((r) => rows.push([r.label.toLowerCase(),
        r.items.map((k, i) => (r.items.length > 1 ? (i + 1) + '. ' : '') + k).join('\n')]));
      paras += docxTable(rows.map((r) => [{ text: r[0] }, { text: ':' }, { text: r[1] }]),
        [1900, 250, 7050], false);
    }
    if (body.closing) paras += docxParagraph(body.closing, { align: 'both', after: 160 });
    if (body.signatory_mode !== 'none') {
      const signatories = store.signatoriesOf(letter.unit_slug);
      const signText = (signatory) => [
        signatories.length === 1 && body.meta_style !== 'pemberitahuan'
          ? 'Bancar, ' + fmtDateShort(letter.letter_date) : '',
        signatory.position_label + ',', '', '', body.meta_style === 'spd' ? null : '',
        signatory.person_name || '(nama penandatangan)',
        rankOf(signatory),
        cleanNip(signatory.nip) ? 'NIP. ' + cleanNip(signatory.nip) : ''
      ].filter((x, i) => x !== null && (x || i >= 2)).join('\n');
      if (signatories.length > 1) {
        paras += docxTable([signatories.map((signatory) => ({ text: signText(signatory) }))],
          signatories.map(() => Math.floor(9200 / signatories.length)), false, spdDocx ? 20 : null);
      } else if (signatories.length === 1) {
        paras += docxTable([[{ text: '' }, { text: signText(signatories[0]) }]],
          [5000, 4200], false, spdDocx ? 20 : null);
      }
    }
    if (letter.participants && letter.participants.length) {
      paras += docxParagraph('Lampiran', { bold: true, after: 120 });
      paras += docxParagraph('DAFTAR NAMA PESERTA/PETUGAS',
        { align: 'center', bold: true, underline: true, size: 26, after: 80 });
      paras += docxParagraph((letter.subject || '').toUpperCase(), { align: 'center', after: 160 });
      paras += docxTable([
        [{ text: 'NO.', bold: true, align: 'center' }, { text: 'NAMA', bold: true, align: 'center' },
          { text: 'KELAS/JABATAN', bold: true, align: 'center' }, { text: 'PERAN', bold: true, align: 'center' }]
      ].concat(letter.participants.map((participant, i) => [
        { text: (i + 1) + '.', align: 'center' },
        { text: participant.full_name },
        { text: participant.class_or_position || '-' },
        { text: participant.organization_role || '-' }
      ])), [700, 3400, 2700, 2400], true);
    }
    const documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" '
      + 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
      + 'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>'
      + kopXml + paras
      + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>'
      + (body.meta_style === 'spd'
        ? '<w:pgMar w:top="300" w:right="850" w:bottom="100" w:left="960"/></w:sectPr>'
        : '<w:pgMar w:top="850" w:right="1134" w:bottom="1134" w:left="1417"/></w:sectPr>')
      + '</w:body></w:document>';
    const files = [
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
      { name: 'word/document.xml', data: documentXml }
    ];
    if (logoBytes) {
      files.push(
        { name: 'word/_rels/document.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo-provinsi-jatim.png"/></Relationships>' },
        { name: 'word/media/logo-provinsi-jatim.png', data: logoBytes }
      );
    }
    return zipStored(files);
  }

  window.TU_LETTER = {
    esc, cleanNip, rankOf, fmtDate, fmtDateShort, fmtTime, bodyParagraphs,
    STANDARD_PLACEHOLDERS, unknownPlaceholders, findPlaceholders,
    renderTemplateBody, makeSnapshot, parseSnapshot, keteranganList,
    previewHTML, plainText, normalizePhone, waTextToTU, waTextToGuru, waLink, docxBlob
  };
})();
