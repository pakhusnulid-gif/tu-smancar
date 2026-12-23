/* TU SMANCAR — antarmuka aplikasi (vanilla JS, tanpa build step). */
(function () {
  'use strict';
  const D = window.TU_DATA;
  const Store = window.TU_STORE;
  const L = window.TU_LETTER;
  const A = window.TU_ASSETS;
  const esc = L.esc;

  const ui = {
    route: 'dashboard',
    detailId: null,
    wizard: null,
    filters: { agendaUnit: '', agendaStatus: '', agendaSearch: '', myStatus: '', inboxStatus: 'diajukan' },
    drawerOpen: false,
    notifOpen: false
  };

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const isStaff = () => Store.user && ['staff_tu', 'admin_tu'].includes(Store.user.role);
  const isAdmin = () => Store.user && Store.user.role === 'admin_tu';
  const myLetters = () => Store.state.letters.filter((l) => l.created_by === Store.user.id);
  const inboxLetters = () => Store.state.letters
    .filter((l) => l.status !== 'draft')
    .sort((a, b) => String(a.event_start || '').localeCompare(String(b.event_start || '')));

  /* ---------- notifikasi lonceng ----------
   * Notifikasi diturunkan dari riwayat status surat (tu_letter_status_history
   * di mode Supabase, history lokal di mode demo), tanpa tabel baru. Status
   * terbaca disimpan lokal per pengguna/role. */
  const NOTIF_READ_PREFIX = 'tu-smancar-notif-read-v1:';
  function notifReadKey() {
    return NOTIF_READ_PREFIX + Store.mode + ':' + (Store.user ? Store.user.id : '-');
  }
  function notifReadIds() {
    try {
      const raw = localStorage.getItem(notifReadKey());
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (e) { return new Set(); }
  }
  function saveNotifReadIds(ids) {
    try { localStorage.setItem(notifReadKey(), JSON.stringify(Array.from(ids).slice(-300))); }
    catch (e) { /* abaikan */ }
  }
  function relTime(iso) {
    const t = new Date(iso).getTime();
    if (!t) return '';
    const diff = Date.now() - t;
    const menit = Math.floor(diff / 60000);
    if (menit < 1) return 'baru saja';
    if (menit < 60) return menit + ' menit lalu';
    const jam = Math.floor(menit / 60);
    if (jam < 24) return jam + ' jam lalu';
    const hari = Math.floor(jam / 24);
    if (hari === 1) return 'kemarin';
    if (hari < 7) return hari + ' hari lalu';
    return L.fmtDateShort(iso);
  }
  const NOTIF_TITLES_GURU = {
    perlu_revisi: 'Surat perlu revisi',
    disetujui_tu: 'Surat disetujui TU',
    menunggu_tanda_tangan: 'Menunggu tanda tangan',
    terbit: 'Surat terbit',
    batal: 'Nomor surat dibatalkan'
  };
  function notifications() {
    if (!Store.user) return [];
    const readIds = notifReadIds();
    const list = [];
    Store.state.letters.forEach((letter) => {
      (letter.history || []).forEach((h, idx) => {
        const id = letter.id + '|' + h.to_status + '|' + (h.created_at || idx);
        const actorIsMe = h.changed_by
          ? h.changed_by === Store.user.id
          : (h.changed_by_name && h.changed_by_name === Store.user.full_name);
        let title = null;
        let autoRead = false;
        if (isStaff() && h.to_status === 'diajukan' && letter.created_by !== Store.user.id) {
          title = h.from_status === 'perlu_revisi'
            ? 'Pengajuan diajukan ulang setelah revisi'
            : 'Pengajuan surat baru';
          // Pengajuan yang sudah diproses TU tidak lagi dihitung belum dibaca,
          // tetapi tetap tampil di daftar sebagai riwayat.
          autoRead = letter.status !== 'diajukan';
        } else if (letter.created_by === Store.user.id
          && NOTIF_TITLES_GURU[h.to_status] && !actorIsMe) {
          title = NOTIF_TITLES_GURU[h.to_status];
        }
        if (!title) return;
        const note = h.note && !/^Nomor terkunci/.test(h.note) ? h.note : '';
        list.push({
          id, letterId: letter.id, title, status: h.to_status,
          number: letter.number_full || 'Belum bernomor',
          subject: letter.subject || '(tanpa perihal)',
          creator: letter.creator_name || '',
          applicantRole: letter.applicant_role || '',
          note, createdAt: h.created_at || letter.updated_at || letter.created_at,
          read: autoRead || readIds.has(id)
        });
      });
    });
    return list
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, 30);
  }
  function unreadNotifCount() {
    return notifications().filter((n) => !n.read).length;
  }
  function markNotifRead(id) {
    const ids = notifReadIds();
    ids.add(id);
    saveNotifReadIds(ids);
  }
  function markAllNotifRead() {
    const ids = notifReadIds();
    notifications().forEach((n) => ids.add(n.id));
    saveNotifReadIds(ids);
  }
  function bellSVG() {
    return '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor"'
      + ' stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/>'
      + '<path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
  }
  function notifPanelHTML(list, unread) {
    if (!ui.notifOpen) return '';
    return '<div class="notif-scrim" data-notif-close></div>'
      + '<div class="notif-panel" role="dialog" aria-label="Notifikasi">'
      + '<div class="notif-head"><div><strong>Notifikasi</strong>'
      + '<div class="small muted">' + (unread
        ? unread + ' belum dibaca'
        : 'Semua sudah dibaca') + '</div></div>'
      + (list.length
        ? '<button class="btn btn-outline btn-sm" data-notif-read-all'
          + (unread ? '' : ' disabled') + '>Tandai semua dibaca</button>'
        : '')
      + '</div>'
      + (list.length
        ? '<div class="notif-list">' + list.map((n) =>
          '<button class="notif-item' + (n.read ? '' : ' unread') + '" data-notif-item="'
          + esc(n.id) + '" data-notif-letter="' + esc(n.letterId) + '">'
          + '<span class="notif-dot" aria-hidden="true"></span>'
          + '<span class="notif-body">'
          + '<span class="notif-title">' + esc(n.title) + '</span>'
          + '<span class="notif-summary"><span class="letter-number">' + esc(n.number)
          + '</span> · ' + esc(n.subject) + '</span>'
          + (isStaff() && n.creator
            ? '<span class="notif-meta">Pengaju: ' + esc(n.creator)
              + (n.applicantRole ? ' (' + esc(n.applicantRole) + ')' : '') + '</span>' : '')
          + (n.note ? '<span class="notif-note">Catatan TU: ' + esc(n.note) + '</span>' : '')
          + '<span class="notif-time">' + esc(relTime(n.createdAt)) + '</span>'
          + '</span></button>').join('') + '</div>'
        : '<div class="notif-empty"><span class="big">' + bellSVG() + '</span>'
          + '<strong>Belum ada notifikasi</strong>'
          + '<span class="small muted">' + (isStaff()
            ? 'Pengajuan surat baru dari guru akan muncul di sini.'
            : 'Kabar keputusan Staff TU atas surat Anda akan muncul di sini.')
          + '</span></div>')
      + '</div>';
  }
  function notifBellHTML(list, unread) {
    return '<div class="notif-wrap">'
      + '<button class="notif-btn" data-action="notif-toggle" aria-expanded="' + ui.notifOpen
      + '" aria-label="Notifikasi' + (unread ? ', ' + unread + ' belum dibaca' : '') + '">'
      + bellSVG()
      + (unread ? '<span class="notif-badge">' + (unread > 99 ? '99+' : unread) + '</span>' : '')
      + '</button>'
      + '</div>';
  }

  function toast(msg, isError) {
    const el = document.createElement('div');
    el.className = 'toast' + (isError ? ' error' : '');
    el.textContent = msg;
    $('#toast-root').appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  function modal(opts) {
    const root = $('#modal-root');
    root.innerHTML = '<div class="modal-scrim" data-action="modal-scrim">'
      + '<div class="modal" role="dialog" aria-modal="true">'
      + '<h2>' + esc(opts.title) + '</h2>'
      + (opts.body || '')
      + '<div class="modal-actions">'
      + (opts.actions || [{ label: 'Tutup', className: 'btn-gold' }])
        .map((a, i) => '<button class="btn ' + (a.className || 'btn-outline')
          + '" data-modal-action="' + i + '">' + esc(a.label) + '</button>').join('')
      + '</div></div></div>';
    $$('[data-modal-action]', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = (opts.actions || [])[Number(btn.dataset.modalAction)];
        closeModal();
        if (action && action.onClick) action.onClick();
      });
    });
    $('.modal-scrim', root).addEventListener('click', (e) => {
      if (e.target.classList.contains('modal-scrim')) closeModal();
    });
  }
  function closeModal() { $('#modal-root').innerHTML = ''; }

  /* Minta catatan lewat modal; nilai dibaca sebelum modal ditutup. */
  function askNote(title, label) {
    return new Promise((resolve) => {
      const root = $('#modal-root');
      root.innerHTML = '<div class="modal-scrim"><div class="modal" role="dialog" aria-modal="true">'
        + '<h2>' + esc(title) + '</h2>'
        + '<label class="field"><span>' + esc(label) + '</span>'
        + '<textarea class="input" id="modal-note" rows="4"></textarea></label>'
        + '<div class="modal-actions">'
        + '<button class="btn btn-outline" id="note-cancel">Batal</button>'
        + '<button class="btn btn-gold" id="note-ok">Kirim</button>'
        + '</div></div></div>';
      $('#note-cancel').addEventListener('click', () => { closeModal(); resolve(null); });
      $('#note-ok').addEventListener('click', () => {
        const value = $('#modal-note').value.trim();
        closeModal();
        resolve(value);
      });
      $('#modal-note').focus();
    });
  }

  /* ---------- kerangka: sidebar, topbar, bottom nav ---------- */
  function menus() {
    const inboxCount = Store.state.letters.filter((l) => l.status === 'diajukan').length;
    const revisiCount = myLetters().filter((l) => l.status === 'perlu_revisi').length;
    const items = [{ route: 'dashboard', label: 'Dashboard', ico: '▦' }];
    if (isStaff()) {
      items.push({ route: 'inbox', label: 'Inbox Pengajuan', ico: '▤', badge: inboxCount });
      items.push({ route: 'agenda', label: 'Buku Agenda', ico: '☰' });
    } else {
      items.push({ route: 'surat-saya', label: 'Surat Saya', ico: '▤', badge: revisiCount });
      items.push({ route: 'agenda', label: 'Buku Agenda', ico: '☰' });
    }
    items.push({ route: 'template', label: 'Template Surat', ico: '▧' });
    if (isAdmin()) items.push({ route: 'pengaturan', label: 'Pengaturan Admin', ico: '⚙' });
    return items;
  }

  function renderShell() {
    const sidebar = $('#sidebar');
    const topbar = $('#topbar');
    const bottom = $('#bottom-nav');
    if (!Store.user) {
      sidebar.style.display = 'none';
      bottom.style.display = 'none';
      topbar.innerHTML = '';
      $('#notif-root').innerHTML = '';
      return;
    }
    sidebar.style.display = '';
    bottom.style.display = '';
    const items = menus();
    sidebar.innerHTML =
      '<div class="brand"><img src="assets/logo.svg" alt="Logo SMA Negeri 1 Bancar">'
      + '<div><div class="brand-name">TU SMANCAR</div>'
      + '<div class="brand-sub">Surat-Menyurat<br>SMA Negeri 1 Bancar</div>'
      + '<div class="brand-motto">Satwika Bhakti Mayadnya</div></div></div>'
      + '<div class="nav-group"><div class="nav-group-title">Menu '
      + esc(D.ROLES[Store.user.role]) + '</div>'
      + items.map((m) =>
        '<button class="nav-item' + (ui.route === m.route ? ' active' : '')
        + '" data-nav="' + m.route + '"><span class="nav-ico">' + m.ico + '</span>'
        + esc(m.label)
        + (m.badge ? '<span class="nav-badge">' + m.badge + '</span>' : '')
        + '</button>').join('')
      + '</div>'
      + '<div class="nav-group"><div class="nav-group-title">Aksi Cepat</div>'
      + '<button class="nav-item" data-nav="buat"><span class="nav-ico">＋</span>Buat Surat</button>'
      + '<button class="nav-item" data-install-btn><span class="nav-ico">⬇</span>Pasang Aplikasi</button>'
      + '</div>'
      + '<div class="sidebar-foot"><div class="mode-label">'
      + (Store.mode === 'demo'
        ? '<strong>Mode Demo</strong> · data contoh fiktif tersimpan di perangkat ini.'
        : '<strong>Mode Supabase</strong> · terhubung ke database sekolah.')
      + '</div>'
      + (Store.mode === 'demo'
        ? '<button class="nav-item" data-action="reset-demo"><span class="nav-ico">↺</span>Atur Ulang Data Demo</button>'
        : '<button class="nav-item" data-action="logout"><span class="nav-ico">⎋</span>Keluar</button>')
      + '</div>';
    sidebar.classList.toggle('open', ui.drawerOpen);
    $('#drawer-scrim').hidden = !ui.drawerOpen;

    const notifList = notifications();
    const notifUnread = notifList.filter((n) => !n.read).length;
    // Panel dirender di root body agar posisi fixed-nya tidak terpengaruh
    // backdrop-filter topbar (yang menjadi containing block di HP).
    $('#notif-root').innerHTML = notifPanelHTML(notifList, notifUnread);
    const initials = Store.user.full_name.split(/\s+/).slice(0, 2)
      .map((w) => w[0]).join('').toUpperCase();
    topbar.innerHTML =
      '<button class="hamburger" data-action="drawer" aria-label="Buka menu">☰</button>'
      + '<div class="topbar-brand"><img src="assets/logo.svg" alt="">TU SMANCAR</div>'
      + '<div class="spacer"></div>'
      + (Store.mode === 'demo'
        ? '<div class="role-switch" role="group" aria-label="Pengalih role demo">'
          + Object.keys(D.ROLES).map((r) =>
            '<button data-role="' + r + '"' + (Store.user.role === r ? ' class="active"' : '')
            + '>' + esc({ guru: 'Guru', staff_tu: 'TU', admin_tu: 'Admin' }[r]) + '</button>').join('')
          + '</div>'
        : '')
      + notifBellHTML(notifList, notifUnread)
      + '<button class="btn btn-outline btn-sm" data-install-btn>Pasang Aplikasi</button>'
      + '<div class="user-chip"><div class="avatar">' + esc(initials) + '</div>'
      + '<div class="user-meta"><div class="name">' + esc(Store.user.full_name) + '</div>'
      + '<div class="role">' + esc(D.ROLES[Store.user.role])
      + (Store.mode === 'demo' ? ' · Mode Demo' : '') + '</div></div></div>';

    const bottomItems = [
      { route: 'dashboard', label: 'Dashboard', ico: '▦' },
      isStaff()
        ? { route: 'inbox', label: 'Inbox', ico: '▤', badge: items.find((i) => i.route === 'inbox')?.badge }
        : { route: 'surat-saya', label: 'Surat Saya', ico: '▤', badge: items.find((i) => i.route === 'surat-saya')?.badge },
      { route: 'buat', label: 'Buat Surat', ico: '＋', fab: true },
      { route: 'agenda', label: 'Agenda', ico: '☰' },
      { route: 'menu', label: 'Menu', ico: '≡' }
    ];
    bottom.innerHTML = bottomItems.map((m) =>
      '<button data-nav="' + m.route + '" class="'
      + (ui.route === m.route ? 'active ' : '') + (m.fab ? 'fab' : '') + '">'
      + '<span class="ico">' + m.ico + '</span>' + esc(m.label)
      + (m.badge ? '<span class="nav-badge">' + m.badge + '</span>' : '')
      + '</button>').join('');

    $$('[data-nav]').forEach((b) => b.addEventListener('click', () => navigate(b.dataset.nav)));
    const notifBtn = $('[data-action="notif-toggle"]', topbar);
    if (notifBtn) notifBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      ui.notifOpen = !ui.notifOpen;
      renderShell();
    });
    const notifPanel = $('.notif-panel');
    if (notifPanel) notifPanel.addEventListener('click', (e) => e.stopPropagation());
    const notifScrim = $('[data-notif-close]');
    if (notifScrim) notifScrim.addEventListener('click', () => {
      ui.notifOpen = false;
      renderShell();
    });
    const readAllBtn = $('[data-notif-read-all]');
    if (readAllBtn) readAllBtn.addEventListener('click', () => {
      markAllNotifRead();
      renderShell();
    });
    $$('[data-notif-item]').forEach((b) => b.addEventListener('click', () => {
      markNotifRead(b.dataset.notifItem);
      ui.notifOpen = false;
      openDetail(b.dataset.notifLetter);
    }));
    $$('[data-role]').forEach((b) => b.addEventListener('click', () => {
      Store.setDemoRole(b.dataset.role);
      ui.notifOpen = false;
      ui.route = 'dashboard';
      render();
      toast('Role demo diganti menjadi ' + D.ROLES[b.dataset.role] + '.');
    }));
    $$('[data-install-btn]').forEach((b) => b.addEventListener('click', () => window.TU_PWA.install()));
    const drawerBtn = $('[data-action="drawer"]');
    if (drawerBtn) drawerBtn.addEventListener('click', () => { ui.drawerOpen = true; renderShell(); });
    $('#drawer-scrim').onclick = () => { ui.drawerOpen = false; renderShell(); };
    const resetBtn = $('[data-action="reset-demo"]');
    if (resetBtn) resetBtn.addEventListener('click', () => {
      Store.resetDemo();
      Object.keys(localStorage)
        .filter((k) => k.startsWith(NOTIF_READ_PREFIX))
        .forEach((k) => localStorage.removeItem(k));
      ui.notifOpen = false;
      ui.route = 'dashboard';
      render();
      toast('Data demo diatur ulang.');
    });
    const logoutBtn = $('[data-action="logout"]');
    if (logoutBtn) logoutBtn.addEventListener('click', () => { Store.sbLogout(); render(); });
  }

  function navigate(route) {
    ui.drawerOpen = false;
    ui.notifOpen = false;
    if (route === 'menu') { ui.drawerOpen = true; renderShell(); return; }
    if (route === 'buat') { startWizard(); return; }
    ui.route = route;
    location.hash = '#/' + route;
    render();
  }

  /* ---------- komponen daftar ---------- */
  function badge(status) {
    return '<span class="badge b-' + status + '">' + esc(D.STATUS[status] || status) + '</span>';
  }
  function letterCard(l, actions) {
    const unit = Store.unitBySlug(l.unit_slug);
    return '<div class="letter-card"><div class="main">'
      + '<div><span class="unit-chip">' + esc(unit ? unit.name.toUpperCase() : l.unit_slug) + '</span> '
      + badge(l.status) + '</div>'
      + '<div class="letter-subject">' + esc(l.subject || '(tanpa perihal)') + '</div>'
      + '<div class="letter-number">' + esc(l.number_full || 'Belum bernomor (draft)') + '</div>'
      + '<div class="letter-meta-line">Kepada: ' + esc(l.recipient_name || '-')
      + ' · Pengaju: ' + esc(l.creator_name)
      + (l.applicant_role ? ' (' + esc(l.applicant_role) + ')' : '')
      + '<br>Kegiatan: ' + esc(L.fmtDate(l.event_start)) + ' · ' + esc(l.location || '-') + '</div>'
      + '</div><div class="letter-actions">' + (actions || '') + '</div></div>';
  }
  function detailBtn(l, label) {
    return '<button class="btn btn-outline btn-sm" data-detail="' + l.id + '">'
      + esc(label || 'Detail') + '</button>';
  }
  function bindDetailButtons(root) {
    $$('[data-detail]', root).forEach((b) =>
      b.addEventListener('click', () => openDetail(b.dataset.detail)));
  }
  function openDetail(id) {
    ui.detailId = id;
    ui.route = 'detail';
    location.hash = '#/surat/' + id;
    render();
  }

  /* ---------- dashboard ---------- */
  function viewDashboard() {
    const letters = Store.state.letters;
    const mine = myLetters();
    let stats;
    let focusTitle;
    let focusList;
    if (isStaff()) {
      const diajukan = letters.filter((l) => l.status === 'diajukan');
      stats = [
        { n: diajukan.length, label: 'Menunggu pemeriksaan TU', cls: 'gold' },
        { n: letters.filter((l) => l.status === 'perlu_revisi').length, label: 'Perlu revisi guru', cls: '' },
        { n: letters.filter((l) => l.status === 'menunggu_tanda_tangan').length, label: 'Menunggu tanda tangan', cls: '' },
        { n: letters.filter((l) => ['terbit', 'terkirim', 'diarsipkan'].includes(l.status)).length, label: 'Surat terbit/diarsipkan', cls: 'green' }
      ];
      focusTitle = 'Pengajuan yang menunggu pemeriksaan';
      focusList = diajukan;
    } else {
      stats = [
        { n: mine.filter((l) => l.status === 'draft').length, label: 'Draft belum diajukan', cls: '' },
        { n: mine.filter((l) => l.status === 'diajukan').length, label: 'Menunggu pemeriksaan TU', cls: '' },
        { n: mine.filter((l) => l.status === 'perlu_revisi').length, label: 'Perlu revisi', cls: 'red' },
        { n: mine.filter((l) => ['terbit', 'terkirim', 'diarsipkan'].includes(l.status)).length, label: 'Surat terbit', cls: 'green' }
      ];
      focusTitle = 'Yang perlu perhatian Anda';
      focusList = mine.filter((l) => ['perlu_revisi', 'draft', 'diajukan'].includes(l.status));
    }
    return '<h1>Dashboard ' + esc(D.ROLES[Store.user.role]) + '</h1>'
      + '<p class="muted">Selamat datang, ' + esc(Store.user.full_name) + '. '
      + (Store.mode === 'demo' ? 'Anda berada di <strong>Mode Demo</strong> dengan data contoh fiktif.' : '')
      + '</p>'
      + '<div class="grid grid-stats" style="margin:16px 0">'
      + stats.map((s) => '<div class="stat-card ' + s.cls + '"><div class="stat-num">'
        + s.n + '</div><div class="stat-label">' + esc(s.label) + '</div></div>').join('')
      + '</div>'
      + '<div class="toolbar"><h2 style="margin:0">' + esc(focusTitle) + '</h2><div class="spacer"></div>'
      + '<button class="btn btn-gold" data-nav="buat">＋ Buat Surat</button></div>'
      + (focusList.length
        ? '<div class="letter-list">' + focusList.slice(0, 6).map((l) =>
          letterCard(l, detailBtn(l, isStaff() && l.status === 'diajukan' ? 'Periksa' : 'Detail'))).join('') + '</div>'
        : '<div class="card empty"><span class="big">✓</span>Tidak ada yang menunggu. Semua beres.</div>');
  }

  /* ---------- wizard ---------- */
  function blankLetter() {
    const now = new Date();
    const event = new Date(now.getTime() + 3 * 86400000);
    event.setHours(8, 0, 0, 0);
    const end = new Date(event.getTime() + 4 * 3600000);
    return {
      id: Store.uid(), _isNew: true,
      unit_slug: 'sekolah', template_slug: 'permohonan-peminjaman',
      classification_code: '005', activity_code: '',
      created_by: Store.user.id, creator_name: Store.user.full_name,
      creator_phone: Store.user.phone || '', applicant_role: 'Panitia Kegiatan',
      recipient_name: '', subject: '', letter_date: now.toISOString().slice(0, 10),
      event_start: event.toISOString(), event_end: end.toISOString(),
      location: 'SMA Negeri 1 Bancar',
      form_data: { activity: '', extra: '' }, participants: [],
      status: 'draft', series_key: null, sequence_number: null, number_full: null,
      history: [], reviews: [], files: [], cancel_reason: null,
      submitted_at: null, created_at: now.toISOString(), updated_at: now.toISOString()
    };
  }
  function startWizard(existing, templateSlug) {
    const letter = existing ? Store.clone(existing) : blankLetter();
    if (templateSlug) {
      const t = Store.templateBySlug(templateSlug);
      if (t) {
        letter.template_slug = t.slug;
        letter.unit_slug = t.units[0];
        letter.classification_code = t.code || '';
        letter.subject = t.name;
      }
    }
    ui.wizard = { step: 1, letter };
    ui.route = 'buat';
    location.hash = '#/buat';
    render();
  }
  function wizardTemplate() {
    return Store.templateBySlug(ui.wizard.letter.template_slug) || {};
  }
  function readWizardForm() {
    const l = ui.wizard.letter;
    const get = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : null; };
    const map = {
      'f-recipient': 'recipient_name', 'f-subject': 'subject',
      'f-role': 'applicant_role', 'f-location': 'location',
      'f-activity-code': 'activity_code', 'f-code': 'classification_code'
    };
    Object.entries(map).forEach(([id, key]) => {
      const v = get(id);
      if (v !== null) l[key] = v;
    });
    const activity = get('f-activity');
    if (activity !== null) l.form_data.activity = activity;
    const extra = get('f-extra');
    if (extra !== null) l.form_data.extra = extra;
    const letterDate = get('f-letter-date');
    if (letterDate) l.letter_date = letterDate;
    const evDate = get('f-event-date');
    const evTime = get('f-event-time');
    const evEnd = get('f-event-end');
    if (evDate) {
      l.event_start = new Date(evDate + 'T' + (evTime || '08:00') + ':00').toISOString();
      l.event_end = new Date(evDate + 'T' + (evEnd || '12:00') + ':00').toISOString();
    }
    const rows = $$('.participant-row');
    if (rows.length || document.getElementById('participants-box')) {
      l.participants = rows.map((row) => ({
        full_name: $('.p-name', row).value.trim(),
        class_or_position: $('.p-class', row).value.trim(),
        organization_role: $('.p-role', row).value.trim()
      })).filter((p) => p.full_name);
    }
    return l;
  }
  function validateWizard(forSubmit) {
    const l = readWizardForm();
    const t = wizardTemplate();
    const errors = [];
    if (!l.subject) errors.push('Perihal wajib diisi.');
    if (!l.recipient_name) errors.push('Penerima wajib diisi.');
    if (!l.applicant_role) errors.push('Peran pengaju wajib diisi, misalnya Panitia P5.');
    if (!l.form_data.activity) errors.push('Nama kegiatan wajib diisi.');
    if (l.unit_slug === 'sekolah' && !l.classification_code) errors.push('Kode klasifikasi wajib dipilih.');
    if (l.unit_slug === 'osis' && !l.activity_code) errors.push('Kode kegiatan wajib diisi, misalnya LDK-OSIS.');
    if (forSubmit && t.requires_participants && !l.participants.length) {
      errors.push('Template ini wajib mempunyai lampiran daftar nama peserta/petugas.');
    }
    if (l.event_start && l.letter_date
      && l.event_start.slice(0, 10) < l.letter_date) {
      errors.push('Tanggal kegiatan lebih awal dari tanggal surat. Periksa kembali tanggalnya.');
    }
    return errors;
  }

  function viewWizard() {
    const w = ui.wizard;
    const l = w.letter;
    const t = wizardTemplate();
    const steps = ['Jenis Surat', 'Isi Surat', 'Lampiran', 'Pratinjau'];
    let body = '';
    if (w.step === 1) {
      body = '<h2>Pilih Unit Penerbit</h2><div class="choice-grid">'
        + Store.state.units.map((u) =>
          '<button class="choice' + (l.unit_slug === u.slug ? ' selected' : '')
          + '" data-unit="' + u.slug + '"><div class="t">' + esc(u.name) + '</div>'
          + '<div class="d">Pola nomor: ' + esc(u.number_pattern) + '</div></button>').join('')
        + '</div><h2 style="margin-top:22px">Pilih Template</h2><div class="choice-grid">'
        + Store.state.templates.filter((tpl) => tpl.units.includes(l.unit_slug)).map((tpl) =>
          '<button class="choice' + (l.template_slug === tpl.slug ? ' selected' : '')
          + '" data-template="' + tpl.slug + '"><div class="t">' + esc(tpl.name) + '</div>'
          + '<div class="d">' + esc(tpl.description || '') + '</div></button>').join('')
        + '</div>'
        + (l.unit_slug === 'sekolah'
          ? '<label class="field" style="margin-top:18px"><span>Kode Klasifikasi</span>'
            + '<select class="input" id="f-code">'
            + Store.state.codes.filter((c) => c.unit_slug === 'sekolah').map((c) =>
              '<option value="' + esc(c.code) + '"' + (l.classification_code === c.code ? ' selected' : '')
              + '>' + esc(c.code) + ' — ' + esc(c.label) + '</option>').join('')
            + '</select></label>'
          : '')
        + (l.unit_slug === 'osis'
          ? '<label class="field" style="margin-top:18px"><span>Kode Kegiatan</span>'
            + '<input class="input" id="f-activity-code" value="' + esc(l.activity_code)
            + '" placeholder="Contoh: LDK-OSIS"></label>'
          : '');
    } else if (w.step === 2) {
      const ev = l.event_start ? new Date(l.event_start) : new Date();
      const evEnd = l.event_end ? new Date(l.event_end) : ev;
      const pad = (n) => String(n).padStart(2, '0');
      body = '<h2>Isi Surat — ' + esc(t.name || '') + '</h2><div class="form-grid">'
        + '<label class="field"><span>Nama Pengaju</span><input class="input" value="'
        + esc(l.creator_name) + '" disabled></label>'
        + '<label class="field"><span>Peran Pengaju <span class="hint">(bukan jabatan struktural)</span></span>'
        + '<input class="input" id="f-role" value="' + esc(l.applicant_role)
        + '" placeholder="Contoh: Panitia P5"></label>'
        + '<label class="field"><span>Penerima Surat</span><input class="input" id="f-recipient" value="'
        + esc(l.recipient_name) + '" placeholder="Contoh: Bapak Camat Bancar"></label>'
        + '<label class="field"><span>Perihal</span><input class="input" id="f-subject" value="'
        + esc(l.subject) + '" placeholder="Contoh: Permohonan Peminjaman Tenda"></label>'
        + '<label class="field full"><span>Nama Kegiatan</span><input class="input" id="f-activity" value="'
        + esc(l.form_data.activity || '') + '" placeholder="Contoh: Gelar Karya P5"></label>'
        + '<label class="field full"><span>' + esc(t.extra_label || 'Keterangan tambahan') + '</span>'
        + '<textarea class="input" id="f-extra" rows="3">' + esc(l.form_data.extra || '') + '</textarea></label>'
        + '<label class="field"><span>Tanggal Surat</span><input type="date" class="input" id="f-letter-date" value="'
        + esc(l.letter_date) + '"></label>'
        + '<label class="field"><span>Tanggal Kegiatan</span><input type="date" class="input" id="f-event-date" value="'
        + ev.toISOString().slice(0, 10) + '"></label>'
        + '<label class="field"><span>Waktu Mulai</span><input type="time" class="input" id="f-event-time" value="'
        + pad(ev.getHours()) + ':' + pad(ev.getMinutes()) + '"></label>'
        + '<label class="field"><span>Waktu Selesai</span><input type="time" class="input" id="f-event-end" value="'
        + pad(evEnd.getHours()) + ':' + pad(evEnd.getMinutes()) + '"></label>'
        + '<label class="field full"><span>Tempat</span><input class="input" id="f-location" value="'
        + esc(l.location) + '"></label>'
        + '</div><p class="muted small">Nama hari dihitung otomatis dari tanggal kegiatan, jadi tidak akan tertukar.</p>';
    } else if (w.step === 3) {
      body = '<h2>Lampiran Daftar Nama</h2>'
        + '<p class="muted">' + (t.requires_participants
          ? 'Template ini <strong>wajib</strong> mempunyai lampiran daftar nama peserta/petugas.'
          : 'Lampiran bersifat pilihan untuk template ini. Tambahkan bila surat menyebut daftar nama.')
        + '</p><div id="participants-box">'
        + (l.participants.length ? l.participants : [{ full_name: '', class_or_position: '', organization_role: '' }])
          .map((p) =>
            '<div class="participant-row">'
            + '<label class="field" style="margin:0"><span>Nama</span><input class="input p-name" value="' + esc(p.full_name) + '"></label>'
            + '<label class="field" style="margin:0"><span>Kelas/Jabatan</span><input class="input p-class" value="' + esc(p.class_or_position || '') + '"></label>'
            + '<label class="field" style="margin:0"><span>Peran</span><input class="input p-role" value="' + esc(p.organization_role || '') + '" placeholder="Anggota/Peserta"></label>'
            + '<button class="btn btn-danger" data-remove-participant aria-label="Hapus baris">Hapus</button>'
            + '</div>').join('')
        + '</div><button class="btn btn-outline" data-action="add-participant">＋ Tambah Nama</button>';
    } else {
      body = '<h2>Pratinjau Surat</h2>'
        + '<p class="muted">Periksa isi surat. Nomor resmi terkunci otomatis saat Anda menekan '
        + '<strong>Ajukan &amp; Kunci Nomor</strong>.</p>'
        + '<div class="preview-wrap">' + L.previewHTML(l, Store) + '</div>'
        + '<div class="toolbar"><span class="muted small">Unduh pratinjau ini:</span>'
        + '<button class="btn btn-blue btn-sm" data-action="export-pdf">Unduh PDF</button>'
        + '<button class="btn btn-blue btn-sm" data-action="export-jpg">Unduh JPG</button></div>';
    }

    return '<h1>' + (l.number_full ? 'Revisi Surat' : 'Buat Surat') + '</h1>'
      + '<p class="muted">Unit ' + esc((Store.unitBySlug(l.unit_slug) || {}).name || '')
      + ' · ' + esc(t.name || '') + (l.number_full ? ' · Nomor ' + esc(l.number_full) : '') + '</p>'
      + '<div class="stepper">'
      + steps.map((s, i) => '<div class="step' + (w.step === i + 1 ? ' active' : w.step > i + 1 ? ' done' : '')
        + '"><span class="n">' + (i + 1) + '</span><br>' + s + '</div>').join('')
      + '</div><div class="card">' + body + '</div>'
      + '<div class="wizard-actions">'
      + (w.step > 1 ? '<button class="btn btn-outline" data-wizard="back">← Kembali</button>' : '')
      + '<button class="btn btn-outline" data-wizard="draft">Simpan Draft</button>'
      + '<div class="spacer"></div>'
      + (w.step < 4
        ? '<button class="btn btn-gold" data-wizard="next">Lanjut →</button>'
        : '<button class="btn btn-blue" data-wizard="submit">Ajukan &amp; Kunci Nomor</button>')
      + '</div>';
  }

  function bindWizard(root) {
    bindExportButtons(root, () => readWizardForm());
    $$('[data-unit]', root).forEach((b) => b.addEventListener('click', () => {
      readWizardForm();
      ui.wizard.letter.unit_slug = b.dataset.unit;
      const first = Store.state.templates.find((t) => t.units.includes(b.dataset.unit));
      if (first && !first.units.includes(ui.wizard.letter.unit_slug)) { /* noop */ }
      const current = wizardTemplate();
      if (!current.units || !current.units.includes(b.dataset.unit)) {
        ui.wizard.letter.template_slug = first.slug;
        ui.wizard.letter.classification_code = first.code || '';
        ui.wizard.letter.subject = first.name;
      }
      render();
    }));
    $$('[data-template]', root).forEach((b) => b.addEventListener('click', () => {
      readWizardForm();
      const t = Store.templateBySlug(b.dataset.template);
      ui.wizard.letter.template_slug = t.slug;
      ui.wizard.letter.classification_code = t.code || ui.wizard.letter.classification_code;
      if (!ui.wizard.letter.subject) ui.wizard.letter.subject = t.name;
      render();
    }));
    const addBtn = $('[data-action="add-participant"]', root);
    if (addBtn) addBtn.addEventListener('click', () => {
      readWizardForm();
      ui.wizard.letter.participants.push({ full_name: '', class_or_position: '', organization_role: '' });
      render();
    });
    $$('[data-remove-participant]', root).forEach((b) => b.addEventListener('click', () => {
      readWizardForm();
      const rows = $$('.participant-row', root);
      const idx = rows.indexOf(b.closest('.participant-row'));
      ui.wizard.letter.participants.splice(idx, 1);
      render();
    }));
    $$('[data-wizard]', root).forEach((b) => b.addEventListener('click', async () => {
      const action = b.dataset.wizard;
      try {
        if (action === 'back') { readWizardForm(); ui.wizard.step--; render(); }
        else if (action === 'next') {
          const errors = ui.wizard.step === 2 ? validateWizard(false) : [];
          if (errors.length) { toast(errors[0], true); return; }
          readWizardForm();
          ui.wizard.step++;
          render();
        } else if (action === 'draft') {
          readWizardForm();
          await Store.saveLetter(ui.wizard.letter);
          toast('Draft tersimpan. Draft belum mengambil nomor surat.');
          navigate(isStaff() ? 'inbox' : 'surat-saya');
        } else if (action === 'submit') {
          const errors = validateWizard(true);
          if (errors.length) { toast(errors[0], true); return; }
          const letter = await Store.submitLetter(ui.wizard.letter);
          showSubmittedModal(letter);
        }
      } catch (e) {
        toast(e.message, true);
      }
    }));
  }

  function waButtonToTU(letter) {
    const unit = Store.unitBySlug(letter.unit_slug);
    const link = L.waLink(unit && unit.wa_number, L.waTextToTU(letter, Store));
    if (!link) return null;
    return link;
  }
  function showSubmittedModal(letter) {
    const link = waButtonToTU(letter);
    modal({
      title: 'Nomor Surat Terkunci',
      body: '<p>Pengajuan Anda sudah masuk ke Inbox Staff TU dengan nomor resmi berikut. '
        + 'Nomor ini tidak akan dipakai surat lain, termasuk bila surat direvisi.</p>'
        + '<div class="number-big">' + esc(letter.number_full) + '</div>'
        + (link
          ? '<p class="muted small">Kirim konfirmasi ke WhatsApp TU agar segera diperiksa. Pesan formalnya sudah terisi otomatis, Anda tinggal menekan tombol kirim di WhatsApp.</p>'
          : '<p class="muted small">Nomor WhatsApp TU untuk unit ini belum diatur. Minta Admin TU mengisinya di menu Pengaturan Admin agar tombol konfirmasi WA aktif.</p>'),
      actions: [
        ...(link ? [{
          label: 'Kirim Konfirmasi ke WA TU', className: 'btn-wa',
          onClick: () => window.open(link, '_blank')
        }] : []),
        { label: 'Lihat Detail Surat', className: 'btn-gold', onClick: () => openDetail(letter.id) },
        { label: 'Kembali ke Dashboard', className: 'btn-outline', onClick: () => navigate('dashboard') }
      ]
    });
  }

  /* ---------- surat saya & inbox ---------- */
  function statusFilter(current, options, attr) {
    return '<select class="input filter-select" data-filter="' + attr + '">'
      + options.map(([v, label]) =>
        '<option value="' + v + '"' + (current === v ? ' selected' : '') + '>' + esc(label) + '</option>').join('')
      + '</select>';
  }
  function viewMyLetters() {
    const f = ui.filters.myStatus;
    const list = myLetters().filter((l) => !f || l.status === f);
    return '<h1>Surat Saya</h1><p class="muted">Draft, pengajuan, revisi, dan arsip surat yang Anda buat.</p>'
      + '<div class="toolbar">'
      + statusFilter(f, [['', 'Semua status']].concat(
        Object.entries(D.STATUS).map(([v, label]) => [v, label])), 'myStatus')
      + '<div class="spacer"></div><button class="btn btn-gold" data-nav="buat">＋ Buat Surat</button></div>'
      + (list.length
        ? '<div class="letter-list">' + list.map((l) => letterCard(l,
          (['draft', 'perlu_revisi'].includes(l.status)
            ? '<button class="btn btn-gold btn-sm" data-edit="' + l.id + '">'
              + (l.status === 'draft' ? 'Lanjutkan' : 'Revisi') + '</button>' : '')
          + detailBtn(l))).join('') + '</div>'
        : '<div class="card empty"><span class="big">▤</span>Belum ada surat pada status ini.</div>');
  }
  function viewInbox() {
    const f = ui.filters.inboxStatus;
    const list = inboxLetters().filter((l) => !f || l.status === f);
    return '<h1>Inbox Pengajuan</h1><p class="muted">Periksa pengajuan guru, minta revisi bila perlu, lalu setujui untuk dicetak dan ditandatangani.</p>'
      + '<div class="toolbar">'
      + statusFilter(f, [['', 'Semua status'], ['diajukan', 'Baru Diajukan'],
        ['perlu_revisi', 'Perlu Revisi'], ['disetujui_tu', 'Disetujui TU'],
        ['menunggu_tanda_tangan', 'Menunggu Tanda Tangan'], ['terbit', 'Terbit']], 'inboxStatus')
      + '</div>'
      + (list.length
        ? '<div class="letter-list">' + list.map((l) => letterCard(l,
          detailBtn(l, l.status === 'diajukan' ? 'Periksa' : 'Detail'))).join('') + '</div>'
        : '<div class="card empty"><span class="big">✓</span>Tidak ada pengajuan pada status ini.</div>');
  }

  /* ---------- buku agenda ---------- */
  function agendaRows() {
    const f = ui.filters;
    const q = f.agendaSearch.toLowerCase();
    return Store.state.letters
      .filter((l) => l.number_full)
      .filter((l) => !f.agendaUnit || l.unit_slug === f.agendaUnit)
      .filter((l) => !f.agendaStatus || l.status === f.agendaStatus)
      .filter((l) => !q || (l.number_full + ' ' + l.subject + ' ' + l.recipient_name
        + ' ' + l.creator_name).toLowerCase().includes(q))
      .sort((a, b) => String(b.submitted_at || b.created_at).localeCompare(String(a.submitted_at || a.created_at)));
  }
  function viewAgenda() {
    const f = ui.filters;
    const rows = agendaRows();
    return '<h1>Buku Agenda Surat Keluar</h1>'
      + '<p class="muted">Seluruh nomor yang pernah dikunci, termasuk nomor batal yang tidak dipakai ulang.</p>'
      + '<div class="toolbar">'
      + '<input class="input search-box" data-filter="agendaSearch" placeholder="Cari nomor, perihal, penerima, pengaju…" value="' + esc(f.agendaSearch) + '">'
      + statusFilter(f.agendaUnit, [['', 'Semua unit']].concat(
        Store.state.units.map((u) => [u.slug, u.name])), 'agendaUnit')
      + statusFilter(f.agendaStatus, [['', 'Semua status']].concat(
        Object.entries(D.STATUS).filter(([v]) => v !== 'draft')), 'agendaStatus')
      + '<button class="btn btn-outline" data-action="export-agenda">Ekspor Excel (CSV)</button>'
      + '</div>'
      + (rows.length
        ? '<table class="data"><thead><tr><th>Nomor Surat</th><th>Tanggal</th><th>Perihal</th>'
          + '<th>Penerima</th><th>Pengaju</th><th>Status</th><th></th></tr></thead><tbody>'
          + rows.map((l) =>
            '<tr' + (l.status === 'batal' ? ' class="row-batal"' : '') + '>'
            + '<td><span class="letter-number">' + esc(l.number_full) + '</span><br>'
            + '<span class="unit-chip">' + esc((Store.unitBySlug(l.unit_slug) || {}).name || '') + '</span></td>'
            + '<td>' + esc(L.fmtDateShort(l.letter_date)) + '</td>'
            + '<td><strong>' + esc(l.subject) + '</strong>'
            + (l.status === 'batal' && l.cancel_reason
              ? '<br><span class="small">Alasan batal: ' + esc(l.cancel_reason) + '</span>' : '')
            + '</td><td>' + esc(l.recipient_name) + '</td>'
            + '<td>' + esc(l.creator_name) + '</td>'
            + '<td>' + badge(l.status) + '</td>'
            + '<td>' + detailBtn(l) + '</td></tr>').join('')
          + '</tbody></table>'
        : '<div class="card empty"><span class="big">☰</span>Tidak ada nomor surat yang cocok dengan filter.</div>');
  }
  function exportAgenda() {
    const rows = agendaRows();
    const head = ['Nomor Surat', 'Tanggal Surat', 'Unit', 'Perihal', 'Penerima', 'Pengaju', 'Peran', 'Status', 'Alasan Batal'];
    const csv = [head].concat(rows.map((l) => [
      l.number_full, l.letter_date, (Store.unitBySlug(l.unit_slug) || {}).name || '',
      l.subject, l.recipient_name, l.creator_name, l.applicant_role || '',
      D.STATUS[l.status], l.cancel_reason || ''
    ])).map((r) => r.map((c) => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(';')).join('\n');
    downloadBlob(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }), 'buku-agenda-tu-smancar.csv');
    toast('Buku agenda diekspor. File CSV dapat dibuka di Excel.');
  }
  function downloadBlob(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }

  /* ---------- template ---------- */
  function viewTemplates() {
    return '<h1>Template Surat</h1><p class="muted">Dua belas template awal sesuai kebutuhan surat SMA Negeri 1 Bancar. Klik template untuk langsung membuat surat.</p>'
      + '<div class="choice-grid" style="margin-top:16px">'
      + Store.state.templates.map((t) =>
        '<button class="choice" data-use-template="' + t.slug + '">'
        + '<div>' + t.units.map((u) => '<span class="unit-chip">' + esc(u.toUpperCase()) + '</span>').join(' ') + '</div>'
        + '<div class="t" style="margin-top:8px">' + esc(t.name) + '</div>'
        + '<div class="d">' + esc(t.description || '') + '</div>'
        + (t.requires_participants ? '<div class="d"><strong>Wajib lampiran daftar nama</strong></div>' : '')
        + '</button>').join('')
      + '</div>';
  }

  /* ---------- detail surat ---------- */
  function nextStatusAction(l) {
    const map = {
      disetujui_tu: ['menunggu_tanda_tangan', 'Tandai Menunggu Tanda Tangan'],
      menunggu_tanda_tangan: ['terbit', 'Tandai Sudah Ditandatangani (Terbit)'],
      terbit: ['terkirim', 'Tandai Terkirim'],
      terkirim: ['diarsipkan', 'Arsipkan']
    };
    return map[l.status] || null;
  }
  function viewDetail() {
    const l = Store.letterById(ui.detailId);
    if (!l) return '<div class="card empty">Surat tidak ditemukan.</div>';
    const unit = Store.unitBySlug(l.unit_slug);
    const template = Store.templateBySlug(l.template_slug) || {};
    const mine = l.created_by === Store.user.id;
    const lastReview = l.reviews.length ? l.reviews[l.reviews.length - 1] : null;
    let actions = '';
    if (mine && ['draft', 'perlu_revisi'].includes(l.status)) {
      actions += '<button class="btn btn-gold" data-edit="' + l.id + '">'
        + (l.status === 'draft' ? 'Lanjutkan Draft' : 'Revisi Surat') + '</button>';
    }
    if (isStaff() && l.status === 'diajukan') {
      actions += '<button class="btn btn-gold" data-transition="disetujui_tu">Setujui</button>'
        + '<button class="btn btn-outline" data-transition="perlu_revisi">Minta Revisi</button>';
    }
    const next = isStaff() ? nextStatusAction(l) : null;
    if (next) {
      actions += '<button class="btn btn-blue" data-transition="' + next[0] + '">' + esc(next[1]) + '</button>';
    }
    if (isStaff() && ['diajukan', 'perlu_revisi', 'disetujui_tu', 'menunggu_tanda_tangan'].includes(l.status)) {
      actions += '<button class="btn btn-danger" data-transition="batal">Batalkan Nomor</button>';
    }
    if (mine && l.status === 'diajukan') {
      actions += '<button class="btn btn-wa" data-wa="tu">Kirim Konfirmasi ke WA TU</button>';
    }
    if (isStaff() && ['perlu_revisi', 'disetujui_tu', 'batal', 'terbit'].includes(l.status)) {
      actions += '<button class="btn btn-wa" data-wa="guru">Kabari Guru via WA</button>';
    }
    actions += '<button class="btn btn-blue" data-action="export-pdf">Unduh PDF</button>'
      + '<button class="btn btn-blue" data-action="export-jpg">Unduh JPG</button>'
      + '<button class="btn btn-outline" data-action="print">Cetak</button>'
      + '<button class="btn btn-outline" data-action="docx">Unduh DOCX</button>'
      + '<button class="btn btn-outline" data-action="duplicate">Duplikat Jadi Draft</button>';
    if (isStaff() && ['menunggu_tanda_tangan', 'terbit', 'terkirim'].includes(l.status)) {
      actions += '<label class="btn btn-outline" style="margin:0">Unggah Scan Final'
        + '<input type="file" id="scan-input" accept="image/*,.pdf" hidden></label>';
    }

    return '<button class="btn btn-outline btn-sm" data-action="back">← Kembali</button>'
      + '<h1 style="margin-top:12px">' + esc(l.subject || '(tanpa perihal)') + '</h1>'
      + '<p><span class="unit-chip">' + esc(unit ? unit.name.toUpperCase() : '') + '</span> '
      + badge(l.status) + ' <span class="letter-number">' + esc(l.number_full || 'Belum bernomor') + '</span></p>'
      + (l.status === 'perlu_revisi' && lastReview
        ? '<div class="review-note"><strong>Catatan revisi Staff TU:</strong><br>'
          + esc(lastReview.note || '-') + '</div>' : '')
      + (l.status === 'batal'
        ? '<div class="review-note"><strong>Nomor dibatalkan.</strong> Alasan: '
          + esc(l.cancel_reason || '-') + '<br><span class="small">Nomor ini tidak dipakai ulang dan tetap tercatat di buku agenda.</span></div>' : '')
      + '<div class="detail-grid"><div>'
      + '<div class="preview-wrap">' + L.previewHTML(l, Store) + '</div>'
      + '</div><div class="grid">'
      + '<div class="card"><h2>Tindakan</h2><div class="grid" style="gap:10px">' + actions + '</div></div>'
      + '<div class="card"><h2>Keterangan</h2><dl class="kv">'
      + '<dt>Template</dt><dd>' + esc(template.name || l.template_slug) + '</dd>'
      + '<dt>Pengaju</dt><dd>' + esc(l.creator_name) + '</dd>'
      + '<dt>Peran</dt><dd>' + esc(l.applicant_role || '-') + '</dd>'
      + '<dt>Penerima</dt><dd>' + esc(l.recipient_name || '-') + '</dd>'
      + '<dt>Tanggal Surat</dt><dd>' + esc(L.fmtDate(l.letter_date)) + '</dd>'
      + '<dt>Kegiatan</dt><dd>' + esc(L.fmtDate(l.event_start)) + '<br>' + esc(l.location || '-') + '</dd>'
      + (l.files.length
        ? '<dt>Berkas</dt><dd>' + l.files.map((f) => esc(f.file_name)).join('<br>') + '</dd>' : '')
      + '</dl></div>'
      + '<div class="card"><h2>Riwayat Status</h2>'
      + (l.history.length
        ? '<ul class="timeline">' + l.history.map((h) =>
          '<li><strong>' + esc(D.STATUS[h.to_status] || h.to_status) + '</strong>'
          + (h.changed_by_name ? ' · ' + esc(h.changed_by_name) : '')
          + '<div class="when">' + esc(L.fmtDate(h.created_at)) + ' ' + esc(L.fmtTime(h.created_at)) + '</div>'
          + (h.note ? '<div class="small">' + esc(h.note) + '</div>' : '') + '</li>').join('') + '</ul>'
        : '<p class="muted">Belum ada riwayat. Draft belum diajukan.</p>')
      + '</div></div></div>';
  }

  async function doTransition(letter, newStatus) {
    let note = '';
    if (newStatus === 'perlu_revisi') {
      note = await askNote('Minta Revisi', 'Catatan revisi untuk guru (wajib)');
      if (note === null) return;
      if (!note) { toast('Catatan revisi wajib diisi.', true); return; }
    }
    if (newStatus === 'batal') {
      note = await askNote('Batalkan Nomor Surat',
        'Alasan pembatalan (wajib). Nomor ' + (letter.number_full || '') + ' tidak akan dipakai ulang.');
      if (note === null) return;
      if (!note) { toast('Alasan pembatalan wajib diisi.', true); return; }
    }
    try {
      const updated = await Store.transitionLetter(letter, newStatus, note);
      render();
      toast('Status surat menjadi ' + D.STATUS[newStatus] + '.');
      if (['perlu_revisi', 'disetujui_tu', 'batal'].includes(newStatus)) {
        const link = L.waLink(updated.creator_phone, L.waTextToGuru(updated, Store, note));
        modal({
          title: 'Kabari Guru?',
          body: '<p>Status surat <strong>' + esc(updated.number_full || '') + '</strong> kini '
            + '<strong>' + esc(D.STATUS[newStatus]) + '</strong>.'
            + (link
              ? ' Kirim kabar ke WhatsApp guru pengaju dengan pesan formal yang sudah terisi otomatis.'
              : ' Nomor WhatsApp guru pengaju belum tercatat di profilnya.')
            + '</p>',
          actions: [
            ...(link ? [{
              label: 'Kabari Guru via WA', className: 'btn-wa',
              onClick: () => window.open(link, '_blank')
            }] : []),
            { label: 'Nanti Saja', className: 'btn-outline' }
          ]
        });
      }
    } catch (e) {
      toast(e.message, true);
    }
  }

  function bindExportButtons(root, getLetter) {
    const run = async (btn, kind) => {
      const letter = getLetter();
      const label = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Menyiapkan…';
      try {
        const blob = kind === 'pdf'
          ? await A.exportPdf(letter, Store)
          : await A.exportJpg(letter, Store);
        downloadBlob(blob, A.exportFileName(letter, kind));
        toast('Surat diunduh sebagai ' + kind.toUpperCase() + '.');
      } catch (e) {
        toast(e.message, true);
      } finally {
        btn.disabled = false;
        btn.textContent = label;
      }
    };
    const pdfBtn = $('[data-action="export-pdf"]', root);
    if (pdfBtn) pdfBtn.addEventListener('click', () => run(pdfBtn, 'pdf'));
    const jpgBtn = $('[data-action="export-jpg"]', root);
    if (jpgBtn) jpgBtn.addEventListener('click', () => run(jpgBtn, 'jpg'));
  }

  function bindDetail(root) {
    const l = Store.letterById(ui.detailId);
    if (!l) return;
    const back = $('[data-action="back"]', root);
    if (back) back.addEventListener('click', () => navigate(isStaff() ? 'inbox' : 'surat-saya'));
    $$('[data-transition]', root).forEach((b) =>
      b.addEventListener('click', () => doTransition(l, b.dataset.transition)));
    $$('[data-wa]', root).forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.wa === 'tu') {
        const link = waButtonToTU(l);
        if (!link) {
          toast('Nomor WhatsApp TU untuk unit ini belum diatur. Minta Admin TU mengisinya di Pengaturan Admin.', true);
          return;
        }
        window.open(link, '_blank');
      } else {
        const lastReview = l.reviews.length ? l.reviews[l.reviews.length - 1] : null;
        const link = L.waLink(l.creator_phone,
          L.waTextToGuru(l, Store, lastReview ? lastReview.note : ''));
        if (!link) {
          toast('Nomor WhatsApp guru pengaju belum tercatat di profilnya.', true);
          return;
        }
        window.open(link, '_blank');
      }
    }));
    const printBtn = $('[data-action="print"]', root);
    if (printBtn) printBtn.addEventListener('click', () => {
      $('#print-area').innerHTML = L.previewHTML(l, Store);
      window.print();
    });
    bindExportButtons(root, () => l);
    const docxBtn = $('[data-action="docx"]', root);
    if (docxBtn) docxBtn.addEventListener('click', () => {
      const name = (l.number_full || 'draft-surat').replace(/[^\w.-]+/g, '-') + '.docx';
      downloadBlob(L.docxBlob(l, Store), name);
      toast('DOCX diunduh.');
    });
    const dupBtn = $('[data-action="duplicate"]', root);
    if (dupBtn) dupBtn.addEventListener('click', () => {
      const copy = Store.clone(l);
      copy.id = Store.uid();
      copy._isNew = true;
      copy.status = 'draft';
      copy.number_full = null;
      copy.series_key = null;
      copy.sequence_number = null;
      copy.history = [];
      copy.reviews = [];
      copy.files = [];
      copy.cancel_reason = null;
      copy.created_by = Store.user.id;
      copy.creator_name = Store.user.full_name;
      copy.creator_phone = Store.user.phone || '';
      startWizard(copy);
      toast('Surat diduplikat menjadi draft baru tanpa nomor.');
    });
    const scan = $('#scan-input', root);
    if (scan) scan.addEventListener('change', async () => {
      if (!scan.files.length) return;
      try {
        await Store.uploadScan(l, scan.files[0]);
        render();
        toast('Scan final tersimpan sebagai arsip resmi.');
      } catch (e) {
        toast(e.message, true);
      }
    });
  }

  /* ---------- pengaturan admin ---------- */
  function assetCard(kind, target, title, subtitle) {
    const url = kind === 'stamp' ? target.stamp_url : target.signature_url;
    const width = kind === 'stamp' ? (target.stamp_width || 110) : (target.signature_width || 150);
    const min = kind === 'stamp' ? 60 : 80;
    const max = kind === 'stamp' ? 180 : 220;
    const key = kind + ':' + target.id;
    return '<div class="asset-card"><h3>' + esc(title) + '</h3>'
      + '<p class="muted small">' + esc(subtitle) + '</p>'
      + '<div class="checker">'
      + (url
        ? '<img src="' + esc(url) + '" alt="' + esc(title) + '" data-asset-preview="' + esc(key)
          + '" style="width:' + width + 'px">'
        : '<span class="muted small">Belum diunggah.<br>Surat tampil dengan ruang tanda tangan kosong.</span>')
      + '</div>'
      + '<label class="field" style="margin-top:12px"><span>Lebar di surat: '
      + '<span data-asset-width-label="' + esc(key) + '">' + width + '</span> px</span>'
      + '<input type="range" min="' + min + '" max="' + max + '" step="2" value="' + width
      + '" data-asset-width="' + esc(key) + '" aria-label="Lebar ' + esc(title) + ' di surat"></label>'
      + '<div class="asset-actions">'
      + '<label class="btn btn-gold" style="margin:0">' + (url ? 'Ganti Gambar' : 'Unggah Gambar')
      + '<input type="file" accept="image/png,image/jpeg,image/webp" hidden data-asset-file="'
      + esc(key) + '"></label>'
      + (url
        ? '<button class="btn btn-danger" data-asset-delete="' + esc(key) + '">Hapus</button>'
        : '')
      + '</div></div>';
  }
  function assetTarget(key) {
    const [kind, id] = key.split(':');
    const target = kind === 'stamp'
      ? Store.state.units.find((u) => u.id === id)
      : Store.state.signatories.find((s) => s.id === id);
    return { kind, target };
  }
  function viewSettings() {
    return '<h1>Pengaturan Admin</h1>'
      + '<p class="muted">Nomor WhatsApp TU per unit, nama penandatangan, tanda tangan, stempel, dan label kode klasifikasi. '
      + (Store.mode === 'demo' ? 'Di Mode Demo perubahan tersimpan di perangkat ini.' : 'Perubahan tersimpan ke database Supabase.')
      + '</p>'
      + '<div class="card" style="margin-bottom:16px"><h2>Tanda Tangan dan Stempel</h2>'
      + '<p class="muted small">Paling bagus memakai <strong>PNG transparan</strong>. '
      + 'Foto atau scan tanda tangan/stempel di <strong>kertas putih</strong> (JPG biasa) juga bisa: '
      + 'aplikasi menghapus latar putihnya secara otomatis menjadi transparan. '
      + 'Latar berwarna atau bercorak hasilnya kurang bersih, jadi gunakan kertas putih polos '
      + 'dengan pencahayaan merata. Tanda tangan dan stempel tampil resmi pada surat yang sudah '
      + 'disetujui Staff TU; sebelumnya tampil pudar berlabel pratinjau.</p>'
      + '<h3 style="margin-top:16px">Tanda Tangan per Penandatangan</h3>'
      + '<div class="asset-grid">'
      + Store.state.signatories.map((s) => assetCard('signature', s,
        s.position_label,
        'Unit ' + s.unit_slug.toUpperCase() + (s.person_name ? ' · ' + s.person_name : ''))).join('')
      + '</div>'
      + '<h3 style="margin-top:20px">Stempel per Unit Penerbit</h3>'
      + '<div class="asset-grid">'
      + Store.state.units.map((u) => assetCard('stamp', u,
        'Stempel Unit ' + u.name,
        'Menimpa sebagian tanda tangan seperti praktik surat resmi.')).join('')
      + '</div></div>'
      + '<div class="card" style="margin-bottom:16px"><h2>Nomor WhatsApp TU per Unit</h2>'
      + '<p class="muted small">Tujuan tombol Kirim Konfirmasi ke WA TU. Format bebas, misalnya 0812xxxxxxx; aplikasi menormalkannya menjadi 62.</p>'
      + Store.state.units.map((u) =>
        '<label class="field"><span>Unit ' + esc(u.name) + '</span>'
        + '<input class="input" data-wa-unit="' + u.slug + '" value="' + esc(u.wa_number || '')
        + '" placeholder="Contoh: 081234567890" inputmode="tel"></label>').join('')
      + '</div>'
      + '<div class="card" style="margin-bottom:16px"><h2>Penandatangan</h2>'
      + Store.state.signatories.map((s) =>
        '<div class="form-grid"><label class="field"><span>' + esc(s.position_label)
        + ' (' + esc(s.unit_slug.toUpperCase()) + ') — Nama</span>'
        + '<input class="input" data-sign-name="' + s.id + '" value="' + esc(s.person_name || '')
        + '" placeholder="Nama lengkap beserta gelar"></label>'
        + '<label class="field"><span>NIP</span>'
        + '<input class="input" data-sign-nip="' + s.id + '" value="' + esc(s.nip || '') + '"></label></div>').join('')
      + '</div>'
      + '<div class="card" style="margin-bottom:16px"><h2>Label Kode Klasifikasi Sekolah</h2>'
      + Store.state.codes.map((c) =>
        '<label class="field"><span>Kode ' + esc(c.code) + '</span>'
        + '<input class="input" data-code-label="' + c.id + '" value="' + esc(c.label) + '"></label>').join('')
      + '</div>'
      + '<button class="btn btn-gold" data-action="save-settings">Simpan Pengaturan</button>';
  }
  /* Editor unggahan: pratinjau sebelum/sesudah penghapusan latar putih. */
  async function openAssetEditor(kind, target, file) {
    let prepared;
    try {
      prepared = await A.prepareUpload(file);
    } catch (e) {
      toast(e.message, true);
      return;
    }
    const title = kind === 'stamp'
      ? 'Stempel Unit ' + target.name
      : 'Tanda Tangan ' + target.position_label;
    let threshold = 242;
    let processedUrl = prepared.process(threshold);
    const root = $('#modal-root');
    root.innerHTML = '<div class="modal-scrim"><div class="modal" role="dialog" aria-modal="true" style="max-width:640px">'
      + '<h2>' + esc(title) + '</h2>'
      + (prepared.alreadyTransparent
        ? '<p class="muted small">Gambar ini sudah transparan, jadi dapat langsung dipakai apa adanya. '
          + 'Hasil penghapusan latar di sebelah kanan hanya bila masih ada sisa latar terang.</p>'
        : '<p class="muted small">Aplikasi menghapus latar putih gambar ini menjadi transparan. '
          + 'Geser pengatur di bawah bila tinta ikut memudar atau latar masih tersisa, '
          + 'lalu pilih hasil yang paling bersih di atas kotak-kotak.</p>')
      + '<div class="compare-grid">'
      + '<figure><div class="checker"><img id="asset-original" src="' + prepared.originalDataUrl
      + '" alt="Gambar asli"></div><figcaption>Gambar asli</figcaption></figure>'
      + '<figure><div class="checker"><img id="asset-processed" src="' + processedUrl
      + '" alt="Hasil latar dihapus"></div><figcaption>Latar putih dihapus</figcaption></figure>'
      + '</div>'
      + '<label class="field"><span>Kekuatan menghapus latar: '
      + '<span id="asset-threshold-label">' + threshold + '</span></span>'
      + '<input type="range" id="asset-threshold" min="170" max="255" step="1" value="'
      + threshold + '">'
      + '<span class="hint">Geser ke kanan bila latar masih terlihat, ke kiri bila tinta ikut hilang.</span></label>'
      + '<div class="modal-actions">'
      + '<button class="btn btn-gold" id="asset-use-processed">Pakai Hasil Latar Dihapus</button>'
      + '<button class="btn btn-outline" id="asset-use-original">Pakai Gambar Asli</button>'
      + '<button class="btn btn-outline" id="asset-cancel">Batal</button>'
      + '</div></div></div>';
    const slider = $('#asset-threshold');
    slider.addEventListener('input', () => {
      threshold = Number(slider.value);
      $('#asset-threshold-label').textContent = threshold;
      processedUrl = prepared.process(threshold);
      $('#asset-processed').src = processedUrl;
    });
    const save = async (dataUrl) => {
      try {
        await Store.saveAsset(kind, target, dataUrl);
        closeModal();
        render();
        toast(title + ' tersimpan dan akan tampil pada surat yang disetujui TU.');
      } catch (e) {
        toast(e.message, true);
      }
    };
    $('#asset-use-processed').addEventListener('click', () => save(processedUrl));
    $('#asset-use-original').addEventListener('click', () => save(prepared.originalDataUrl));
    $('#asset-cancel').addEventListener('click', closeModal);
  }

  function bindSettings(root) {
    $$('[data-asset-file]', root).forEach((input) => {
      input.addEventListener('change', () => {
        if (!input.files.length) return;
        const { kind, target } = assetTarget(input.dataset.assetFile);
        if (target) openAssetEditor(kind, target, input.files[0]);
        input.value = '';
      });
    });
    $$('[data-asset-delete]', root).forEach((btn) => {
      btn.addEventListener('click', async () => {
        const { kind, target } = assetTarget(btn.dataset.assetDelete);
        if (!target) return;
        try {
          await Store.deleteAsset(kind, target);
          render();
          toast('Gambar dihapus. Surat kembali tampil dengan ruang tanda tangan kosong.');
        } catch (e) {
          toast(e.message, true);
        }
      });
    });
    $$('[data-asset-width]', root).forEach((input) => {
      input.addEventListener('input', () => {
        const { kind, target } = assetTarget(input.dataset.assetWidth);
        if (!target) return;
        const width = Number(input.value);
        if (kind === 'stamp') target.stamp_width = width;
        else target.signature_width = width;
        const label = $('[data-asset-width-label="' + input.dataset.assetWidth + '"]', root);
        if (label) label.textContent = width;
        const preview = $('[data-asset-preview="' + input.dataset.assetWidth + '"]', root);
        if (preview) preview.style.width = width + 'px';
        if (Store.mode === 'demo') Store.demoSave();
      });
      input.addEventListener('change', async () => {
        if (Store.mode === 'demo') return;
        try {
          await Store.saveSettings();
          toast('Lebar gambar di surat tersimpan.');
        } catch (e) {
          toast(e.message, true);
        }
      });
    });
    const btn = $('[data-action="save-settings"]', root);
    if (!btn) return;
    btn.addEventListener('click', async () => {
      $$('[data-wa-unit]', root).forEach((input) => {
        const unit = Store.unitBySlug(input.dataset.waUnit);
        if (unit) unit.wa_number = input.value.trim();
      });
      $$('[data-sign-name]', root).forEach((input) => {
        const s = Store.state.signatories.find((x) => x.id === input.dataset.signName);
        if (s) s.person_name = input.value.trim();
      });
      $$('[data-sign-nip]', root).forEach((input) => {
        const s = Store.state.signatories.find((x) => x.id === input.dataset.signNip);
        if (s) s.nip = input.value.trim();
      });
      $$('[data-code-label]', root).forEach((input) => {
        const c = Store.state.codes.find((x) => x.id === input.dataset.codeLabel);
        if (c) c.label = input.value.trim();
      });
      try {
        await Store.saveSettings();
        toast('Pengaturan tersimpan.');
      } catch (e) {
        toast(e.message, true);
      }
    });
  }

  /* ---------- login supabase ---------- */
  function viewLogin() {
    return '<div class="login-wrap"><div class="login-card">'
      + '<img src="assets/logo.svg" alt="Logo SMA Negeri 1 Bancar">'
      + '<h1>TU SMANCAR</h1><p class="muted">Surat-Menyurat SMA Negeri 1 Bancar<br>'
      + '<em>Satwika Bhakti Mayadnya</em></p>'
      + '<form id="login-form">'
      + '<label class="field"><span>Email</span><input class="input" type="email" id="login-email" required autocomplete="username"></label>'
      + '<label class="field"><span>Kata Sandi</span><input class="input" type="password" id="login-password" required autocomplete="current-password"></label>'
      + '<button class="btn btn-gold" style="width:100%" type="submit">Masuk</button>'
      + '</form><p class="muted small">Akun dibuat oleh Admin TU. Pengguna baru otomatis berrole Guru/Panitia.</p>'
      + '</div></div>';
  }

  /* ---------- render utama ---------- */
  function render() {
    renderShell();
    const view = $('#view');
    if (!Store.user) {
      view.innerHTML = viewLogin();
      const form = $('#login-form');
      if (form) form.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await Store.sbLogin($('#login-email').value.trim(), $('#login-password').value);
          ui.route = 'dashboard';
          render();
          toast('Selamat datang, ' + Store.user.full_name + '.');
        } catch (err) {
          toast(err.message, true);
        }
      });
      return;
    }
    const views = {
      dashboard: viewDashboard,
      buat: viewWizard,
      'surat-saya': viewMyLetters,
      inbox: viewInbox,
      agenda: viewAgenda,
      template: viewTemplates,
      detail: viewDetail,
      pengaturan: viewSettings
    };
    view.innerHTML = (views[ui.route] || viewDashboard)();
    $$('[data-nav]', view).forEach((b) => b.addEventListener('click', () => navigate(b.dataset.nav)));
    $$('[data-edit]', view).forEach((b) => b.addEventListener('click', () => {
      const letter = Store.letterById(b.dataset.edit);
      if (letter) startWizard(letter);
    }));
    $$('[data-use-template]', view).forEach((b) => b.addEventListener('click', () =>
      startWizard(null, b.dataset.useTemplate)));
    $$('[data-filter]', view).forEach((input) => {
      const eventName = input.tagName === 'SELECT' ? 'change' : 'input';
      input.addEventListener(eventName, () => {
        ui.filters[input.dataset.filter] = input.value;
        const pos = input.selectionStart;
        render();
        const again = $('[data-filter="' + input.dataset.filter + '"]');
        if (again && again.tagName === 'INPUT') {
          again.focus();
          try { again.setSelectionRange(pos, pos); } catch (e) { /* abaikan */ }
        }
      });
    });
    const exportBtn = $('[data-action="export-agenda"]', view);
    if (exportBtn) exportBtn.addEventListener('click', exportAgenda);
    bindDetailButtons(view);
    if (ui.route === 'buat') bindWizard(view);
    if (ui.route === 'detail') bindDetail(view);
    if (ui.route === 'pengaturan') bindSettings(view);
  }

  function applyHash() {
    const hash = location.hash.replace('#/', '');
    if (hash.startsWith('surat/')) {
      ui.detailId = hash.slice('surat/'.length);
      ui.route = 'detail';
    } else if (['dashboard', 'surat-saya', 'inbox', 'agenda', 'template', 'pengaturan'].includes(hash)) {
      ui.route = hash;
    }
  }

  document.addEventListener('click', (e) => {
    if (ui.notifOpen && !e.target.closest('.notif-wrap') && !e.target.closest('.notif-panel')) {
      ui.notifOpen = false;
      renderShell();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && ui.notifOpen) {
      ui.notifOpen = false;
      renderShell();
    }
  });

  window.TU_APP = { toast, modal, render };

  Store.init().then(() => {
    applyHash();
    render();
  }).catch((e) => {
    $('#view').innerHTML = '<div class="card empty">Gagal memuat aplikasi: ' + esc(e.message) + '</div>';
  });
})();
