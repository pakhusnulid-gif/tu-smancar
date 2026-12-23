/* Lapisan data TU SMANCAR: Mode Demo (localStorage) dan Mode Supabase (REST).
 * Mode Supabase aktif bila assets/js/config.js diisi SUPABASE_URL dan
 * SUPABASE_ANON_KEY. Tanpa itu aplikasi berjalan sebagai Mode Demo. */
(function () {
  'use strict';
  const D = window.TU_DATA;
  const CFG = window.TU_CONFIG || {};
  const DEMO_KEY = 'tu-smancar-demo-v1';
  const SESSION_KEY = 'tu-smancar-session-v1';

  const Store = {
    mode: (CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY) ? 'supabase' : 'demo',
    user: null,
    state: { units: [], codes: [], signatories: [], templates: [], letters: [], counters: {} },
    session: null,

    /* ---------- util ---------- */
    clone(o) { return JSON.parse(JSON.stringify(o)); },
    uid() {
      return (crypto.randomUUID ? crypto.randomUUID()
        : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
    },
    unitBySlug(slug) { return this.state.units.find((u) => u.slug === slug); },
    templateBySlug(slug) { return this.state.templates.find((t) => t.slug === slug); },
    letterById(id) { return this.state.letters.find((l) => l.id === id); },
    signatoriesOf(unitSlug) {
      return this.state.signatories
        .filter((s) => s.unit_slug === unitSlug)
        .sort((a, b) => (a.sort_order || 1) - (b.sort_order || 1));
    },

    /* ---------- demo ---------- */
    demoSeed() {
      const letters = D.seedLetters();
      return {
        units: this.clone(D.UNITS), codes: this.clone(D.CODES),
        signatories: this.clone(D.SIGNATORIES), letters,
        counters: D.seedCounters(letters), role: 'guru'
      };
    },
    demoLoad() {
      try {
        const raw = localStorage.getItem(DEMO_KEY);
        if (raw) return JSON.parse(raw);
      } catch (e) { /* abaikan */ }
      const seed = this.demoSeed();
      localStorage.setItem(DEMO_KEY, JSON.stringify(seed));
      return seed;
    },
    demoSave() {
      const { units, codes, signatories, letters, counters } = this.state;
      localStorage.setItem(DEMO_KEY, JSON.stringify({
        units, codes, signatories, letters, counters,
        role: this.user ? this.user.role : 'guru'
      }));
    },
    resetDemo() {
      localStorage.removeItem(DEMO_KEY);
      const seed = this.demoSeed();
      Object.assign(this.state, seed);
      this.user = this.clone(D.DEMO_USERS[seed.role]);
      this.demoSave();
    },
    setDemoRole(role) {
      this.user = this.clone(D.DEMO_USERS[role]);
      this.demoSave();
    },

    /* ---------- supabase REST ---------- */
    async sbFetch(path, options) {
      const opts = options || {};
      const headers = Object.assign({
        apikey: CFG.SUPABASE_ANON_KEY,
        Authorization: 'Bearer ' + (this.session ? this.session.access_token : CFG.SUPABASE_ANON_KEY)
      }, opts.headers || {});
      if (opts.body && typeof opts.body !== 'string' && !(opts.body instanceof Blob)) {
        headers['Content-Type'] = 'application/json';
        opts.body = JSON.stringify(opts.body);
      }
      const res = await fetch(CFG.SUPABASE_URL.replace(/\/$/, '') + path,
        Object.assign({}, opts, { headers }));
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
      if (!res.ok) {
        const msg = (data && (data.message || data.msg || data.error_description || data.error))
          || ('Permintaan gagal (' + res.status + ')');
        throw new Error(msg);
      }
      return data;
    },
    async sbLogin(email, password) {
      const data = await this.sbFetch('/auth/v1/token?grant_type=password', {
        method: 'POST', body: { email, password }
      });
      this.session = data;
      localStorage.setItem(SESSION_KEY, JSON.stringify(data));
      await this.sbLoadAll();
    },
    sbLogout() {
      this.session = null;
      this.user = null;
      localStorage.removeItem(SESSION_KEY);
    },
    async sbLoadAll() {
      const userId = this.session.user.id;
      const profiles = await this.sbFetch('/rest/v1/tu_profiles?id=eq.' + userId + '&select=*');
      if (!profiles.length) throw new Error('Profil pengguna belum dibuat. Hubungi Admin TU.');
      this.user = profiles[0];
      const [units, codes, signatories, dbTemplates, letters] = await Promise.all([
        this.sbFetch('/rest/v1/tu_units?select=*&order=name'),
        this.sbFetch('/rest/v1/tu_classification_codes?select=*'),
        this.sbFetch('/rest/v1/tu_signatories?select=*&order=sort_order'),
        this.sbFetch('/rest/v1/tu_templates?select=*&order=sort_order'),
        this.sbFetch('/rest/v1/tu_letters?select=*,tu_letter_participants(*),tu_letter_status_history(*),tu_letter_reviews(*),tu_letter_files(*)&order=created_at.desc')
      ]);
      const unitSlug = {};
      units.forEach((u) => { unitSlug[u.id] = u.slug; });
      this.state.units = units.map((u) => Object.assign({}, u, {
        letterhead: normalizeLetterhead(u.letterhead)
      }));
      this.state.codes = codes.map((c) => Object.assign({}, c, { unit_slug: unitSlug[c.unit_id] }));
      this.state.signatories = signatories.map((s) => Object.assign({}, s, { unit_slug: unitSlug[s.unit_id] }));
      // Gabungkan template database dengan metadata formulir lokal.
      const merged = {};
      dbTemplates.forEach((t) => {
        const meta = D.TEMPLATES.find((m) => m.slug === t.slug) || {};
        if (!merged[t.slug]) {
          merged[t.slug] = Object.assign({}, meta, {
            slug: t.slug, name: t.name, description: t.description || meta.description || '',
            units: [], db_ids: {}
          });
        }
        merged[t.slug].units.push(unitSlug[t.unit_id]);
        merged[t.slug].db_ids[unitSlug[t.unit_id]] = t.id;
      });
      this.state.templates = Object.values(merged);
      const codeById = {};
      codes.forEach((c) => { codeById[c.id] = c.code; });
      const templateSlugById = {};
      dbTemplates.forEach((t) => { templateSlugById[t.id] = t.slug; });
      this.state.letters = letters.map((l) => ({
        id: l.id, unit_slug: unitSlug[l.unit_id],
        template_slug: templateSlugById[l.template_id] || 'surat-umum',
        classification_code: codeById[l.classification_code_id] || '',
        activity_code: l.activity_code || '', created_by: l.created_by,
        creator_name: l.created_by === userId ? this.user.full_name : 'Pengaju',
        creator_phone: l.created_by === userId ? (this.user.phone || '') : '',
        applicant_role: l.applicant_role || '', recipient_name: l.recipient_name || '',
        subject: l.subject || '', letter_date: l.letter_date,
        event_start: l.event_start, event_end: l.event_end, location: l.location || '',
        form_data: l.form_data || {}, status: l.status,
        series_key: l.series_key, sequence_number: l.sequence_number,
        number_full: l.number_full, submitted_at: l.submitted_at,
        cancel_reason: l.cancel_reason,
        participants: (l.tu_letter_participants || []).sort((a, b) => a.sort_order - b.sort_order),
        history: (l.tu_letter_status_history || []).sort((a, b) => a.created_at < b.created_at ? -1 : 1)
          .map((h) => Object.assign({}, h, { changed_by_name: '' })),
        reviews: (l.tu_letter_reviews || []).map((r) => Object.assign({}, r, { reviewer_name: 'Staff TU' })),
        files: l.tu_letter_files || [],
        created_at: l.created_at, updated_at: l.updated_at
      }));
      await this.resolveAssets();
    },

    /* ---------- aset tanda tangan & stempel ---------- */
    /* signature_path/stamp_path berisi dataURL di Mode Demo dan jalur
     * Storage di Mode Supabase. signature_url/stamp_url adalah dataURL
     * siap tampil (hasil signed URL yang diunduh), agar pratinjau dan
     * ekspor PDF/JPG tidak terhalang CORS. */
    async resolveAssets() {
      const targets = [];
      this.state.units.forEach((u) => targets.push([u, 'stamp_path', 'stamp_url']));
      this.state.signatories.forEach((s) => targets.push([s, 'signature_path', 'signature_url']));
      await Promise.all(targets.map(async ([obj, pathKey, urlKey]) => {
        const path = obj[pathKey];
        if (!path) { obj[urlKey] = null; return; }
        if (path.startsWith('data:')) { obj[urlKey] = path; return; }
        if (this.mode !== 'supabase') { obj[urlKey] = null; return; }
        try {
          const signed = await this.sbFetch(
            '/storage/v1/object/sign/surat-smancar/' + path,
            { method: 'POST', body: { expiresIn: 3600 } });
          const url = CFG.SUPABASE_URL.replace(/\/$/, '') + '/storage/v1' + signed.signedURL;
          const res = await fetch(url);
          if (!res.ok) throw new Error('Aset tidak dapat dimuat');
          const blob = await res.blob();
          obj[urlKey] = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
        } catch (e) {
          obj[urlKey] = null;
        }
      }));
    },
    async saveAsset(kind, target, dataUrl) {
      const pathKey = kind === 'stamp' ? 'stamp_path' : 'signature_path';
      const urlKey = kind === 'stamp' ? 'stamp_url' : 'signature_url';
      if (this.mode === 'demo') {
        target[pathKey] = dataUrl;
        target[urlKey] = dataUrl;
        this.demoSave();
        return;
      }
      const path = kind === 'stamp'
        ? 'aset/stempel/' + target.slug + '.png'
        : 'aset/tanda-tangan/' + target.id + '.png';
      const blob = await (await fetch(dataUrl)).blob();
      await this.sbFetch('/storage/v1/object/surat-smancar/' + path, {
        method: 'POST',
        headers: { 'Content-Type': 'image/png', 'x-upsert': 'true' },
        body: blob
      });
      const table = kind === 'stamp' ? 'tu_units' : 'tu_signatories';
      try {
        await this.sbFetch('/rest/v1/' + table + '?id=eq.' + target.id, {
          method: 'PATCH', body: { [pathKey]: path }
        });
      } catch (e) {
        throw new Error('Gambar terunggah, tetapi kolom ' + pathKey
          + ' belum ada di database. Jalankan file supabase/03-tanda-tangan-stempel.sql '
          + 'di SQL Editor Supabase, lalu unggah ulang. (' + e.message + ')');
      }
      target[pathKey] = path;
      target[urlKey] = dataUrl;
    },
    async deleteAsset(kind, target) {
      const pathKey = kind === 'stamp' ? 'stamp_path' : 'signature_path';
      const urlKey = kind === 'stamp' ? 'stamp_url' : 'signature_url';
      if (this.mode === 'demo') {
        target[pathKey] = null;
        target[urlKey] = null;
        this.demoSave();
        return;
      }
      const path = target[pathKey];
      const table = kind === 'stamp' ? 'tu_units' : 'tu_signatories';
      await this.sbFetch('/rest/v1/' + table + '?id=eq.' + target.id, {
        method: 'PATCH', body: { [pathKey]: null }
      });
      if (path && !path.startsWith('data:')) {
        try {
          await this.sbFetch('/storage/v1/object/surat-smancar/' + path, { method: 'DELETE' });
        } catch (e) { /* berkas yatim tidak menghalangi penghapusan */ }
      }
      target[pathKey] = null;
      target[urlKey] = null;
    },

    /* ---------- init ---------- */
    async init() {
      if (this.mode === 'demo') {
        const seed = this.demoLoad();
        this.state.units = seed.units; this.state.codes = seed.codes;
        this.state.signatories = seed.signatories; this.state.letters = seed.letters;
        this.state.counters = seed.counters || {};
        this.state.templates = this.clone(D.TEMPLATES);
        this.user = this.clone(D.DEMO_USERS[seed.role || 'guru']);
        await this.resolveAssets();
        return;
      }
      this.state.templates = this.clone(D.TEMPLATES);
      try {
        const raw = localStorage.getItem(SESSION_KEY);
        if (raw) {
          this.session = JSON.parse(raw);
          await this.sbLoadAll();
        }
      } catch (e) {
        this.sbLogout();
      }
    },

    /* ---------- penomoran demo (meniru pola database) ---------- */
    demoFormatNumber(unit, letter, sequence) {
      const d = new Date(letter.letter_date + 'T00:00:00');
      return unit.number_pattern
        .replace('{kode}', letter.classification_code || '')
        .replace('{kegiatan}', letter.activity_code || '')
        .replace('{unit}', unit.unit_code)
        .replace('{nomor}', String(sequence).padStart(unit.sequence_padding || 3, '0'))
        .replace('{bulan_romawi}', D.roman(d.getMonth() + 1))
        .replace('{bulan}', String(d.getMonth() + 1).padStart(2, '0'))
        .replace('{tahun}', String(d.getFullYear()));
    },
    demoSeriesKey(unit, letter) {
      const d = new Date(letter.letter_date + 'T00:00:00');
      const scope = unit.sequence_scope === 'code' ? (letter.classification_code || '-')
        : unit.sequence_scope === 'activity' ? (letter.activity_code || '-') : '-';
      const year = unit.reset_period === 'never' ? 'semua' : String(d.getFullYear());
      const month = unit.reset_period === 'monthly' ? String(d.getMonth() + 1) : '-';
      return unit.slug + ':' + scope + ':' + year + ':' + month;
    },

    /* ---------- operasi surat ---------- */
    async saveLetter(letter) {
      letter.updated_at = new Date().toISOString();
      if (this.mode === 'demo') {
        const i = this.state.letters.findIndex((l) => l.id === letter.id);
        if (i >= 0) this.state.letters[i] = letter;
        else this.state.letters.unshift(letter);
        this.demoSave();
        return letter;
      }
      const unit = this.unitBySlug(letter.unit_slug);
      const template = this.templateBySlug(letter.template_slug);
      const code = this.state.codes.find(
        (c) => c.unit_slug === letter.unit_slug && c.code === letter.classification_code);
      const payload = {
        unit_id: unit.id,
        template_id: template && template.db_ids ? (template.db_ids[letter.unit_slug] || null) : null,
        classification_code_id: code ? code.id : null,
        activity_code: letter.activity_code || null,
        applicant_role: letter.applicant_role || null,
        recipient_name: letter.recipient_name,
        subject: letter.subject,
        letter_date: letter.letter_date,
        event_start: letter.event_start, event_end: letter.event_end,
        location: letter.location, form_data: letter.form_data
      };
      let saved;
      if (letter._isNew) {
        const rows = await this.sbFetch('/rest/v1/tu_letters', {
          method: 'POST',
          headers: { Prefer: 'return=representation' },
          body: Object.assign({ created_by: this.user.id, status: 'draft' }, payload)
        });
        saved = rows[0];
        letter.id = saved.id;
        letter._isNew = false;
      } else {
        await this.sbFetch('/rest/v1/tu_letters?id=eq.' + letter.id, {
          method: 'PATCH', body: payload
        });
      }
      await this.sbFetch('/rest/v1/tu_letter_participants?letter_id=eq.' + letter.id,
        { method: 'DELETE' });
      if (letter.participants.length) {
        await this.sbFetch('/rest/v1/tu_letter_participants', {
          method: 'POST',
          body: letter.participants.map((p, i) => ({
            letter_id: letter.id, full_name: p.full_name,
            identifier_value: p.identifier_value || null,
            class_or_position: p.class_or_position || null,
            organization_role: p.organization_role || null, sort_order: i + 1
          }))
        });
      }
      const i = this.state.letters.findIndex((l) => l.id === letter.id);
      if (i >= 0) this.state.letters[i] = letter; else this.state.letters.unshift(letter);
      return letter;
    },

    async submitLetter(letter) {
      if (this.mode === 'supabase') {
        await this.saveLetter(letter);
        await this.sbFetch('/rest/v1/rpc/tu_submit_letter', {
          method: 'POST', body: { p_letter_id: letter.id }
        });
        await this.sbLoadAll();
        return this.letterById(letter.id);
      }
      const unit = this.unitBySlug(letter.unit_slug);
      if (letter.status === 'perlu_revisi') {
        letter.status = 'diajukan';
        letter.submitted_at = new Date().toISOString();
        letter.history.push({
          from_status: 'perlu_revisi', to_status: 'diajukan',
          changed_by_name: this.user.full_name,
          note: 'Diajukan ulang setelah revisi, nomor tetap sama.',
          created_at: new Date().toISOString()
        });
      } else if (letter.status === 'draft') {
        if (unit.sequence_scope === 'code' && !letter.classification_code) {
          throw new Error('Kode klasifikasi wajib dipilih untuk unit ' + unit.name + '.');
        }
        if (unit.sequence_scope === 'activity' && !letter.activity_code) {
          throw new Error('Kode kegiatan wajib diisi untuk unit ' + unit.name + '.');
        }
        const key = this.demoSeriesKey(unit, letter);
        const next = (this.state.counters[key] || 0) + 1;
        this.state.counters[key] = next;
        letter.series_key = key;
        letter.sequence_number = next;
        letter.number_full = this.demoFormatNumber(unit, letter, next);
        letter.status = 'diajukan';
        letter.submitted_at = new Date().toISOString();
        letter.history.push({
          from_status: 'draft', to_status: 'diajukan',
          changed_by_name: this.user.full_name,
          note: 'Nomor terkunci: ' + letter.number_full,
          created_at: new Date().toISOString()
        });
      } else {
        throw new Error('Surat berstatus ' + D.STATUS[letter.status] + ' tidak dapat diajukan.');
      }
      await this.saveLetter(letter);
      return letter;
    },

    async transitionLetter(letter, newStatus, note) {
      if (this.mode === 'supabase') {
        await this.sbFetch('/rest/v1/rpc/tu_transition_letter', {
          method: 'POST',
          body: { p_letter_id: letter.id, p_new_status: newStatus, p_note: note || null }
        });
        await this.sbLoadAll();
        return this.letterById(letter.id);
      }
      const allowed = {
        diajukan: ['perlu_revisi', 'disetujui_tu', 'batal'],
        perlu_revisi: ['batal'],
        disetujui_tu: ['menunggu_tanda_tangan', 'batal'],
        menunggu_tanda_tangan: ['terbit', 'batal'],
        terbit: ['terkirim', 'diarsipkan'],
        terkirim: ['diarsipkan']
      };
      if (!(allowed[letter.status] || []).includes(newStatus)) {
        throw new Error('Perubahan status dari ' + D.STATUS[letter.status]
          + ' ke ' + D.STATUS[newStatus] + ' tidak diizinkan.');
      }
      if (['perlu_revisi', 'batal'].includes(newStatus) && !(note || '').trim()) {
        throw new Error('Catatan wajib diisi untuk status ' + D.STATUS[newStatus] + '.');
      }
      const from = letter.status;
      letter.status = newStatus;
      if (newStatus === 'batal') letter.cancel_reason = note;
      letter.history.push({
        from_status: from, to_status: newStatus,
        changed_by_name: this.user.full_name, note: note || '',
        created_at: new Date().toISOString()
      });
      if (['perlu_revisi', 'disetujui_tu', 'batal'].includes(newStatus)) {
        letter.reviews.push({
          action: newStatus === 'perlu_revisi' ? 'minta_revisi'
            : newStatus === 'disetujui_tu' ? 'setujui' : 'batal',
          reviewer_name: this.user.full_name, note: note || '',
          created_at: new Date().toISOString()
        });
      }
      await this.saveLetter(letter);
      return letter;
    },

    async uploadScan(letter, file) {
      if (this.mode === 'demo') {
        letter.files.push({
          file_kind: 'scan_final', file_name: file.name,
          storage_path: letter.id + '/' + file.name,
          created_at: new Date().toISOString()
        });
        await this.saveLetter(letter);
        return;
      }
      const path = letter.id + '/' + Date.now() + '-' + file.name.replace(/[^\w.\-]+/g, '_');
      await this.sbFetch('/storage/v1/object/surat-smancar/' + path, {
        method: 'POST',
        headers: { 'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'true' },
        body: file
      });
      await this.sbFetch('/rest/v1/tu_letter_files', {
        method: 'POST',
        body: {
          letter_id: letter.id, file_kind: 'scan_final', storage_path: path,
          file_name: file.name, mime_type: file.type, size_bytes: file.size,
          uploaded_by: this.user.id
        }
      });
      await this.sbLoadAll();
    },

    async saveSettings() {
      if (this.mode === 'demo') { this.demoSave(); return; }
      for (const unit of this.state.units) {
        try {
          await this.sbFetch('/rest/v1/tu_units?id=eq.' + unit.id, {
            method: 'PATCH',
            body: { wa_number: unit.wa_number || null, stamp_width: unit.stamp_width || 110 }
          });
        } catch (e) {
          // Kolom stempel belum ada (SQL 03 belum dijalankan): simpan sisanya.
          await this.sbFetch('/rest/v1/tu_units?id=eq.' + unit.id, {
            method: 'PATCH', body: { wa_number: unit.wa_number || null }
          });
        }
      }
      for (const s of this.state.signatories) {
        try {
          await this.sbFetch('/rest/v1/tu_signatories?id=eq.' + s.id, {
            method: 'PATCH',
            body: {
              person_name: s.person_name || null, nip: s.nip || null,
              rank_label: s.rank_label || null, signature_width: s.signature_width || 150
            }
          });
        } catch (e) {
          await this.sbFetch('/rest/v1/tu_signatories?id=eq.' + s.id, {
            method: 'PATCH',
            body: { person_name: s.person_name || null, nip: s.nip || null, rank_label: s.rank_label || null }
          });
        }
      }
      for (const c of this.state.codes) {
        await this.sbFetch('/rest/v1/tu_classification_codes?id=eq.' + c.id, {
          method: 'PATCH', body: { label: c.label }
        });
      }
    }
  };

  function normalizeLetterhead(lh) {
    if (!lh || typeof lh !== 'object') return { lines: [], address: '', contact: '' };
    if (Array.isArray(lh.lines)) return lh;
    const lines = [lh.line1, lh.line2, lh.line3, lh.line4].filter(Boolean);
    const contact = [lh.phone ? 'Telepon ' + lh.phone : '',
      lh.email ? 'Pos-el: ' + lh.email : '',
      lh.website ? 'Laman: ' + lh.website : ''].filter(Boolean).join(' · ');
    return { lines, address: lh.address || '', contact };
  }

  window.TU_STORE = Store;
})();
