/* Impor agenda surat keluar lama TU SMANCAR.
 * Parser CSV dan XLSX mandiri (tanpa library) agar tetap jalan offline.
 * XLSX dibaca sebagai ZIP + XML; hanya sheet pertama yang dipakai. */
(function () {
  'use strict';

  const HEADERS = ['Nomor Surat', 'Tanggal Surat', 'Unit', 'Perihal', 'Penerima', 'Pembuat', 'Status'];
  const EXAMPLES = [
    ['400.3.8/336/101.6.22.6/2026', '2026-06-11', 'Sekolah', 'Pemberitahuan Rapat Dinas', 'Dewan Guru dan Staf TAS', 'Staff TU', 'Diarsipkan'],
    ['005/137/101.6.22.6/2026', '2026-04-20', 'Sekolah', 'Undangan Kegiatan', 'Wali Kelas', 'Panitia Kegiatan', 'Terbit']
  ];

  function decodeXml(s) {
    return String(s == null ? '' : s)
      .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
      .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  }
  function xmlText(fragment) {
    const parts = [];
    const re = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
    let m;
    while ((m = re.exec(fragment))) parts.push(decodeXml(m[1]));
    if (parts.length) return parts.join('');
    return decodeXml(String(fragment).replace(/<[^>]+>/g, ''));
  }
  function attr(tag, name) {
    const m = new RegExp('\\b' + name + '="([^"]*)"').exec(tag);
    return m ? decodeXml(m[1]) : '';
  }

  /* ---------- CSV ---------- */
  function parseCSV(text) {
    const src = String(text || '').replace(/^\ufeff/, '');
    const firstLine = src.split(/\r\n|\r|\n/).find((l) => l.trim()) || '';
    const counts = { ';': 0, ',': 0, '\t': 0 };
    let quoted = false;
    for (const ch of firstLine) {
      if (ch === '"') quoted = !quoted;
      else if (!quoted && counts[ch] != null) counts[ch]++;
    }
    const delim = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
    const rows = [];
    let row = [], cell = '', inQuotes = false;
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      if (inQuotes) {
        if (ch === '"') {
          if (src[i + 1] === '"') { cell += '"'; i++; }
          else inQuotes = false;
        } else cell += ch;
      } else if (ch === '"') inQuotes = true;
      else if (ch === delim) { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && src[i + 1] === '\n') i++;
        row.push(cell); cell = '';
        if (row.some((c) => String(c).trim())) rows.push(row);
        row = [];
      } else cell += ch;
    }
    row.push(cell);
    if (row.some((c) => String(c).trim())) rows.push(row);
    return rows;
  }

  /* ---------- XLSX (ZIP + XML) ---------- */
  async function inflateRaw(bytes) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Browser ini belum mendukung pembacaan XLSX. Simpan file sebagai CSV dari Excel, lalu unggah CSV-nya.');
    }
    const stream = new Blob([bytes]).stream()
      .pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  async function unzip(buffer) {
    const bytes = new Uint8Array(buffer);
    const view = new DataView(buffer);
    let eocd = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 66000); i--) {
      if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('File XLSX tidak terbaca. Pastikan file berasal dari Excel dan tidak rusak.');
    const total = view.getUint16(eocd + 10, true);
    let offset = view.getUint32(eocd + 16, true);
    const files = {};
    const decoder = new TextDecoder();
    for (let n = 0; n < total; n++) {
      if (view.getUint32(offset, true) !== 0x02014b50) break;
      const method = view.getUint16(offset + 10, true);
      const compSize = view.getUint32(offset + 20, true);
      const nameLen = view.getUint16(offset + 28, true);
      const extraLen = view.getUint16(offset + 30, true);
      const commentLen = view.getUint16(offset + 32, true);
      const localOffset = view.getUint32(offset + 42, true);
      const name = decoder.decode(bytes.slice(offset + 46, offset + 46 + nameLen));
      const localNameLen = view.getUint16(localOffset + 26, true);
      const localExtraLen = view.getUint16(localOffset + 28, true);
      const dataStart = localOffset + 30 + localNameLen + localExtraLen;
      const comp = bytes.slice(dataStart, dataStart + compSize);
      if (method === 0) files[name] = comp;
      else if (method === 8) files[name] = await inflateRaw(comp);
      offset += 46 + nameLen + extraLen + commentLen;
    }
    return files;
  }
  function colIndex(ref) {
    const letters = /^[A-Z]+/.exec(ref || '');
    if (!letters) return 0;
    let n = 0;
    for (const ch of letters[0]) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n - 1;
  }
  async function parseXLSX(buffer) {
    const files = await unzip(buffer);
    const decoder = new TextDecoder();
    const read = (name) => files[name] ? decoder.decode(files[name]) : '';
    const shared = [];
    const sharedXml = read('xl/sharedStrings.xml');
    if (sharedXml) {
      const re = /<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g;
      let m;
      while ((m = re.exec(sharedXml))) shared.push(xmlText(m[1]));
    }
    let sheetPath = 'xl/worksheets/sheet1.xml';
    const workbook = read('xl/workbook.xml');
    const rels = read('xl/_rels/workbook.xml.rels');
    const sheetTag = /<sheet\b[^>]*>/.exec(workbook);
    if (sheetTag && rels) {
      const rid = attr(sheetTag[0], 'r:id') || attr(sheetTag[0], 'id');
      const relRe = /<Relationship\b[^>]*>/g;
      let rm;
      while ((rm = relRe.exec(rels))) {
        if (attr(rm[0], 'Id') === rid) {
          let target = attr(rm[0], 'Target').replace(/^\//, '');
          if (!target.startsWith('xl/')) target = 'xl/' + target.replace(/^\.\//, '');
          sheetPath = target;
          break;
        }
      }
    }
    const sheetXml = read(sheetPath)
      || read(Object.keys(files).find((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)) || '');
    if (!sheetXml) throw new Error('Sheet pertama file XLSX tidak ditemukan.');
    const rows = [];
    const rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
    let rowMatch;
    while ((rowMatch = rowRe.exec(sheetXml))) {
      const cells = [];
      const cellRe = /<c\b([^>]*)>([\s\S]*?)<\/c>|<c\b([^>]*)\/>/g;
      let cm;
      while ((cm = cellRe.exec(rowMatch[1]))) {
        const attrs = cm[1] || cm[3] || '';
        const inner = cm[2] || '';
        const idx = colIndex(attr(attrs, 'r'));
        const type = attr(attrs, 't');
        let value = '';
        if (type === 'inlineStr') value = xmlText(inner);
        else {
          const v = /<v>([\s\S]*?)<\/v>/.exec(inner);
          const raw = v ? decodeXml(v[1]) : '';
          if (type === 's') value = shared[Number(raw)] != null ? shared[Number(raw)] : '';
          else if (type === 'b') value = raw === '1' ? 'TRUE' : 'FALSE';
          else value = raw;
        }
        cells[idx] = value;
      }
      const filled = Array.from({ length: cells.length }, (_, i) => cells[i] == null ? '' : cells[i]);
      if (filled.some((c) => String(c).trim())) rows.push(filled);
    }
    return rows;
  }

  async function parseFile(file) {
    const name = String(file.name || '').toLowerCase();
    if (name.endsWith('.csv') || name.endsWith('.txt')) {
      return parseCSV(await file.text());
    }
    if (name.endsWith('.xlsx')) return parseXLSX(await file.arrayBuffer());
    throw new Error('Format file belum didukung. Unggah file Excel .xlsx atau CSV. File .xls lama simpan ulang sebagai .xlsx atau CSV.');
  }

  /* ---------- normalisasi baris agenda ---------- */
  const HEADER_MAP = [
    ['number_full', ['nomor surat', 'nomor', 'no surat', 'no', 'number', 'nomor agenda']],
    ['letter_date', ['tanggal surat', 'tanggal', 'tgl surat', 'tgl', 'date']],
    ['unit', ['unit', 'unit penerbit', 'penerbit']],
    ['subject', ['perihal', 'hal', 'isi surat', 'keterangan surat', 'uraian', 'subject']],
    ['recipient_name', ['penerima', 'ditujukan kepada', 'tujuan', 'kepada', 'recipient']],
    ['creator_name', ['pengaju', 'pembuat', 'oleh', 'nama pengaju', 'panitia', 'creator']],
    ['status', ['status', 'keadaan']]
  ];
  function normHeader(h) {
    return String(h || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function parseDate(value) {
    if (value == null || value === '') return '';
    const s = String(value).trim();
    if (/^\d+(\.\d+)?$/.test(s)) {
      const serial = Number(s);
      if (serial > 20000 && serial < 80000) {
        const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(serial) * 86400000);
        return d.toISOString().slice(0, 10);
      }
    }
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
    if (m) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
    m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/.exec(s);
    if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
    const months = {
      januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6,
      juli: 7, agustus: 8, september: 9, oktober: 10, november: 11, desember: 12,
      jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, agu: 8, agt: 8,
      sep: 9, okt: 10, nov: 11, des: 12
    };
    m = /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/.exec(s);
    if (m && months[m[2].toLowerCase()]) {
      return m[3] + '-' + String(months[m[2].toLowerCase()]).padStart(2, '0')
        + '-' + m[1].padStart(2, '0');
    }
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
  }
  function parseStatus(value) {
    const s = normHeader(value);
    if (!s) return 'diarsipkan';
    if (/arsip/.test(s)) return 'diarsipkan';
    if (/kirim|terkirim/.test(s)) return 'terkirim';
    if (/terbit|selesai/.test(s)) return 'terbit';
    if (/batal/.test(s)) return 'batal';
    if (/tanda tangan/.test(s)) return 'menunggu_tanda_tangan';
    if (/setuju/.test(s)) return 'disetujui_tu';
    if (/revisi/.test(s)) return 'perlu_revisi';
    if (/aju/.test(s)) return 'diajukan';
    const exact = ['diajukan', 'perlu_revisi', 'disetujui_tu', 'menunggu_tanda_tangan',
      'terbit', 'terkirim', 'diarsipkan', 'batal'];
    return exact.includes(s.replace(/ /g, '_')) ? s.replace(/ /g, '_') : 'diarsipkan';
  }
  function matchUnit(value, units, numberFull) {
    const s = normHeader(value);
    if (s) {
      const found = units.find((u) => normHeader(u.slug) === s || normHeader(u.name) === s
        || normHeader(u.unit_code) === s
        || (u.slug === 'sekolah' && /sekolah|sman|sma/.test(s))
        || (u.slug === 'dwp' && /dwp|dharma/.test(s))
        || (u.slug === 'osis' && /osis/.test(s)));
      if (found) return found;
    }
    const num = String(numberFull || '');
    return units.find((u) => u.unit_code && num.includes(u.unit_code))
      || units.find((u) => u.slug === 'sekolah') || units[0];
  }
  function parseNumberParts(numberFull, unit, letterDate) {
    const parts = String(numberFull || '').split('/').map((p) => p.trim()).filter(Boolean);
    const yearPart = parts.find((p) => /^(19|20)\d{2}$/.test(p));
    const year = yearPart ? Number(yearPart)
      : (letterDate ? Number(letterDate.slice(0, 4)) : new Date().getFullYear());
    let classification = '';
    let activity = '';
    let sequenceRaw = '';
    if (unit && unit.sequence_scope === 'code') {
      classification = parts[0] || '';
      sequenceRaw = parts[1] || '';
    } else if (unit && unit.sequence_scope === 'activity') {
      sequenceRaw = parts[0] || '';
      activity = parts[1] || '';
    } else {
      sequenceRaw = parts[0] || '';
    }
    const seqNum = Number(String(sequenceRaw).replace(',', '.'));
    const sequenceFloor = Number.isFinite(seqNum) ? Math.floor(seqNum) : 0;
    const isDecimal = Number.isFinite(seqNum) && seqNum !== sequenceFloor;
    return {
      classification_code: classification,
      activity_code: activity,
      sequence_number: sequenceFloor || null,
      sequence_floor: sequenceFloor,
      is_decimal: isDecimal,
      year
    };
  }

  function normalizeRows(matrix, units, existingNumbers) {
    if (!matrix || !matrix.length) throw new Error('File kosong atau tidak ada baris yang terbaca.');
    const headerRow = matrix[0].map(normHeader);
    const colFor = {};
    HEADER_MAP.forEach(([field, names]) => {
      const idx = headerRow.findIndex((h) => names.includes(h));
      if (idx >= 0) colFor[field] = idx;
    });
    let start = 1;
    if (colFor.number_full == null) {
      // Tanpa header yang dikenali: anggap urutan kolom template baku.
      HEADERS.forEach((_, i) => {
        colFor[['number_full', 'letter_date', 'unit', 'subject',
          'recipient_name', 'creator_name', 'status'][i]] = i;
      });
      start = 0;
    }
    const existing = new Set((existingNumbers || [])
      .map((n) => String(n || '').trim().toLowerCase()).filter(Boolean));
    const seenInFile = new Set();
    const rows = [];
    for (let i = start; i < matrix.length; i++) {
      const cells = matrix[i];
      const get = (field) => colFor[field] == null ? '' : String(cells[colFor[field]] == null ? '' : cells[colFor[field]]).trim();
      const numberFull = get('number_full');
      const letterDate = parseDate(get('letter_date'));
      const unit = matchUnit(get('unit'), units, numberFull);
      const parts = parseNumberParts(numberFull, unit, letterDate);
      const row = {
        row_number: i + 1,
        number_full: numberFull,
        letter_date: letterDate,
        unit_slug: unit ? unit.slug : '',
        unit_name: unit ? unit.name : '',
        subject: get('subject'),
        recipient_name: get('recipient_name'),
        creator_name: get('creator_name'),
        status: parseStatus(get('status')),
        classification_code: parts.classification_code,
        activity_code: parts.activity_code,
        sequence_number: parts.sequence_number,
        sequence_floor: parts.sequence_floor,
        is_decimal: parts.is_decimal,
        year: parts.year,
        import_state: 'siap',
        import_message: 'Siap diimpor'
      };
      const key = numberFull.toLowerCase();
      if (!numberFull) {
        row.import_state = 'bermasalah';
        row.import_message = 'Nomor surat kosong';
      } else if (!letterDate) {
        row.import_state = 'bermasalah';
        row.import_message = 'Tanggal surat tidak terbaca';
      } else if (!unit) {
        row.import_state = 'bermasalah';
        row.import_message = 'Unit tidak ditemukan';
      } else if (existing.has(key)) {
        row.import_state = 'duplikat';
        row.import_message = 'Nomor sudah ada di daftar, dilewati';
      } else if (seenInFile.has(key)) {
        row.import_state = 'duplikat';
        row.import_message = 'Nomor sama muncul dua kali di file, baris ini dilewati';
      }
      if (key) seenInFile.add(key);
      rows.push(row);
    }
    return rows;
  }

  /* ---------- template unduhan ---------- */
  function templateCSV() {
    const esc = (c) => '"' + String(c).replace(/"/g, '""') + '"';
    return '\ufeff' + [HEADERS].concat(EXAMPLES)
      .map((r) => r.map(esc).join(';')).join('\r\n');
  }
  const CRC_TABLE = (() => {
    const table = [];
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    return table;
  })();
  function crc32(bytes) {
    let c = 0xffffffff;
    for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  function zipStored(files) {
    const encoder = new TextEncoder();
    const chunks = [];
    const central = [];
    let offset = 0;
    files.forEach(([name, text]) => {
      const nameBytes = encoder.encode(name);
      const data = encoder.encode(text);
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
    const centralSize = central.reduce((n, c) => n + c.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, centralSize, true);
    end.setUint32(16, offset, true);
    return new Blob(chunks.concat(central, [new Uint8Array(end.buffer)]),
      { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function escXml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function templateXLSX() {
    const rows = [HEADERS].concat(EXAMPLES);
    const sheetRows = rows.map((r, ri) =>
      '<row r="' + (ri + 1) + '">' + r.map((c, ci) => {
        const ref = String.fromCharCode(65 + ci) + (ri + 1);
        return '<c r="' + ref + '" t="inlineStr"><is><t>' + escXml(c) + '</t></is></c>';
      }).join('') + '</row>').join('');
    return zipStored([
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        + '<Default Extension="xml" ContentType="application/xml"/>'
        + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
        + '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        + '</Types>'],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
        + '</Relationships>'],
      ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
        + 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        + '<sheets><sheet name="Surat Keluar" sheetId="1" r:id="rId1"/></sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
        + '</Relationships>'],
      ['xl/worksheets/sheet1.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        + '<sheetData>' + sheetRows + '</sheetData></worksheet>']
    ]);
  }

  window.TU_IMPORT = {
    HEADERS, parseFile, parseCSV, parseXLSX, normalizeRows,
    parseDate, parseStatus, templateCSV, templateXLSX
  };
})();
