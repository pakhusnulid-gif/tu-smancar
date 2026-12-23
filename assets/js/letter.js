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
    { key: 'unit', label: 'Unit penerbit' }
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
      unit: unit ? unit.name : (letter.unit_slug || '')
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
    return String(body || '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  }

  /* Redaksi hasil jadi dari template + isian surat. */
  function renderTemplateBody(letter, template, store) {
    const values = placeholderValues(letter, template, store);
    return {
      opening: fillPlaceholders(template.opening || '', values).trim(),
      paras: splitParagraphs(template.body).map((p) => fillPlaceholders(p, values)),
      closing: fillPlaceholders(template.closing || '', values).trim() || null,
      show_detail_table: template.show_detail_table !== false,
      meta_label: template.meta_label || 'Perihal',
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
      meta_label: letter.template_slug === 'pemberitahuan-kegiatan-internal' ? 'Hal' : 'Perihal',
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
    if (!forceTemplate && letter.status && letter.status !== 'draft') {
      const snap = parseSnapshot(letter);
      if (snap) return snap;
    }
    if (tpl.body) return renderTemplateBody(letter, tpl, store);
    return legacyBody(letter, tpl);
  }

  function previewHTML(letter, store, opts) {
    const unit = store.unitBySlug(letter.unit_slug) || D.UNITS[0];
    const template = store.templateBySlug(letter.template_slug) || {};
    const signatories = store.signatoriesOf(letter.unit_slug);
    const lh = unit.letterhead || { lines: [], address: '', contact: '' };
    const body = bodyParagraphs(letter, template, store, opts && opts.forceTemplate);
    const lampiran = letter.participants && letter.participants.length
      ? '1 (satu) berkas' : '-';
    const kopLogo = letter.unit_slug === 'sekolah'
      ? '<img class="kop-logo" src="assets/logo.svg" alt="Logo SMA Negeri 1 Bancar">' : '';
    const head = '<div class="kop">' + kopLogo + '<div class="kop-text">'
      + lh.lines.map((l, i) => '<div class="kop-line' + (i === lh.lines.length - 1 ? ' kop-strong' : '') + '">' + esc(l) + '</div>').join('')
      + (lh.address ? '<div class="kop-small">' + esc(lh.address) + '</div>' : '')
      + (lh.contact ? '<div class="kop-small">' + esc(lh.contact) + '</div>' : '')
      + '</div></div><div class="kop-rule"></div>';

    let meta;
    if (body.titled) {
      meta = '<div class="letter-title">' + esc((body.template_name || template.name || letter.subject).toUpperCase()) + '</div>'
        + '<div class="letter-number">Nomor: ' + esc(letter.number_full || '— (terkunci saat diajukan)') + '</div>';
    } else {
      meta = '<table class="letter-meta"><tbody>'
        + '<tr><td>Nomor</td><td>:</td><td>' + esc(letter.number_full || '— (terkunci saat diajukan)') + '</td>'
        + '<td class="meta-date">Bancar, ' + esc(fmtDateShort(letter.letter_date)) + '</td></tr>'
        + '<tr><td>Sifat</td><td>:</td><td>' + esc(D.SIFAT[body.sifat] || body.sifat || 'Penting') + '</td><td></td></tr>'
        + '<tr><td>Lampiran</td><td>:</td><td>' + lampiran + '</td><td></td></tr>'
        + '<tr><td>' + esc(body.meta_label || 'Perihal') + '</td><td>:</td><td><strong>' + esc(letter.subject || '-') + '</strong></td><td></td></tr>'
        + '</tbody></table>'
        + '<div class="letter-recipient">Yth. ' + esc(letter.recipient_name || 'Bapak/Ibu Penerima')
        + '<br>di<br><span class="indent">tempat</span></div>';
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
    const signBlock = '<div class="sign-row' + (signatories.length > 1 ? ' sign-two' : '') + '">'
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
          + (signatories.length === 1 ? '<div>Bancar, ' + esc(fmtDateShort(letter.letter_date)) + '</div>' : '')
          + '<div>' + esc(s.position_label) + ',</div>'
          + visual
          + '<div class="sign-name">' + esc(s.person_name || '(nama penandatangan)') + '</div>'
          + (rankOf(s) ? '<div>' + esc(rankOf(s)) + '</div>' : '')
          + (cleanNip(s.nip) ? '<div>NIP. ' + esc(cleanNip(s.nip)) + '</div>' : '')
          + '</div>';
      }).join('')
      + '</div>'
      + (hasAssets && !signedOfficial
        ? '<div class="sign-preview-note">Pratinjau tanda tangan dan stempel — '
          + 'tampil resmi setelah surat disetujui Staff TU.</div>'
        : '');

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

    return '<article class="a4">' + head + meta
      + (body.opening ? '<p>' + esc(body.opening) + '</p>' : '')
      + body.paras.map((p) => '<p>' + esc(p) + '</p>').join('')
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
    if (body.titled) {
      lines.push((body.template_name || template.name || letter.subject).toUpperCase());
      lines.push('Nomor: ' + (letter.number_full || '-'));
    } else {
      lines.push('Nomor    : ' + (letter.number_full || '-'));
      lines.push('Sifat    : ' + (D.SIFAT[body.sifat] || body.sifat || 'Penting'));
      lines.push('Lampiran : ' + (letter.participants.length ? '1 (satu) berkas' : '-'));
      lines.push(((body.meta_label || 'Perihal') + '        ').slice(0, 9) + ': ' + letter.subject);
      lines.push('');
      lines.push('Yth. ' + letter.recipient_name);
      lines.push('di tempat');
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
    store.signatoriesOf(letter.unit_slug).forEach((s) => {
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
  function docxBlob(letter, store, opts) {
    const text = plainText(letter, store, opts);
    const paras = text.split('\n').map((line) => {
      const bold = /^[A-Z][A-Z ]{8,}$/.test(line.trim());
      return '<w:p><w:pPr><w:spacing w:after="60"/></w:pPr><w:r>'
        + (bold ? '<w:rPr><w:b/></w:rPr>' : '')
        + '<w:t xml:space="preserve">' + esc(line) + '</w:t></w:r></w:p>';
    }).join('');
    const documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
      + paras
      + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>'
      + '<w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1417"/></w:sectPr>'
      + '</w:body></w:document>';
    return zipStored([
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
      { name: 'word/document.xml', data: documentXml }
    ]);
  }

  window.TU_LETTER = {
    esc, cleanNip, rankOf, fmtDate, fmtDateShort, fmtTime, bodyParagraphs,
    STANDARD_PLACEHOLDERS, unknownPlaceholders, findPlaceholders,
    renderTemplateBody, makeSnapshot, parseSnapshot, keteranganList,
    previewHTML, plainText, normalizePhone, waTextToTU, waTextToGuru, waLink, docxBlob
  };
})();
