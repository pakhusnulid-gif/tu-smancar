/* Lapisan data TU SMANCAR: Mode Demo (localStorage) dan Mode Supabase (REST).
 * Mode Supabase aktif bila assets/js/config.js diisi SUPABASE_URL dan
 * SUPABASE_ANON_KEY. Tanpa itu aplikasi berjalan sebagai Mode Demo. */
(function () {
  'use strict';
  const D = window.TU_DATA;
  const CFG = window.TU_CONFIG || {};
  const DEMO_KEY = 'tu-smancar-demo-v1';
  const SESSION_KEY = 'tu-smancar-session-v1';

  /* Template dinormalisasi ke satu bentuk untuk demo dan Supabase.
   * Baris database per unit digabung menjadi satu template ber-units[]. */
  function normalizeTemplate(raw, meta) {
    const m = meta || {};
    const t = Object.assign({}, m, raw || {});
    t.slug = t.slug || m.slug || '';
    t.name = t.name || m.name || t.slug;
    t.description = t.description || m.description || '';
    t.units = Array.isArray(t.units) && t.units.length ? t.units : (m.units || []);
    t.code = t.default_code != null ? t.default_code
      : (t.code != null ? t.code : (m.code || ''));
    t.sifat = t.default_sifat || t.sifat || m.sifat || 'penting';
    t.meta_label = t.meta_label || m.meta_label || 'Perihal';
    t.meta_style = t.meta_style || m.meta_style || (t.titled ? 'judul' : 'standar');
    t.signatory_mode = t.signatory_mode || m.signatory_mode || 'unit';
    t.opening = t.opening != null ? t.opening : (m.opening || '');
    t.body = t.body_template || t.body || m.body || '';
    /* Koreksi istilah resmi SPPD untuk baris database lama yang masih
     * persis bawaan. Slug dan meta_style internal 'spd' dipertahankan
     * agar data lama tidak putus; nama khusus hasil edit Admin tidak
     * ditimpa. SQL 08 membersihkan nama yang sama di database. */
    if (t.slug === 'surat-perjalanan-dinas'
      && t.name === 'Surat Perjalanan Dinas (SPD)') {
      t.name = 'Surat Perintah Perjalanan Dinas (SPPD)';
      if (t.description === 'Formulir Surat Perjalanan Dinas beserta pengesahan berangkat/tiba dan catatan perjalanan.') {
        t.description = 'Formulir Surat Perintah Perjalanan Dinas beserta pengesahan berangkat/tiba dan catatan perjalanan.';
      }
      t.body = String(t.body).replace(
        'yang menerbitkan Surat Perjalanan Dinas (SPD)',
        'yang menerbitkan Surat Perintah Perjalanan Dinas (SPPD)'
      );
    }
    /* Baris Supabase lama dapat tertinggal di meta_style judul/standar
     * walaupun slug/judulnya SPPD. Paksa gaya formulir SPPD saat dimuat
     * dan disimpan; redaksi Admin tidak diubah oleh normalisasi ini. */
    if (t.slug === 'surat-perjalanan-dinas'
      || /surat\s+(?:perintah\s+)?perjalanan\s+dinas\s*\(\s*sppd?\s*\)/i.test(t.name || '')
      || /\bSPPD\b/.test(t.name || '')) {
      t.meta_style = 'spd';
      t.titled = true;
      t.show_detail_table = false;
      t.signatory_mode = 'none';
    }
    if ([
      'lolos-butuh-menerima-pns', 'lolos-butuh-melepas-pns',
      'keterangan-penelitian', 'pernyataan-menerima-siswa-pindah',
      'laporan-perjalanan-dinas'
    ].includes(t.slug)) {
      t.meta_style = 'judul';
      t.titled = true;
      t.show_detail_table = false;
    }
    t.closing = t.closing != null ? t.closing : (m.closing || '');
    t.show_detail_table = t.show_detail_table != null ? !!t.show_detail_table
      : m.show_detail_table !== false;
    t.participants_mode = t.participants_mode || m.participants_mode
      || (t.requires_participants ? 'wajib' : 'pilihan');
    t.requires_participants = t.participants_mode === 'wajib';
    t.titled = t.titled != null ? !!t.titled : !!m.titled;
    t.is_active = t.is_active !== false;
    t.sort_order = Number(t.sort_order) || m.sort_order || 99;
    const fields = Array.isArray(t.fields) ? t.fields : (m.fields || []);
    t.fields = fields.map((f) => ({
      key: String(f.key || '').trim(),
      label: String(f.label || f.key || '').trim(),
      type: ['text', 'textarea', 'date', 'select', 'list'].includes(f.type) ? f.type : 'text',
      required: !!f.required,
      placeholder: f.placeholder || '',
      options: Array.isArray(f.options) ? f.options : []
    })).filter((f) => f.key && f.label);
    /* Template SPPD/Laporan lama di database belum mempunyai field
     * pengesahan I-VIII dan tanggal SPT. Suntikkan field bawaan yang
     * belum ada agar wizard lengkap tanpa menunggu SQL 09; field dan
     * redaksi hasil edit Admin tetap dipertahankan. */
    if (['surat-perjalanan-dinas', 'laporan-perjalanan-dinas'].includes(t.slug)) {
      const canonical = (D.TEMPLATES.find((x) => x.slug === t.slug) || {}).fields || [];
      const have = new Set(t.fields.map((f) => f.key));
      canonical.forEach((f) => {
        if (!have.has(f.key)) t.fields.push(Object.assign({}, f));
      });
    }
    delete t.body_template;
    delete t.default_code;
    delete t.default_sifat;
    return t;
  }
  function slugifyTemplate(name) {
    return String(name || '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'template';
  }

  const Store = {
    mode: (CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY) ? 'supabase' : 'demo',
    user: null,
    state: { units: [], codes: [], signatories: [], templates: [], letters: [], incoming: [], counters: {}, agenda: [], users: [] },
    session: null,

    /* ---------- util ---------- */
    clone(o) { return JSON.parse(JSON.stringify(o)); },
    uid() {
      return (crypto.randomUUID ? crypto.randomUUID()
        : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
    },
    unitBySlug(slug) { return this.state.units.find((u) => u.slug === slug); },
    templateBySlug(slug) { return this.state.templates.find((t) => t.slug === slug); },
    activeTemplates() { return this.state.templates.filter((t) => t.is_active !== false); },
    letterById(id) { return this.state.letters.find((l) => l.id === id); },
    /* Daftar Surat Keluar (buku agenda): metadata riwayat seluruh sekolah.
     * Di Mode Demo diturunkan dari surat lokal; di Mode Supabase dimuat
     * lewat RPC tu_outgoing_agenda agar guru melihat metadata agenda
     * tanpa bisa membuka isi surat orang lain. */
    syncAgendaFromLetters() {
      this.state.agenda = this.state.letters
        .filter((l) => l.number_full)
        .map((l) => ({
          id: l.id, number_full: l.number_full, letter_date: l.letter_date,
          unit_slug: l.unit_slug,
          unit_name: (this.unitBySlug(l.unit_slug) || {}).name || l.unit_slug,
          subject: l.subject || '', recipient_name: l.recipient_name || '',
          creator_name: l.creator_name || '', applicant_role: l.applicant_role || '',
          status: l.status, cancel_reason: l.cancel_reason || null,
          classification_code: l.classification_code || '',
          activity_code: l.activity_code || '', submitted_at: l.submitted_at || null,
          created_at: l.created_at || null,
          created_by: l.created_by, imported: !!(l.form_data && l.form_data.imported)
        }));
      return this.state.agenda;
    },
    cleanNip(raw) {
      return String(raw == null ? '' : raw).trim().replace(/^nip\.?\s*/i, '').trim();
    },
    incomingById(id) { return this.state.incoming.find((x) => x.id === id); },
    signatoriesOf(unitSlug) {
      return this.state.signatories
        .filter((s) => s.unit_slug === unitSlug && s.is_active !== false)
        .sort((a, b) => (a.sort_order || 1) - (b.sort_order || 1));
    },

    /* ---------- demo ---------- */
    demoSeed() {
      const letters = D.seedLetters();
      return {
        units: this.clone(D.UNITS), codes: this.clone(D.CODES),
        signatories: this.clone(D.SIGNATORIES),
        templates: this.clone(D.TEMPLATES), letters,
        incoming: D.seedIncoming(), users: D.seedUsers(),
        counters: D.seedCounters(letters), role: 'guru'
      };
    },
    demoLoad() {
      try {
        const raw = localStorage.getItem(DEMO_KEY);
        if (raw) {
          const data = JSON.parse(raw);
          // Migrasi data demo lama: surat masuk dan pangkat/golongan.
          if (!Array.isArray(data.incoming)) data.incoming = D.seedIncoming();
          if (!Array.isArray(data.users) || !data.users.length) data.users = D.seedUsers();
          if (!Array.isArray(data.templates) || !data.templates.length) {
            data.templates = this.clone(D.TEMPLATES);
          } else {
            data.templates = data.templates.map((t) =>
              normalizeTemplate(t, D.TEMPLATES.find((m) => m.slug === t.slug)));
          }
          /* Migrasi demo lama ke template/kop terbaru Admin TU. */
          if (!Array.isArray(data.codes)) data.codes = this.clone(D.CODES);
          (D.CODES || []).forEach((c) => {
            if (!data.codes.some((x) => x.unit_slug === c.unit_slug && x.code === c.code)) {
              data.codes.push(Object.assign({}, c));
            }
          });
          (D.TEMPLATES || []).forEach((t) => {
            if (!data.templates.some((x) => x.slug === t.slug)) {
              data.templates.push(normalizeTemplate(this.clone(t)));
            }
          });
          const replaceIfOld = (slug, oldStart) => {
            const at = data.templates.findIndex((t) => t.slug === slug);
            const fresh = (D.TEMPLATES || []).find((t) => t.slug === slug);
            if (at >= 0 && fresh && String(data.templates[at].body || '').startsWith(oldStart)) {
              data.templates[at] = normalizeTemplate(this.clone(fresh));
            }
          };
          replaceIfOld('pemberitahuan-kegiatan-internal', 'Mengharap dengan hormat kehadiran');
          replaceIfOld('permohonan-pemateri', 'Sehubungan dengan akan diselenggarakannya');
          const school = (data.units || []).find((u) => u.slug === 'sekolah');
          const freshSchool = (D.UNITS || []).find((u) => u.slug === 'sekolah');
          if (school && freshSchool) {
            const oldContact = 'Telepon (0356) 4161711 · Pos-el: sman1.bancar@yahoo.co.id · Laman: https://sman1bancar.sch.id/';
            if (!school.letterhead || school.letterhead.contact === oldContact) {
              school.letterhead = Object.assign({}, this.clone(freshSchool.letterhead),
                school.letterhead && school.letterhead.logo_path
                  ? { logo_path: school.letterhead.logo_path } : {});
            } else {
              school.letterhead = normalizeLetterhead(school.letterhead);
              school.letterhead.logo = 'provinsi-jawa-timur';
            }
          }
          (data.signatories || []).forEach((x) => {
            if (x.rank_grade === undefined) x.rank_grade = x.rank_label || '';
            if (x.is_active === undefined) x.is_active = true;
            x.nip = this.cleanNip(x.nip);
          });
          return data;
        }
      } catch (e) { /* abaikan */ }
      const seed = this.demoSeed();
      localStorage.setItem(DEMO_KEY, JSON.stringify(seed));
      return seed;
    },
    demoSave() {
      this.syncAgendaFromLetters();
      const { units, codes, signatories, templates, letters, incoming, counters, users } = this.state;
      localStorage.setItem(DEMO_KEY, JSON.stringify({
        units, codes, signatories, templates, letters, incoming, counters, users,
        role: this.user ? this.user.role : 'guru'
      }));
    },
    resetDemo() {
      localStorage.removeItem(DEMO_KEY);
      const seed = this.demoSeed();
      Object.assign(this.state, seed);
      this.user = this.clone((seed.users || []).find((u) => u.role === seed.role)
        || D.DEMO_USERS[seed.role]);
      this.demoSave();
    },
    setDemoRole(role) {
      const found = (this.state.users || []).find((u) => u.role === role && u.is_active !== false)
        || (this.state.users || []).find((u) => u.role === role);
      this.user = this.clone(found || D.DEMO_USERS[role]);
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
        let msg = (data && (data.message || data.msg || data.error_description || data.error))
          || ('Permintaan gagal (' + res.status + ')');
        if (/duplicate key|unique constraint/i.test(msg)) {
          msg = 'Data yang sama sudah ada. Periksa kembali isian yang harus unik, misalnya kode klasifikasi pada unit yang sama.';
        } else if (/foreign key/i.test(msg)) {
          msg = 'Data ini masih dipakai data lain, jadi tidak dapat dihapus. Nonaktifkan atau ubah saja datanya.';
        } else if (/row-level security|permission denied/i.test(msg)) {
          msg = 'Akun Anda tidak mempunyai izin untuk tindakan ini. Hubungi Admin TU.';
        }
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
      this.state.users = [];
      localStorage.removeItem(SESSION_KEY);
    },
    /* Daftar akun baru dari halaman login (tanpa SQL Editor).
     * Profil otomatis dibuat trigger database berrole guru, nama dari
     * metadata full_name. Nomor HP ikut metadata dan disalin ke profil
     * saat sesi pertama dimuat (lihat sbLoadAll). */
    async sbSignUp(input) {
      let data;
      try {
        data = await this.sbFetch('/auth/v1/signup', {
          method: 'POST',
          body: {
            email: input.email, password: input.password,
            data: { full_name: input.full_name, phone: input.phone || '' }
          }
        });
      } catch (e) {
        const m = String(e.message || '');
        if (/already registered|already exists|user already/i.test(m)) {
          throw new Error('Email ini sudah terdaftar. Silakan masuk dengan email tersebut, atau hubungi Admin TU bila lupa kata sandi.');
        }
        if (/password/i.test(m)) {
          throw new Error('Kata sandi belum memenuhi syarat. Gunakan kata sandi yang lebih panjang dan kuat, minimal 6 karakter.');
        }
        if (/invalid.*email|email.*invalid|valid email/i.test(m)) {
          throw new Error('Alamat email belum benar. Periksa kembali penulisannya.');
        }
        if (/signup.*disabled|signups not allowed/i.test(m)) {
          throw new Error('Pendaftaran akun sedang ditutup. Hubungi Admin TU untuk dibuatkan akun.');
        }
        throw e;
      }
      const identities = data && data.user && data.user.identities;
      if (Array.isArray(identities) && identities.length === 0) {
        throw new Error('Email ini sudah terdaftar. Silakan masuk dengan email tersebut, atau hubungi Admin TU bila lupa kata sandi.');
      }
      if (data && data.access_token && data.user) {
        this.session = data;
        localStorage.setItem(SESSION_KEY, JSON.stringify(data));
        await this.sbLoadAll();
        return { session: true, user: this.user };
      }
      return { session: false, user: null };
    },
    /* Daftar profil untuk menu Pengguna Admin TU. RLS mengizinkan
     * staff membaca profil dan Admin TU mengubahnya; tidak perlu
     * SQL baru. Email tidak ada di tu_profiles, jadi tidak ditampilkan. */
    async loadUsers() {
      if (this.mode === 'demo') return this.state.users;
      const rows = await this.sbFetch('/rest/v1/tu_profiles'
        + '?select=id,full_name,role,phone,is_active,created_at,updated_at'
        + '&order=created_at.asc');
      this.state.users = rows;
      return rows;
    },
    async saveUser(profile) {
      const users = this.state.users || [];
      const target = users.find((u) => u.id === profile.id) || {};
      const isSelf = this.user && profile.id === this.user.id;
      if (isSelf && profile.role !== target.role) {
        throw new Error('Role akun Anda sendiri tidak dapat diturunkan dari menu ini agar Anda tidak terkunci di luar aplikasi.');
      }
      if (isSelf && profile.is_active === false) {
        throw new Error('Akun Anda sendiri tidak dapat dinonaktifkan dari menu ini agar Anda tidak terkunci di luar aplikasi.');
      }
      const activeAdmins = users.filter((u) => u.role === 'admin_tu' && u.is_active !== false);
      if (target.role === 'admin_tu' && target.is_active !== false
        && activeAdmins.length <= 1
        && (profile.role !== 'admin_tu' || profile.is_active === false)) {
        throw new Error('Ini Admin TU aktif terakhir. Angkat Admin TU lain terlebih dahulu sebelum menurunkan role atau menonaktifkannya.');
      }
      const clean = {
        id: profile.id,
        full_name: String(profile.full_name || '').trim(),
        phone: String(profile.phone || '').trim() || null,
        role: profile.role,
        is_active: profile.is_active !== false
      };
      if (!clean.full_name) throw new Error('Nama pengguna wajib diisi.');
      if (!['guru', 'staff_tu', 'admin_tu'].includes(clean.role)) {
        throw new Error('Role pengguna tidak dikenal.');
      }
      let saved = Object.assign({}, target, clean);
      if (this.mode === 'demo') {
        this.state.users = users.map((u) => (u.id === clean.id ? saved : u));
        if (isSelf) this.user = this.clone(saved);
        this.demoSave();
        return saved;
      }
      const rows = await this.sbFetch('/rest/v1/tu_profiles?id=eq.' + clean.id, {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: {
          full_name: clean.full_name, phone: clean.phone,
          role: clean.role, is_active: clean.is_active,
          updated_at: new Date().toISOString()
        }
      });
      if (Array.isArray(rows) && rows.length) saved = rows[0];
      this.state.users = users.map((u) => (u.id === clean.id ? saved : u));
      if (isSelf) this.user = saved;
      return saved;
    },
    async sbLoadAll() {
      const userId = this.session.user.id;
      const profiles = await this.sbFetch('/rest/v1/tu_profiles?id=eq.' + userId + '&select=*');
      if (!profiles.length) throw new Error('Profil pengguna belum dibuat. Hubungi Admin TU.');
      this.user = profiles[0];
      // Salin nama/nomor HP dari metadata pendaftaran bila profil masih
      // kosong (trigger database hanya menyalin full_name).
      const meta = (this.session.user && this.session.user.user_metadata) || {};
      const patch = {};
      if (!this.user.full_name && meta.full_name) patch.full_name = meta.full_name;
      if (!this.user.phone && meta.phone) patch.phone = meta.phone;
      if (Object.keys(patch).length) {
        try {
          const rows = await this.sbFetch('/rest/v1/tu_profiles?id=eq.' + userId, {
            method: 'PATCH', headers: { Prefer: 'return=representation' }, body: patch
          });
          if (Array.isArray(rows) && rows.length) this.user = rows[0];
          else Object.assign(this.user, patch);
        } catch (e) { Object.assign(this.user, patch); }
      }
      // Akun nonaktif ditolak masuk dashboard oleh aplikasi. Role-nya
      // juga tidak diakui fungsi database (tu_current_role menyaring
      // is_active), jadi hak Staff/Admin-nya ikut berhenti.
      if (this.user.is_active === false) {
        this.state.users = [];
        return;
      }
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
      this.state.signatories = signatories.map((s) => Object.assign({}, s, {
        unit_slug: unitSlug[s.unit_id],
        rank_grade: s.rank_grade || s.rank_label || '',
        nip: this.cleanNip(s.nip)
      }));
      // Gabungkan baris template database (satu baris per unit) menjadi
      // satu template. Redaksi/field dari database; bila masih kosong
      // (SQL 05 belum dijalankan) pakai redaksi awal lokal sebagai
      // cadangan agar aplikasi tetap jalan.
      const merged = {};
      const unitPriority = { sekolah: 0, dwp: 1, osis: 2 };
      dbTemplates.slice().sort((a, b) =>
        (unitPriority[unitSlug[a.unit_id]] ?? 9) - (unitPriority[unitSlug[b.unit_id]] ?? 9)
        || (a.sort_order || 99) - (b.sort_order || 99)).forEach((t) => {
        const meta = D.TEMPLATES.find((m) => m.slug === t.slug) || {};
        if (!merged[t.slug]) {
          merged[t.slug] = normalizeTemplate(Object.assign({}, t, {
            units: [], db_ids: {},
            fields: t.body_template ? (t.fields || []) : meta.fields,
            body: t.body_template || meta.body || '',
            opening: t.opening != null ? t.opening : meta.opening,
            closing: t.closing != null ? t.closing : meta.closing
          }), meta);
          merged[t.slug].db_ids = {};
          merged[t.slug].units = [];
          merged[t.slug]._anyActive = false;
        }
        const slugUnit = unitSlug[t.unit_id];
        if (slugUnit && !merged[t.slug].units.includes(slugUnit)) {
          merged[t.slug].units.push(slugUnit);
        }
        merged[t.slug].db_ids[slugUnit] = t.id;
        if (t.is_active !== false) merged[t.slug]._anyActive = true;
      });
      this.state.templates = Object.values(merged)
        .map((t) => { t.is_active = t._anyActive; delete t._anyActive; return t; })
        .sort((a, b) => (a.sort_order || 99) - (b.sort_order || 99));
      const codeById = {};
      codes.forEach((c) => { codeById[c.id] = c.code; });
      const templateSlugById = {};
      dbTemplates.forEach((t) => { templateSlugById[t.id] = t.slug; });
      this.state.letters = letters.map((l) => ({
        id: l.id, unit_slug: unitSlug[l.unit_id],
        template_slug: templateSlugById[l.template_id] || 'surat-umum',
        classification_code: codeById[l.classification_code_id] || '',
        activity_code: l.activity_code || '', created_by: l.created_by,
        creator_name: l.creator_name || (l.created_by === userId ? this.user.full_name : 'Pembuat'),
        creator_phone: l.created_by === userId ? (this.user.phone || '') : '',
        applicant_role: l.applicant_role || '', recipient_name: l.recipient_name || '',
        subject: l.subject || '', letter_date: l.letter_date,
        event_start: l.event_start, event_end: l.event_end, location: l.location || '',
        form_data: l.form_data || {}, status: l.status,
        template_id: l.template_id || null, body_snapshot: l.body_snapshot || null,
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
      // Daftar Surat Keluar: metadata agenda seluruh sekolah untuk semua
      // pengguna login (SQL 06). Bila RPC belum ada, pakai surat yang
      // termuat saja agar aplikasi tetap jalan.
      try {
        const agenda = await this.sbFetch('/rest/v1/rpc/tu_outgoing_agenda', {
          method: 'POST', body: {}
        });
        this.state.agenda = (agenda || []).map((r) => Object.assign({}, r, {
          unit_name: r.unit_name || (this.unitBySlug(r.unit_slug) || {}).name || r.unit_slug,
          creator_name: r.creator_name || 'Pembuat'
        }));
      } catch (e) {
        this.syncAgendaFromLetters();
      }
      // Surat masuk hanya untuk Staff/Admin TU (RLS mengembalikan
      // kosong untuk guru). Gagal muat tidak menggagalkan aplikasi.
      try {
        const incoming = await this.sbFetch(
          '/rest/v1/tu_incoming_letters?select=*&order=received_date.desc,created_at.desc');
        this.state.incoming = incoming.map((x) => Object.assign({
          agenda_number: null, agenda_year: null, origin_number: '',
          addressed_to: '', disposition_note: '', status: 'baru',
          scan_name: '', scan_mime: '', scan_data: null, recorded_by_name: ''
        }, x));
      } catch (e) {
        this.state.incoming = [];
      }
      // Menu Pengguna hanya Admin TU: muat daftar profilnya sekalian.
      if (this.user.role === 'admin_tu') {
        try { await this.loadUsers(); } catch (e) { this.state.users = []; }
      } else {
        this.state.users = [];
      }
      await this.resolveAssets();
    },

    /* ---------- aset tanda tangan & stempel ---------- */
    /* signature_path/stamp_path berisi dataURL di Mode Demo dan jalur
     * Storage di Mode Supabase. signature_url/stamp_url adalah dataURL
     * siap tampil (hasil signed URL yang diunduh), agar pratinjau dan
     * ekspor PDF/JPG tidak terhalang CORS. */
    async resolveAssets() {
      const targets = [];
      this.state.units.forEach((u) => {
        targets.push([u, 'stamp_path', 'stamp_url']);
        if (u.letterhead) targets.push([u.letterhead, 'logo_path', 'logo_url']);
      });
      this.state.signatories.forEach((s) => targets.push([s, 'signature_path', 'signature_url']));
      await Promise.all(targets.map(async ([obj, pathKey, urlKey]) => {
        const path = obj[pathKey];
        if (!path) { obj[urlKey] = null; return; }
        if (String(path).startsWith('data:')) { obj[urlKey] = path; return; }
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
      if (kind === 'kop-logo') {
        target.letterhead = normalizeLetterhead(target.letterhead);
        target.letterhead.logo = 'provinsi-jawa-timur';
      }
      if (this.mode === 'demo') {
        if (kind === 'kop-logo') {
          target.letterhead.logo_path = dataUrl;
          target.letterhead.logo_url = dataUrl;
        } else {
          target[pathKey] = dataUrl;
          target[urlKey] = dataUrl;
        }
        this.demoSave();
        return;
      }
      const path = kind === 'stamp'
        ? 'aset/stempel/' + target.slug + '.png'
        : kind === 'kop-logo'
          ? 'aset/logo-kop/' + target.slug + '.png'
          : 'aset/tanda-tangan/' + target.id + '.png';
      const blob = await (await fetch(dataUrl)).blob();
      await this.sbFetch('/storage/v1/object/surat-smancar/' + path, {
        method: 'POST',
        headers: { 'Content-Type': 'image/png', 'x-upsert': 'true' },
        body: blob
      });
      const table = kind === 'signature' ? 'tu_signatories' : 'tu_units';
      try {
        const patch = kind === 'kop-logo'
          ? { letterhead: Object.assign({}, target.letterhead, { logo_path: path }) }
          : { [pathKey]: path };
        await this.sbFetch('/rest/v1/' + table + '?id=eq.' + target.id, {
          method: 'PATCH', body: patch
        });
      } catch (e) {
        throw new Error('Gambar terunggah, tetapi kolom ' + pathKey
          + ' belum ada di database. Jalankan file supabase/03-tanda-tangan-stempel.sql '
          + 'di SQL Editor Supabase, lalu unggah ulang. (' + e.message + ')');
      }
      if (kind === 'kop-logo') {
        target.letterhead.logo_path = path;
        target.letterhead.logo_url = dataUrl;
      } else {
        target[pathKey] = path;
        target[urlKey] = dataUrl;
      }
    },
    async deleteAsset(kind, target) {
      const pathKey = kind === 'stamp' ? 'stamp_path' : 'signature_path';
      const urlKey = kind === 'stamp' ? 'stamp_url' : 'signature_url';
      if (kind === 'kop-logo') {
        target.letterhead = normalizeLetterhead(target.letterhead);
        target.letterhead.logo = 'provinsi-jawa-timur';
      }
      if (this.mode === 'demo') {
        if (kind === 'kop-logo') {
          target.letterhead.logo_path = '';
          target.letterhead.logo_url = '';
        } else {
          target[pathKey] = null;
          target[urlKey] = null;
        }
        this.demoSave();
        return;
      }
      const path = kind === 'kop-logo' ? target.letterhead.logo_path : target[pathKey];
      const table = kind === 'signature' ? 'tu_signatories' : 'tu_units';
      const patch = kind === 'kop-logo'
        ? { letterhead: Object.assign({}, target.letterhead, { logo_path: '' }) }
        : { [pathKey]: null };
      await this.sbFetch('/rest/v1/' + table + '?id=eq.' + target.id, {
        method: 'PATCH', body: patch
      });
      if (path && !path.startsWith('data:')) {
        try {
          await this.sbFetch('/storage/v1/object/surat-smancar/' + path, { method: 'DELETE' });
        } catch (e) { /* berkas yatim tidak menghalangi penghapusan */ }
      }
      if (kind === 'kop-logo') {
        target.letterhead.logo_path = '';
        target.letterhead.logo_url = '';
      } else {
        target[pathKey] = null;
        target[urlKey] = null;
      }
    },

    /* ---------- init ---------- */
    async init() {
      if (this.mode === 'demo') {
        const seed = this.demoLoad();
        this.state.units = seed.units; this.state.codes = seed.codes;
        this.state.signatories = seed.signatories; this.state.letters = seed.letters;
        this.state.templates = (seed.templates || this.clone(D.TEMPLATES))
          .map((t) => normalizeTemplate(t, D.TEMPLATES.find((m) => m.slug === t.slug)));
        this.state.incoming = seed.incoming || [];
        this.state.counters = seed.counters || {};
        this.state.users = seed.users || D.seedUsers();
        this.syncAgendaFromLetters();
        this.user = this.clone(this.state.users.find((u) => u.role === (seed.role || 'guru')
          && u.is_active !== false) || D.DEMO_USERS[seed.role || 'guru']);
        await this.resolveAssets();
        return;
      }
      this.state.templates = this.clone(D.TEMPLATES).map((t) => normalizeTemplate(t));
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
        location: letter.location, form_data: letter.form_data,
        body_snapshot: letter.body_snapshot || null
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
      // Bekukan redaksi hasil jadi sebelum diajukan. Pengajuan ulang
      // sesudah revisi memperbarui snapshot dengan isian terbaru.
      const tpl = this.templateBySlug(letter.template_slug);
      if (tpl && window.TU_LETTER) {
        letter.body_snapshot = window.TU_LETTER.makeSnapshot(letter, tpl, this);
      }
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

    /* Jalur utama TU sebagai pembuat surat: kunci nomor lalu setujui
     * langsung memakai RPC yang sudah ada berurutan, tanpa SQL baru.
     * tu_submit_letter mengunci nomor (status diajukan), lalu
     * tu_transition_letter menyetujui (disetujui_tu) oleh TU yang sama;
     * riwayat status mencatat kedua langkah apa adanya. Bila langkah
     * kedua gagal, surat tetap diajukan bernomor (tidak dobel nomor)
     * dan kegagalannya dilaporkan jujur ke pemanggil. */
    async submitAndApproveLetter(letter) {
      const submitted = await this.submitLetter(letter);
      try {
        const approved = await this.transitionLetter(submitted, 'disetujui_tu',
          'Dibuat dan disetujui langsung oleh ' + this.user.full_name
          + ' (' + (D.ROLES[this.user.role] || this.user.role) + ') sebagai pembuat surat TU.');
        return { letter: approved, approved: true, error: null };
      } catch (e) {
        return { letter: this.letterById(submitted.id) || submitted,
          approved: false, error: e.message };
      }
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



    /* ---------- impor agenda surat keluar lama (Admin TU) ---------- */
    async importAgenda(rows) {
      const ready = (rows || []).filter((r) => r.import_state === 'siap');
      if (!ready.length) throw new Error('Tidak ada baris siap impor. Periksa pratinjau baris bermasalah/duplikat.');
      if (this.mode === 'supabase') {
        let result;
        try {
          result = await this.sbFetch('/rest/v1/rpc/tu_import_outgoing_letters', {
            method: 'POST',
            body: { p_rows: ready.map((r) => ({
              number_full: r.number_full, letter_date: r.letter_date,
              unit_slug: r.unit_slug, subject: r.subject,
              recipient_name: r.recipient_name, creator_name: r.creator_name,
              status: r.status, classification_code: r.classification_code,
              activity_code: r.activity_code
            })) }
          });
        } catch (e) {
          if (/tu_import_outgoing_letters|function|creator_name|imported_at/i.test(e.message)) {
            throw new Error('Fungsi impor agenda belum ada di database. '
              + 'Jalankan supabase/06-surat-keluar-impor-agenda.sql di SQL Editor Supabase, lalu coba lagi. (' + e.message + ')');
          }
          throw e;
        }
        await this.sbLoadAll();
        return result || { inserted: ready.length, skipped_duplicates: 0 };
      }
      // Mode Demo: masuk sebagai riwayat lama di data lokal.
      const existing = new Set(this.state.letters
        .map((l) => String(l.number_full || '').trim().toLowerCase()).filter(Boolean));
      let inserted = 0;
      let skipped = 0;
      ready.forEach((r) => {
        const key = String(r.number_full).trim().toLowerCase();
        if (existing.has(key)) { skipped++; return; }
        existing.add(key);
        const unit = this.unitBySlug(r.unit_slug);
        if (!unit) { skipped++; return; }
        if (r.classification_code
          && !this.state.codes.some((c) => c.unit_slug === r.unit_slug && c.code === r.classification_code)) {
          this.state.codes.push({
            id: 'kode-' + this.uid().slice(0, 8), unit_slug: r.unit_slug,
            code: r.classification_code,
            label: 'Diimpor dari agenda lama (label menunggu konfirmasi TU)'
          });
        }
        const letter = {
          id: 'impor-' + this.uid().slice(0, 12), _isNew: false,
          unit_slug: r.unit_slug, template_slug: 'surat-umum',
          classification_code: r.classification_code || '',
          activity_code: r.activity_code || '',
          created_by: this.user.id,
          creator_name: r.creator_name || 'Pembuat',
          creator_phone: '', applicant_role: '',
          recipient_name: r.recipient_name || '', subject: r.subject || '',
          letter_date: r.letter_date,
          event_start: null, event_end: null, location: 'SMA Negeri 1 Bancar',
          form_data: { activity: r.subject || '', sifat: 'penting', imported: true },
          participants: [], body_snapshot: null,
          status: r.status || 'diarsipkan',
          series_key: null,
          sequence_number: r.is_decimal ? null : (r.sequence_number || null),
          number_full: r.number_full,
          history: [{
            from_status: null, to_status: r.status || 'diarsipkan',
            changed_by_name: this.user.full_name,
            note: 'Diimpor dari agenda surat keluar lama.',
            created_at: new Date().toISOString()
          }],
          reviews: [], files: [],
          cancel_reason: r.status === 'batal' ? 'Diimpor dari agenda lama.' : null,
          submitted_at: r.letter_date + 'T00:00:00.000Z',
          created_at: new Date().toISOString(), updated_at: new Date().toISOString()
        };
        letter.series_key = this.demoSeriesKey(unit, letter);
        this.state.letters.push(letter);
        // Penghitung berikutnya mengikuti nomor urut tertinggi hasil impor
        // (nomor sisipan desimal 138.2 dihitung sebagai 138).
        if (r.sequence_floor) {
          const keyCounter = letter.series_key;
          this.state.counters[keyCounter] = Math.max(
            this.state.counters[keyCounter] || 0, r.sequence_floor);
        }
        inserted++;
      });
      this.demoSave();
      return { inserted, skipped_duplicates: skipped };
    },

    /* ---------- CRUD template surat (Admin TU) ---------- */
    validateTemplateData(data) {
      const name = String(data.name || '').trim();
      if (!name) throw new Error('Nama template wajib diisi.');
      const units = (data.units || []).filter((u) => this.unitBySlug(u));
      if (!units.length) throw new Error('Pilih minimal satu unit penerbit yang boleh memakai template ini.');
      if (!String(data.body || '').trim()) throw new Error('Paragraf isi template wajib diisi.');
      const fields = (data.fields || []).map((f) => ({
        key: String(f.key || '').trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_'),
        label: String(f.label || '').trim(),
        type: ['text', 'textarea', 'date', 'select', 'list'].includes(f.type) ? f.type : 'text',
        required: !!f.required,
        placeholder: String(f.placeholder || '').trim(),
        options: Array.isArray(f.options)
          ? f.options.map((o) => String(o).trim()).filter(Boolean)
          : String(f.options || '').split('\n').map((o) => o.trim()).filter(Boolean)
      }));
      const seen = new Set();
      fields.forEach((f) => {
        if (!f.key || !f.label) throw new Error('Setiap field khusus wajib mempunyai nama penanda dan label.');
        if (seen.has(f.key)) throw new Error('Nama penanda field "' + f.key + '" dipakai dua kali. Buat nama yang berbeda.');
        seen.add(f.key);
        if (f.type === 'select' && !f.options.length) {
          throw new Error('Field pilihan "' + f.label + '" wajib mempunyai minimal satu pilihan.');
        }
      });
      const clean = normalizeTemplate({
        slug: data.slug || slugifyTemplate(name),
        name,
        description: String(data.description || '').trim(),
        units,
        code: String(data.code || '').trim(),
        sifat: data.sifat || 'penting',
        meta_label: data.meta_label === 'Hal' ? 'Hal' : 'Perihal',
        meta_style: ['standar', 'pemberitahuan', 'judul', 'spd'].includes(data.meta_style)
          ? data.meta_style : (data.titled ? 'judul' : 'standar'),
        signatory_mode: data.signatory_mode === 'none' ? 'none' : 'unit',
        opening: String(data.opening || '').trim(),
        body: String(data.body || '').trim(),
        closing: String(data.closing || '').trim(),
        show_detail_table: data.show_detail_table !== false,
        participants_mode: ['wajib', 'pilihan', 'tidak'].includes(data.participants_mode)
          ? data.participants_mode : 'pilihan',
        titled: !!data.titled,
        is_active: data.is_active !== false,
        sort_order: Number(data.sort_order) || 99,
        fields
      });
      if (window.TU_LETTER) {
        const unknown = window.TU_LETTER.unknownPlaceholders(clean);
        if (unknown.length) {
          throw new Error('Penanda tidak dikenal: '
            + unknown.map((k) => '{' + k + '}').join(', ')
            + '. Gunakan tombol penanda yang tersedia atau tambahkan field khusus dengan nama itu.');
        }
      }
      return clean;
    },

    async saveTemplate(data) {
      const clean = this.validateTemplateData(data);
      const existing = data.slug ? this.templateBySlug(data.slug) : null;
      if (!data.slug) {
        let slug = clean.slug;
        let n = 2;
        while (this.templateBySlug(slug)) { slug = clean.slug + '-' + n; n++; }
        clean.slug = slug;
      }
      if (this.mode === 'demo') {
        clean.db_ids = existing ? (existing.db_ids || {}) : {};
        const i = this.state.templates.findIndex((t) => t.slug === clean.slug);
        if (i >= 0) this.state.templates[i] = clean;
        else this.state.templates.push(clean);
        this.state.templates.sort((a, b) => (a.sort_order || 99) - (b.sort_order || 99));
        this.demoSave();
        return clean;
      }
      // Supabase: satu baris per unit penerbit.
      const dbIds = Object.assign({}, existing ? existing.db_ids : {});
      const removedUnits = Object.keys(dbIds).filter((u) => !clean.units.includes(u));
      for (const unitSlug of removedUnits) {
        const used = this.state.letters.some((l) => l.template_slug === clean.slug
          && l.unit_slug === unitSlug);
        if (used) {
          throw new Error('Unit ' + unitSlug + ' tidak dapat dilepas dari template ini '
            + 'karena sudah ada surat unit tersebut yang memakainya. Nonaktifkan template bila tidak dipakai lagi.');
        }
        await this.sbFetch('/rest/v1/tu_templates?id=eq.' + dbIds[unitSlug], { method: 'DELETE' });
        delete dbIds[unitSlug];
      }
      for (const unitSlug of clean.units) {
        const unit = this.unitBySlug(unitSlug);
        const payload = {
          unit_id: unit.id, slug: clean.slug, name: clean.name,
          description: clean.description || null,
          fields: clean.fields, body_template: clean.body,
          opening: clean.opening, closing: clean.closing,
          default_code: clean.code, default_sifat: clean.sifat,
          meta_label: clean.meta_label, meta_style: clean.meta_style,
          signatory_mode: clean.signatory_mode, show_detail_table: clean.show_detail_table,
          participants_mode: clean.participants_mode, titled: clean.titled,
          requires_participants: clean.participants_mode === 'wajib',
          sort_order: clean.sort_order, is_active: clean.is_active
        };
        try {
          if (dbIds[unitSlug]) {
            await this.sbFetch('/rest/v1/tu_templates?id=eq.' + dbIds[unitSlug],
              { method: 'PATCH', body: payload });
          } else {
            const rows = await this.sbFetch('/rest/v1/tu_templates', {
              method: 'POST', headers: { Prefer: 'return=representation' }, body: payload
            });
            dbIds[unitSlug] = rows[0].id;
          }
        } catch (e) {
          if (/meta_style|signatory_mode/i.test(e.message)) {
            /* SQL 07 belum di-Run: simpan tanpa kolom gaya baru agar
             * editor template lama tetap bekerja. */
            const retryPayload = Object.assign({}, payload);
            delete retryPayload.meta_style;
            delete retryPayload.signatory_mode;
            if (dbIds[unitSlug]) {
              await this.sbFetch('/rest/v1/tu_templates?id=eq.' + dbIds[unitSlug],
                { method: 'PATCH', body: retryPayload });
            } else {
              const rows = await this.sbFetch('/rest/v1/tu_templates', {
                method: 'POST', headers: { Prefer: 'return=representation' }, body: retryPayload
              });
              dbIds[unitSlug] = rows[0].id;
            }
          } else if (/opening|closing|default_code|default_sifat|meta_label|show_detail_table|participants_mode|titled/i.test(e.message)) {
            throw new Error('Kolom template CRUD belum ada di database. '
              + 'Jalankan supabase/05-template-crud.sql di SQL Editor Supabase, lalu coba lagi. (' + e.message + ')');
          }
          throw e;
        }
      }
      clean.db_ids = dbIds;
      const i = this.state.templates.findIndex((t) => t.slug === clean.slug);
      if (i >= 0) this.state.templates[i] = clean;
      else this.state.templates.push(clean);
      this.state.templates.sort((a, b) => (a.sort_order || 99) - (b.sort_order || 99));
      return clean;
    },

    async deleteTemplate(slug) {
      const row = this.templateBySlug(slug);
      if (!row) throw new Error('Template tidak ditemukan.');
      const used = this.state.letters.some((l) => l.template_slug === slug);
      if (used) {
        throw new Error('Template "' + row.name + '" sudah dipakai surat yang tercatat, '
          + 'jadi tidak dapat dihapus. Nonaktifkan saja agar tidak dipilih lagi; '
          + 'surat lama tetap terbaca dari snapshot redaksinya.');
      }
      if (this.mode === 'demo') {
        this.state.templates = this.state.templates.filter((t) => t.slug !== slug);
        this.demoSave();
        return row;
      }
      for (const id of Object.values(row.db_ids || {})) {
        await this.sbFetch('/rest/v1/tu_templates?id=eq.' + id, { method: 'DELETE' });
      }
      this.state.templates = this.state.templates.filter((t) => t.slug !== slug);
      return row;
    },

    async deleteDraft(letter) {
      if (!letter || letter.status !== 'draft') {
        throw new Error('Hanya draft yang dapat dihapus. Surat yang sudah diajukan tidak dapat dihapus.');
      }
      if (letter.created_by !== this.user.id) {
        throw new Error('Draft ini milik pengguna lain.');
      }
      if (this.mode === 'demo' || letter._isNew) {
        this.state.letters = this.state.letters.filter((l) => l.id !== letter.id);
        if (this.mode === 'demo') this.demoSave();
        return letter;
      }
      await this.sbFetch('/rest/v1/tu_letter_participants?letter_id=eq.' + letter.id,
        { method: 'DELETE' });
      await this.sbFetch('/rest/v1/tu_letters?id=eq.' + letter.id, { method: 'DELETE' });
      this.state.letters = this.state.letters.filter((l) => l.id !== letter.id);
      return letter;
    },

    /* ---------- CRUD master data (Admin TU) ---------- */
    async saveSignatory(data) {
      const clean = {
        unit_slug: data.unit_slug,
        position_label: String(data.position_label || '').trim(),
        person_name: String(data.person_name || '').trim(),
        rank_grade: String(data.rank_grade || '').trim(),
        nip: this.cleanNip(data.nip),
        sort_order: Number(data.sort_order) || 1,
        is_active: data.is_active !== false
      };
      if (!clean.position_label) throw new Error('Jabatan penandatangan wajib diisi.');
      if (!this.unitBySlug(clean.unit_slug)) throw new Error('Unit penandatangan tidak ditemukan.');
      if (this.mode === 'demo') {
        let row = data.id ? this.state.signatories.find((x) => x.id === data.id) : null;
        if (row) Object.assign(row, clean, { rank_label: clean.rank_grade });
        else {
          row = Object.assign({
            id: 'ttd-' + this.uid().slice(0, 8), signature_path: null,
            signature_url: null, signature_width: 150
          }, clean, { rank_label: clean.rank_grade });
          this.state.signatories.push(row);
        }
        this.demoSave();
        return row;
      }
      const unit = this.unitBySlug(clean.unit_slug);
      const payload = {
        unit_id: unit.id, position_label: clean.position_label,
        person_name: clean.person_name || null, nip: clean.nip || null,
        rank_grade: clean.rank_grade || null, rank_label: clean.rank_grade || null,
        sort_order: clean.sort_order, is_active: clean.is_active
      };
      const send = async (body) => {
        if (data.id) {
          const rows = await this.sbFetch('/rest/v1/tu_signatories?id=eq.' + data.id, {
            method: 'PATCH', headers: { Prefer: 'return=representation' }, body
          });
          return rows[0];
        }
        const rows = await this.sbFetch('/rest/v1/tu_signatories', {
          method: 'POST', headers: { Prefer: 'return=representation' }, body
        });
        return rows[0];
      };
      let saved;
      try {
        saved = await send(payload);
      } catch (e) {
        if (!/rank_grade/i.test(e.message)) throw e;
        const fallback = Object.assign({}, payload);
        delete fallback.rank_grade;
        saved = await send(fallback);
        saved.rank_grade = clean.rank_grade;
        saved._rankWarning = 'Pangkat/golongan tersimpan di layar ini, tetapi kolom rank_grade belum ada di database. Jalankan supabase/04-pangkat-crud-surat-masuk.sql agar tersimpan permanen.';
      }
      const row = Object.assign({}, saved, {
        unit_slug: clean.unit_slug, rank_grade: saved.rank_grade || clean.rank_grade,
        nip: this.cleanNip(saved.nip),
        signature_url: data.id
          ? (this.state.signatories.find((x) => x.id === data.id) || {}).signature_url || null
          : null
      });
      const i = this.state.signatories.findIndex((x) => x.id === row.id);
      if (i >= 0) this.state.signatories[i] = row; else this.state.signatories.push(row);
      return row;
    },

    async deleteSignatory(id) {
      const row = this.state.signatories.find((x) => x.id === id);
      if (!row) throw new Error('Penandatangan tidak ditemukan.');
      // Penandatangan yang sudah mempunyai tanda tangan terunggah dianggap
      // sudah dipakai surat: dinonaktifkan, bukan dihapus, agar surat lama
      // dan arsipnya tidak berubah.
      if (row.signature_path) {
        row.is_active = false;
        if (this.mode === 'demo') this.demoSave();
        else {
          await this.sbFetch('/rest/v1/tu_signatories?id=eq.' + id, {
            method: 'PATCH', body: { is_active: false }
          });
        }
        return { deactivated: true, row };
      }
      if (this.mode === 'demo') {
        this.state.signatories = this.state.signatories.filter((x) => x.id !== id);
        this.demoSave();
      } else {
        await this.sbFetch('/rest/v1/tu_signatories?id=eq.' + id, { method: 'DELETE' });
        this.state.signatories = this.state.signatories.filter((x) => x.id !== id);
      }
      return { deactivated: false, row };
    },

    async saveCode(data) {
      const clean = {
        unit_slug: data.unit_slug,
        code: String(data.code || '').trim(),
        label: String(data.label || '').trim(),
        is_active: data.is_active !== false
      };
      if (!clean.code) throw new Error('Kode klasifikasi wajib diisi.');
      if (!clean.label) throw new Error('Label kode klasifikasi wajib diisi.');
      const unit = this.unitBySlug(clean.unit_slug);
      if (!unit) throw new Error('Unit kode klasifikasi tidak ditemukan.');
      const dup = this.state.codes.find((c) => c.unit_slug === clean.unit_slug
        && c.code.toLowerCase() === clean.code.toLowerCase() && c.id !== data.id);
      if (dup) throw new Error('Kode ' + clean.code + ' sudah ada pada unit ' + unit.name + '. Kode harus unik per unit.');
      if (this.mode === 'demo') {
        let row = data.id ? this.state.codes.find((x) => x.id === data.id) : null;
        if (row) Object.assign(row, clean);
        else {
          row = Object.assign({ id: 'kode-' + this.uid().slice(0, 8) }, clean);
          this.state.codes.push(row);
        }
        this.demoSave();
        return row;
      }
      const payload = {
        unit_id: unit.id, code: clean.code, label: clean.label, is_active: clean.is_active
      };
      const rows = data.id
        ? await this.sbFetch('/rest/v1/tu_classification_codes?id=eq.' + data.id, {
          method: 'PATCH', headers: { Prefer: 'return=representation' }, body: payload })
        : await this.sbFetch('/rest/v1/tu_classification_codes', {
          method: 'POST', headers: { Prefer: 'return=representation' }, body: payload });
      const row = Object.assign({}, rows[0], { unit_slug: clean.unit_slug });
      const i = this.state.codes.findIndex((x) => x.id === row.id);
      if (i >= 0) this.state.codes[i] = row; else this.state.codes.push(row);
      return row;
    },

    async deleteCode(id) {
      const row = this.state.codes.find((x) => x.id === id);
      if (!row) throw new Error('Kode klasifikasi tidak ditemukan.');
      const used = this.state.letters.some((l) => l.unit_slug === row.unit_slug
        && l.classification_code === row.code);
      if (used) {
        throw new Error('Kode ' + row.code + ' sudah dipakai surat yang tercatat, jadi tidak dapat dihapus. '
          + 'Ubah labelnya saja bila perlu, agar buku agenda lama tetap terbaca.');
      }
      if (this.mode === 'demo') {
        this.state.codes = this.state.codes.filter((x) => x.id !== id);
        this.demoSave();
      } else {
        await this.sbFetch('/rest/v1/tu_classification_codes?id=eq.' + id, { method: 'DELETE' });
        this.state.codes = this.state.codes.filter((x) => x.id !== id);
      }
      return row;
    },

    async saveUnit(data) {
      const name = String(data.name || '').trim();
      if (!name) throw new Error('Nama unit wajib diisi.');
      const slug = data.id
        ? (this.state.units.find((u) => u.id === data.id) || {}).slug
        : name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (!slug) throw new Error('Nama unit tidak menghasilkan slug yang valid.');
      const dup = this.state.units.find((u) => u.slug === slug && u.id !== data.id);
      if (dup) throw new Error('Unit dengan nama serupa sudah ada (' + dup.name + ').');
      const lines = String(data.letterhead_lines || '').split('\n')
        .map((x) => x.trim()).filter(Boolean);
      const existingUnit = data.id
        ? this.state.units.find((u) => u.id === data.id) : null;
      const existingLetterhead = existingUnit
        ? normalizeLetterhead(existingUnit.letterhead) : {};
      const clean = {
        slug, name,
        unit_code: String(data.unit_code || slug.toUpperCase()).trim(),
        number_pattern: String(data.number_pattern || '{nomor}/{unit}/{tahun}').trim(),
        wa_number: String(data.wa_number || '').trim(),
        letterhead: {
          lines: lines.length ? lines : [name.toUpperCase()],
          address: String(data.letterhead_address || '').trim(),
          contact: String(data.letterhead_contact || '').trim(),
          logo: slug === 'sekolah' ? 'provinsi-jawa-timur' : (existingLetterhead.logo || ''),
          logo_path: existingLetterhead.logo_path || '',
          logo_url: existingLetterhead.logo_url || ''
        }
      };
      if (!clean.number_pattern.includes('{nomor}')) {
        throw new Error('Pola nomor wajib memuat token {nomor}, misalnya {kode}/{nomor}/{unit}/{tahun}.');
      }
      if (this.mode === 'demo') {
        let row = data.id ? this.state.units.find((x) => x.id === data.id) : null;
        if (row) Object.assign(row, clean);
        else {
          row = Object.assign({
            id: 'unit-' + slug, sequence_scope: 'unit', reset_period: 'yearly',
            sequence_padding: 3, stamp_path: null, stamp_url: null, stamp_width: 110,
            is_active: true
          }, clean);
          this.state.units.push(row);
        }
        this.demoSave();
        return row;
      }
      const payload = {
        slug: clean.slug, name: clean.name, unit_code: clean.unit_code,
        number_pattern: clean.number_pattern, wa_number: clean.wa_number || null,
        letterhead: clean.letterhead
      };
      if (!data.id) {
        payload.sequence_scope = 'unit';
        payload.reset_period = 'yearly';
        payload.sequence_padding = 3;
      }
      const rows = data.id
        ? await this.sbFetch('/rest/v1/tu_units?id=eq.' + data.id, {
          method: 'PATCH', headers: { Prefer: 'return=representation' }, body: payload })
        : await this.sbFetch('/rest/v1/tu_units', {
          method: 'POST', headers: { Prefer: 'return=representation' }, body: payload });
      const existing = data.id ? this.state.units.find((x) => x.id === data.id) : null;
      const row = Object.assign({}, existing || {}, rows[0], clean, {
        stamp_url: existing ? existing.stamp_url : null
      });
      const i = this.state.units.findIndex((x) => x.id === row.id);
      if (i >= 0) this.state.units[i] = row; else this.state.units.push(row);
      return row;
    },

    async deleteUnit(id) {
      const row = this.state.units.find((x) => x.id === id);
      if (!row) throw new Error('Unit tidak ditemukan.');
      const reasons = [];
      if (this.state.letters.some((l) => l.unit_slug === row.slug)) reasons.push('surat keluar');
      if (this.state.templates.some((t) => t.units.includes(row.slug))) reasons.push('template');
      if (this.state.signatories.some((x) => x.unit_slug === row.slug)) reasons.push('penandatangan');
      if (this.state.codes.some((x) => x.unit_slug === row.slug)) reasons.push('kode klasifikasi');
      if (reasons.length) {
        throw new Error('Unit ' + row.name + ' tidak dapat dihapus karena masih mempunyai '
          + reasons.join(', ') + '. Hapus atau pindahkan data tersebut lebih dulu, '
          + 'atau cukup ubah nama dan nomor WA-nya.');
      }
      if (this.mode === 'demo') {
        this.state.units = this.state.units.filter((x) => x.id !== id);
        this.demoSave();
      } else {
        await this.sbFetch('/rest/v1/tu_units?id=eq.' + id, { method: 'DELETE' });
        this.state.units = this.state.units.filter((x) => x.id !== id);
      }
      return row;
    },

    /* ---------- surat masuk ---------- */
    nextAgendaNumber(year, exceptId) {
      const nums = this.state.incoming
        .filter((x) => Number(x.agenda_year) === Number(year) && x.id !== exceptId)
        .map((x) => Number(x.agenda_number) || 0);
      return (nums.length ? Math.max.apply(null, nums) : 0) + 1;
    },

    async saveIncoming(data, file) {
      const received = data.received_date || new Date().toISOString().slice(0, 10);
      const year = Number(received.slice(0, 4)) || new Date().getFullYear();
      let agenda = Number(data.agenda_number) || 0;
      if (!agenda) agenda = this.nextAgendaNumber(year, data.id);
      const dup = this.state.incoming.find((x) => Number(x.agenda_year) === year
        && Number(x.agenda_number) === agenda && x.id !== data.id);
      if (dup) {
        throw new Error('Nomor agenda masuk ' + agenda + ' tahun ' + year
          + ' sudah dipakai surat dari ' + dup.sender + '. Gunakan nomor lain.');
      }
      const clean = {
        agenda_number: agenda, agenda_year: year,
        incoming_number: String(agenda).padStart(3, '0') + '/' + year,
        received_date: received,
        letter_date: data.letter_date || null,
        origin_number: String(data.origin_number || '').trim(),
        sender: String(data.sender || '').trim(),
        subject: String(data.subject || '').trim(),
        sifat: data.sifat || 'biasa',
        addressed_to: String(data.addressed_to || '').trim(),
        disposition_note: String(data.disposition_note || '').trim(),
        status: data.status || 'baru'
      };
      if (!clean.sender) throw new Error('Pengirim/instansi surat masuk wajib diisi.');
      if (!clean.subject) throw new Error('Perihal surat masuk wajib diisi.');
      if (file && file.size > 15 * 1024 * 1024) {
        throw new Error('Berkas scan terlalu besar (maksimal 15 MB). Kecilkan dulu fotonya.');
      }

      if (this.mode === 'demo') {
        let row = data.id ? this.incomingById(data.id) : null;
        if (file) {
          if (file.size > 3 * 1024 * 1024) {
            throw new Error('Di Mode Demo scan maksimal 3 MB agar muat di penyimpanan perangkat.');
          }
          clean.scan_name = file.name;
          clean.scan_mime = file.type || '';
          clean.scan_data = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
          clean.storage_path = 'demo/' + file.name;
        }
        if (row) Object.assign(row, clean, { updated_at: new Date().toISOString() });
        else {
          row = Object.assign({
            id: 'masuk-' + this.uid().slice(0, 8), storage_path: null,
            scan_name: '', scan_mime: '', scan_data: null,
            recorded_by: this.user.id, recorded_by_name: this.user.full_name,
            created_at: new Date().toISOString(), updated_at: new Date().toISOString()
          }, clean);
          this.state.incoming.unshift(row);
        }
        this.demoSave();
        return row;
      }

      const payload = Object.assign({}, clean, { recorded_by: this.user.id });
      delete payload.scan_data;
      const send = async (body) => {
        const rows = data.id
          ? await this.sbFetch('/rest/v1/tu_incoming_letters?id=eq.' + data.id, {
            method: 'PATCH', headers: { Prefer: 'return=representation' }, body })
          : await this.sbFetch('/rest/v1/tu_incoming_letters', {
            method: 'POST', headers: { Prefer: 'return=representation' }, body });
        return rows[0];
      };
      let saved;
      try {
        saved = await send(payload);
      } catch (e) {
        if (/agenda_number|agenda_year|origin_number|addressed_to|disposition_note|status|scan_name|scan_mime/i.test(e.message)) {
          throw new Error('Kolom surat masuk belum lengkap di database. '
            + 'Jalankan supabase/04-pangkat-crud-surat-masuk.sql di SQL Editor Supabase, lalu coba lagi. (' + e.message + ')');
        }
        throw e;
      }
      if (file) {
        const path = 'masuk/' + saved.id + '/' + Date.now() + '-'
          + file.name.replace(/[^\w.\-]+/g, '_');
        await this.sbFetch('/storage/v1/object/surat-smancar/' + path, {
          method: 'POST',
          headers: { 'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'true' },
          body: file
        });
        const rows = await this.sbFetch('/rest/v1/tu_incoming_letters?id=eq.' + saved.id, {
          method: 'PATCH', headers: { Prefer: 'return=representation' },
          body: { storage_path: path, scan_name: file.name, scan_mime: file.type || null }
        });
        saved = rows[0];
      }
      const existing = data.id ? this.incomingById(data.id) : null;
      const row = Object.assign({ scan_data: null, recorded_by_name: this.user.full_name },
        existing || {}, saved);
      const i = this.state.incoming.findIndex((x) => x.id === row.id);
      if (i >= 0) this.state.incoming[i] = row; else this.state.incoming.unshift(row);
      return row;
    },

    async deleteIncoming(id) {
      const row = this.incomingById(id);
      if (!row) throw new Error('Surat masuk tidak ditemukan.');
      if (this.mode === 'demo') {
        this.state.incoming = this.state.incoming.filter((x) => x.id !== id);
        this.demoSave();
        return row;
      }
      await this.sbFetch('/rest/v1/tu_incoming_letters?id=eq.' + id, { method: 'DELETE' });
      this.state.incoming = this.state.incoming.filter((x) => x.id !== id);
      if (row.storage_path) {
        try {
          await this.sbFetch('/storage/v1/object/surat-smancar/' + row.storage_path,
            { method: 'DELETE' });
        } catch (e) { /* berkas yatim tidak menghalangi penghapusan catatan */ }
      }
      return row;
    },

    /* URL siap buka untuk scan surat masuk (signed URL di Supabase). */
    async incomingScanObjectUrl(item) {
      if (this.mode === 'demo') {
        if (!item.scan_data) throw new Error('Surat masuk ini belum mempunyai scan.');
        return item.scan_data;
      }
      if (!item.storage_path) throw new Error('Surat masuk ini belum mempunyai scan.');
      const signed = await this.sbFetch(
        '/storage/v1/object/sign/surat-smancar/' + item.storage_path,
        { method: 'POST', body: { expiresIn: 600 } });
      return CFG.SUPABASE_URL.replace(/\/$/, '') + '/storage/v1' + signed.signedURL;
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
              person_name: s.person_name || null, nip: this.cleanNip(s.nip) || null,
              rank_grade: s.rank_grade || s.rank_label || null,
              rank_label: s.rank_grade || s.rank_label || null,
              signature_width: s.signature_width || 150
            }
          });
        } catch (e) {
          await this.sbFetch('/rest/v1/tu_signatories?id=eq.' + s.id, {
            method: 'PATCH',
            body: { person_name: s.person_name || null, nip: this.cleanNip(s.nip) || null, rank_label: s.rank_grade || s.rank_label || null }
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

  function normalizeLetterhead(value) {
    const lh = value || {};
    let lines = Array.isArray(lh.lines) ? lh.lines.filter(Boolean) : [];
    let address = lh.address || '';
    let contact = lh.contact || '';
    if (!lines.length) {
      lines = [lh.line1, lh.line2, lh.line3, lh.line4].filter(Boolean);
    }
    if (!address) address = lh.address || '';
    if (!contact) {
      contact = [
        lh.phone ? 'Telepon ' + lh.phone : '',
        lh.email ? 'Pos-el: ' + lh.email : '',
        lh.website ? 'Laman: ' + lh.website : ''
      ].filter(Boolean).join(' · ');
    }
    /* Data unit lama dari seed sebelum template Admin TU 28 Desember
     * 2026 masih menyimpan kontak satu baris tanpa faksimile. Hanya
     * bawaan persis lama ini yang dinormalisasi ke kop resmi terbaru;
     * teks kop yang sudah diubah Admin tidak ditimpa. */
    const officialLines = [
      'PEMERINTAH PROVINSI JAWA TIMUR',
      'DINAS PENDIDIKAN',
      'SEKOLAH MENENGAH ATAS NEGERI 1 BANCAR'
    ];
    const isOfficialSchool = lines.join('|') === officialLines.join('|');
    if (isOfficialSchool
      && address === 'Jalan Desa Bancar-Ngampelrejo, Bancar, Tuban 62354'
      && contact === 'Telepon (0356) 4161711 · Pos-el: sman1.bancar@yahoo.co.id · Laman: https://sman1bancar.sch.id/') {
      address = 'Jalan Desa Bancar-Ngampelrejo, Bancar, Tuban 62354,';
      contact = 'Telepon (0356) 4161711, Faksimile: -,\n'
        + 'Pos-el: sman1.bancar@yahoo.co.id, Laman: https://sman1bancar.sch.id/';
    }
    return {
      lines, address, contact,
      logo: lh.logo || (isOfficialSchool ? 'provinsi-jawa-timur' : ''),
      logo_path: lh.logo_path || '',
      logo_url: lh.logo_url || ''
    };
  }

  window.TU_STORE = Store;
})();
