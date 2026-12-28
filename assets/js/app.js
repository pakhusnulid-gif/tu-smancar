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
    filters: {
      agendaUnit: '', agendaStatus: '', agendaSearch: '', agendaYear: '', myStatus: '',
      inboxStatus: 'diajukan',
      incomingSearch: '', incomingMonth: '', incomingStatus: '', incomingSifat: '',
      userSearch: '', userRole: ''
    },
    authMode: 'login',
    authNotice: '',
    incomingDetailId: null,
    importAgenda: null,
    templateDraft: null,
    drawerOpen: false,
    notifOpen: false
  };

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const isStaff = () => Store.user && ['staff_tu', 'admin_tu'].includes(Store.user.role);
  const isAdmin = () => Store.user && Store.user.role === 'admin_tu';
  /* TU adalah pembuat surat utama, bukan hanya pemeriksa pengajuan
   * guru. Role pembuat dicatat di form_data._creator_role agar tetap
   * terbaca walau Peran diubah, misalnya atas nama panitia. Surat lama
   * tanpa catatan itu dikenali dari Peran bawaan Staff TU/Admin TU. */
  const creatorRole = (l) => (l && l.form_data && l.form_data._creator_role)
    || (l && ['Staff TU', 'Admin TU'].includes(l.applicant_role)
      ? (l.applicant_role === 'Admin TU' ? 'admin_tu' : 'staff_tu') : null);
  const creatorIsTU = (l) => ['staff_tu', 'admin_tu'].includes(creatorRole(l));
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
            ? '<span class="notif-meta">Pembuat: ' + esc(n.creator)
              + (n.applicantRole ? ' (' + esc(n.applicantRole) + ')' : '') + '</span>' : '')
          + (n.note ? '<span class="notif-note">Catatan TU: ' + esc(n.note) + '</span>' : '')
          + '<span class="notif-time">' + esc(relTime(n.createdAt)) + '</span>'
          + '</span></button>').join('') + '</div>'
        : '<div class="notif-empty"><span class="big">' + bellSVG() + '</span>'
          + '<strong>Belum ada notifikasi</strong>'
          + '<span class="small muted">' + (isStaff()
            ? 'Pengajuan surat baru dari guru/panitia atau TU lain akan muncul di sini.'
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

  /* Toast di dalam aplikasi (bukan notifikasi bawaan browser):
   * sukses hijau, gagal merah, info biru laut. Bisa ditutup manual. */
  function toast(msg, kind) {
    const type = kind === true ? 'error' : (kind || 'success');
    const el = document.createElement('div');
    el.className = 'toast toast-' + type;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    const icon = type === 'error' ? '✕' : type === 'info' ? 'ℹ' : '✓';
    el.innerHTML = '<span class="toast-icon" aria-hidden="true">' + icon + '</span>'
      + '<span class="toast-text"></span>'
      + '<button class="toast-close" aria-label="Tutup notifikasi">×</button>';
    $('.toast-text', el).textContent = msg;
    $('.toast-close', el).addEventListener('click', () => el.remove());
    const root = $('#toast-root');
    while (root.children.length >= 3) root.firstChild.remove();
    root.appendChild(el);
    setTimeout(() => { el.classList.add('toast-hide'); setTimeout(() => el.remove(), 300); },
      type === 'error' ? 6500 : 4500);
  }

  /* Loading: overlay layar penuh untuk muat data, spinner pada tombol
   * untuk aksi. Layar tidak pernah diam tanpa tanda proses. */
  let overlayCount = 0;
  function showLoading(text) {
    overlayCount++;
    let root = $('#loading-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'loading-root';
      document.body.appendChild(root);
    }
    root.innerHTML = '<div class="loading-overlay" role="status" aria-live="polite">'
      + '<div class="loading-box"><div class="spinner spinner-lg" aria-hidden="true"></div>'
      + '<div class="loading-text">' + esc(text || 'Memuat…') + '</div></div></div>';
  }
  function hideLoading() {
    overlayCount = Math.max(0, overlayCount - 1);
    if (!overlayCount) {
      const root = $('#loading-root');
      if (root) root.innerHTML = '';
    }
  }
  function setBtnLoading(btn, text) {
    if (!btn || btn.dataset.loading) return () => {};
    btn.dataset.loading = '1';
    const original = btn.innerHTML;
    btn.disabled = true;
    btn.classList.add('btn-loading');
    btn.innerHTML = '<span class="spinner" aria-hidden="true"></span>'
      + esc(text || 'Memproses…');
    return () => {
      delete btn.dataset.loading;
      btn.disabled = false;
      btn.classList.remove('btn-loading');
      btn.innerHTML = original;
    };
  }
  async function withBtnLoading(btn, text, fn) {
    const done = setBtnLoading(btn, text);
    try { return await fn(); } finally { done(); }
  }

  /* Konfirmasi modal aplikasi, pengganti dialog konfirmasi bawaan browser. */
  function confirmModal(title, bodyHtml, confirmLabel, danger) {
    return new Promise((resolve) => {
      const root = $('#modal-root');
      root.innerHTML = '<div class="modal-scrim"><div class="modal" role="dialog" aria-modal="true">'
        + '<h2>' + esc(title) + '</h2><div>' + bodyHtml + '</div>'
        + '<div class="modal-actions">'
        + '<button class="btn ' + (danger ? 'btn-danger-solid' : 'btn-gold') + '" id="confirm-ok">'
        + esc(confirmLabel || 'Ya, lanjutkan') + '</button>'
        + '<button class="btn btn-outline" id="confirm-cancel">Batal</button>'
        + '</div></div></div>';
      $('#confirm-cancel').addEventListener('click', () => { closeModal(); resolve(false); });
      $('#confirm-ok').addEventListener('click', () => { closeModal(); resolve(true); });
      $('.modal-scrim', root).addEventListener('click', (e) => {
        if (e.target.classList.contains('modal-scrim')) { closeModal(); resolve(false); }
      });
    });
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
      // TU pembuat utama: Buat Surat dan Surat Saya paling menonjol,
      // baru Inbox untuk pengajuan guru/panitia dan TU lain.
      items.push({ route: 'buat', label: 'Buat Surat', ico: '＋' });
      items.push({
        route: 'surat-saya', label: 'Surat Saya', ico: '▧',
        badge: myLetters().filter((l) => ['draft', 'perlu_revisi'].includes(l.status)).length
      });
      items.push({ route: 'inbox', label: 'Inbox Pengajuan', ico: '▤', badge: inboxCount });
      items.push({
        route: 'surat-masuk', label: 'Surat Masuk', ico: '⇥',
        badge: (Store.state.incoming || []).filter((x) => x.status === 'baru').length
      });
      items.push({ route: 'agenda', label: 'Surat Keluar', ico: '☰' });
    } else {
      items.push({ route: 'surat-saya', label: 'Surat Saya', ico: '▤', badge: revisiCount });
      items.push({ route: 'agenda', label: 'Surat Keluar', ico: '☰' });
    }
    items.push({ route: 'template', label: 'Template Surat', ico: '▧' });
    if (isAdmin()) {
      items.push({ route: 'pengguna', label: 'Pengguna', ico: '☺' });
      items.push({ route: 'pengaturan', label: 'Pengaturan Admin', ico: '⚙' });
    }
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
      + '</div></div>'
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
      + (isStaff() ? '' : '<button class="nav-item" data-nav="buat"><span class="nav-ico">＋</span>Buat Surat</button>')
      + '<button class="nav-item" data-install-btn><span class="nav-ico">⬇</span>Pasang Aplikasi</button>'
      + '</div>'
      + '<div class="sidebar-foot">'
      + (Store.mode === 'demo'
        ? '<div class="mode-label"><strong>Mode Demo</strong> · data contoh fiktif tersimpan di perangkat ini.</div>'
        : '')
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
      isStaff()
        ? { route: 'inbox', label: 'Inbox', ico: '▤', badge: items.find((i) => i.route === 'inbox')?.badge }
        : { route: 'dashboard', label: 'Dashboard', ico: '▦' },
      { route: 'surat-saya', label: 'Surat Saya', ico: '▧', badge: items.find((i) => i.route === 'surat-saya')?.badge },
      { route: 'buat', label: 'Buat Surat', ico: '＋', fab: true },
      isStaff()
        ? { route: 'surat-masuk', label: 'Surat Masuk', ico: '⇥',
            badge: (Store.state.incoming || []).filter((x) => x.status === 'baru').length }
        : { route: 'agenda', label: 'Surat Keluar', ico: '☰' },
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
      toast('Role demo diganti menjadi ' + D.ROLES[b.dataset.role] + '.', 'info');
    }));
    $$('[data-install-btn]').forEach((b) => b.addEventListener('click', () => window.TU_PWA.install()));
    const drawerBtn = $('[data-action="drawer"]');
    if (drawerBtn) drawerBtn.addEventListener('click', () => { ui.drawerOpen = true; renderShell(); });
    $('#drawer-scrim').onclick = () => { ui.drawerOpen = false; renderShell(); };
    const resetBtn = $('[data-action="reset-demo"]');
    if (resetBtn) resetBtn.addEventListener('click', async () => {
      const ok = await confirmModal('Atur ulang data demo?',
        '<p>Seluruh data contoh Mode Demo di perangkat ini dikembalikan ke awal, '
        + 'termasuk surat masuk dan pengaturan yang diubah.</p>',
        'Ya, atur ulang', true);
      if (!ok) return;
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
    if (ui.route === 'buat' && route !== 'buat') saveWizardAutosave();
    ui.drawerOpen = false;
    ui.notifOpen = false;
    if (route === 'menu') { ui.drawerOpen = true; renderShell(); return; }
    if (route === 'buat') { startWizard(); return; }
    if (route === 'pengguna' && isAdmin() && Store.mode === 'supabase') {
      ui.route = route;
      location.hash = '#/' + route;
      pageProgress();
      render();
      Store.loadUsers().then(() => { if (ui.route === 'pengguna') render(); })
        .catch((e) => toast('Gagal memuat daftar pengguna: ' + e.message, true));
      return;
    }
    ui.route = route;
    location.hash = '#/' + route;
    pageProgress();
    render();
  }
  function pageProgress() {
    let bar = $('#page-progress');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'page-progress';
      document.body.appendChild(bar);
    }
    bar.classList.remove('run');
    void bar.offsetWidth;
    bar.classList.add('run');
  }

  /* ---------- komponen daftar ---------- */
  function badge(status) {
    return '<span class="badge b-' + status + '">' + esc(D.STATUS[status] || status) + '</span>';
  }
  function letterCard(l, actions) {
    const unit = Store.unitBySlug(l.unit_slug);
    return '<div class="letter-card"><div class="main">'
      + '<div><span class="unit-chip">' + esc(unit ? unit.name.toUpperCase() : l.unit_slug) + '</span> '
      + badge(l.status)
      + (creatorIsTU(l) ? ' <span class="badge b-tu-creator">Dibuat TU</span>' : '')
      + '</div>'
      + '<div class="letter-subject">' + esc(l.subject || '(tanpa perihal)') + '</div>'
      + '<div class="letter-number">' + esc(l.number_full || 'Belum bernomor (draft)') + '</div>'
      + '<div class="letter-meta-line">Kepada: ' + esc(l.recipient_name || '-')
      + ' · Pembuat: ' + esc(l.creator_name)
      + (l.applicant_role ? ' (' + esc(l.applicant_role) + ')' : '')
      + '<br>Kegiatan: ' + esc(L.fmtDate(l.event_start)) + ' · ' + esc(l.location || '-') + '</div>'
      + '</div><div class="letter-actions">' + (actions || '') + '</div></div>';
  }
  function detailBtn(l, label) {
    return '<button class="btn btn-outline btn-sm" data-detail="' + l.id + '">'
      + esc(label || 'Detail') + '</button>';
  }

  /* ---------- pratinjau A4 pas layar + perbesar ---------- */
  const A4_DESIGN_W = 794;
  function fitOnePreview(wrap) {
    const a4 = wrap.querySelector(':scope > .a4, :scope > .a4-stage > .a4');
    if (!a4) return;
    let stage = wrap.querySelector(':scope > .a4-stage');
    if (!stage) {
      stage = document.createElement('div');
      stage.className = 'a4-stage';
      wrap.insertBefore(stage, a4);
      stage.appendChild(a4);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-blue btn-sm preview-zoom-btn';
      btn.textContent = '⛶ Perbesar';
      btn.addEventListener('click', (e) => { e.stopPropagation(); openPreviewViewer(a4); });
      wrap.appendChild(btn);
      stage.addEventListener('click', () => openPreviewViewer(a4));
    }
    const avail = wrap.clientWidth - 16;
    if (avail <= 0) return;
    const scale = Math.min(1, avail / A4_DESIGN_W);
    a4.style.width = A4_DESIGN_W + 'px';
    a4.style.maxWidth = 'none';
    a4.style.margin = '0';
    a4.style.transform = 'scale(' + scale + ')';
    a4.style.transformOrigin = 'top left';
    stage.style.width = (A4_DESIGN_W * scale) + 'px';
    stage.style.height = (a4.offsetHeight * scale) + 'px';
    stage.style.margin = '0 auto';
  }
  function fitPreviews(root) {
    $$('.preview-wrap', root || document).forEach(fitOnePreview);
  }
  let previewResizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(previewResizeTimer);
    previewResizeTimer = setTimeout(() => fitPreviews(document), 120);
  });
  function openPreviewViewer(sourceA4) {
    closePreviewViewer();
    const overlay = document.createElement('div');
    overlay.className = 'preview-viewer';
    overlay.id = 'preview-viewer';
    overlay.innerHTML = '<div class="preview-viewer-bar">'
      + '<strong>Pratinjau Surat</strong><span class="spacer"></span>'
      + '<button type="button" class="btn btn-outline btn-sm" data-zoom="fit">Pas Layar</button>'
      + '<button type="button" class="btn btn-outline btn-sm" data-zoom="out" aria-label="Perkecil">−</button>'
      + '<button type="button" class="btn btn-outline btn-sm" data-zoom="in" aria-label="Perbesar">＋</button>'
      + '<button type="button" class="btn btn-gold btn-sm" data-zoom="close">Tutup</button></div>'
      + '<div class="preview-viewer-scroll"><div class="a4-stage"></div></div>';
    document.body.appendChild(overlay);
    const clone = sourceA4.cloneNode(true);
    clone.removeAttribute('style');
    clone.style.width = A4_DESIGN_W + 'px';
    clone.style.maxWidth = 'none';
    clone.style.margin = '0';
    clone.style.transformOrigin = 'top left';
    const stage = overlay.querySelector('.a4-stage');
    stage.appendChild(clone);
    const scroll = overlay.querySelector('.preview-viewer-scroll');
    let zoom = Math.min(1, (scroll.clientWidth - 16) / A4_DESIGN_W);
    const apply = () => {
      clone.style.transform = 'scale(' + zoom + ')';
      stage.style.width = (A4_DESIGN_W * zoom) + 'px';
      stage.style.height = (clone.offsetHeight * zoom) + 'px';
      stage.style.margin = '0 auto';
    };
    apply();
    overlay.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => {
      const act = b.dataset.zoom;
      if (act === 'close') closePreviewViewer();
      else if (act === 'fit') { zoom = Math.min(1, (scroll.clientWidth - 16) / A4_DESIGN_W); apply(); }
      else if (act === 'in') { zoom = Math.min(2.5, zoom * 1.25); apply(); }
      else if (act === 'out') { zoom = Math.max(0.2, zoom / 1.25); apply(); }
    }));
    document.body.style.overflow = 'hidden';
  }
  function closePreviewViewer() {
    const old = document.getElementById('preview-viewer');
    if (old) old.remove();
    document.body.style.overflow = '';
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
  /* Panel nomor surat terakhir memakai sumber yang sama persis dengan
   * daftar Surat Keluar (agendaAllRows): Mode Demo dari data lokal,
   * Mode Supabase dari RPC tu_outgoing_agenda, fallback surat yang
   * boleh dibaca role ini. Hanya metadata, bukan isi surat. Urutan
   * terakhir: tanggal surat, lalu waktu diajukan/dibuat/diimpor
   * paling baru. Ini info nomor terakhir saja, bukan janji nomor
   * berikutnya karena urutan berjalan per kode/unit. */
  function latestNumberHTML() {
    const rows = agendaAllRows().filter((r) => r.number_full);
    const stamp = (r) => String(r.submitted_at || r.created_at || r.imported_at || '');
    rows.sort((a, b) => String(b.letter_date || '').localeCompare(String(a.letter_date || ''))
      || stamp(b).localeCompare(stamp(a))
      || String(b.number_full).localeCompare(String(a.number_full)));
    const last = rows[0];
    const head = '<div class="latest-head"><h2>Nomor Surat Terakhir</h2>'
      + '<button class="btn btn-outline btn-sm" data-nav="agenda">Lihat Surat Keluar</button></div>';
    if (!last) {
      return '<section class="card latest-number latest-empty">' + head
        + '<p class="latest-none">Belum ada nomor surat tercatat.</p>'
        + '<p class="muted small" style="margin:0">Nomor terakhir akan tampil di sini setelah '
        + 'surat diajukan dan mendapat nomor, atau setelah agenda lama diimpor dari Excel.</p>'
        + '</section>';
    }
    return '<section class="card latest-number">' + head
      + '<div class="latest-value">' + esc(last.number_full) + '</div>'
      + '<div class="latest-meta">' + esc(L.fmtDateShort(last.letter_date))
      + ' &middot; ' + esc(last.unit_name || last.unit_slug || '-')
      + (last.status ? ' &middot; ' + esc(D.STATUS[last.status] || last.status) : '')
      + '</div>'
      + (last.subject ? '<div class="latest-subject">' + esc(last.subject) + '</div>' : '')
      + '</section>';
  }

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
        { n: letters.filter((l) => l.status === 'perlu_revisi').length, label: 'Perlu revisi pembuat', cls: '' },
        { n: letters.filter((l) => l.status === 'menunggu_tanda_tangan').length, label: 'Menunggu tanda tangan', cls: '' },
        { n: letters.filter((l) => ['terbit', 'terkirim', 'diarsipkan'].includes(l.status)).length, label: 'Surat terbit/diarsipkan', cls: 'green' },
        { n: (Store.state.incoming || []).filter((x) => x.status === 'baru').length, label: 'Surat masuk baru, belum didisposisikan', cls: 'red' },
        { n: mine.filter((l) => l.status === 'draft').length, label: 'Draft surat saya', cls: '' }
      ];
      focusTitle = 'Pengajuan yang menunggu pemeriksaan TU';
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
      + (isStaff()
        ? 'Sebagai TU, Anda adalah <strong>pembuat surat resmi utama</strong> sekolah: buat surat langsung dari sini, kunci nomornya, dan setujui tanpa menunggu pengajuan guru. Guru/panitia juga tetap bisa mengajukan surat untuk Anda periksa.'
        : 'Buat pengajuan surat dari template resmi; nomor terkunci saat diajukan dan Staff TU memeriksanya.')
      + (Store.mode === 'demo' ? ' Anda berada di <strong>Mode Demo</strong> dengan data contoh fiktif.' : '')
      + '</p>'
      + (isStaff()
        ? '<section class="tu-hero"><div class="tu-hero-text">'
          + '<h2>Buat Surat Resmi Langsung</h2>'
          + '<p>TU membuat surat, nomor terkunci, lalu surat dapat disetujui langsung dan siap ditandatangani serta distempel. '
          + 'Bila perlu diperiksa TU lain, pilih Ajukan untuk Diperiksa.</p></div>'
          + '<div class="tu-hero-actions">'
          + '<button class="btn btn-gold btn-hero" data-nav="buat">＋ Buat Surat</button>'
          + '<button class="btn btn-outline" data-nav="surat-saya">Surat Saya</button>'
          + '<button class="btn btn-outline" data-nav="inbox">Inbox Pengajuan</button>'
          + '</div></section>'
        : '')
      + latestNumberHTML()
      + '<div class="grid grid-stats" style="margin:14px 0 16px">'
      + stats.map((s) => '<div class="stat-card ' + s.cls + '"><div class="stat-num">'
        + s.n + '</div><div class="stat-label">' + esc(s.label) + '</div></div>').join('')
      + '</div>'
      + '<div class="toolbar"><h2 style="margin:0">' + esc(focusTitle) + '</h2><div class="spacer"></div>'
      + '<button class="btn btn-gold" data-nav="buat">＋ Buat Surat</button></div>'
      + (focusList.length
        ? '<div class="letter-list">' + focusList.slice(0, 6).map((l) =>
          letterCard(l, detailBtn(l, isStaff() && l.status === 'diajukan' ? 'Periksa' : 'Detail'))).join('') + '</div>'
        : '<div class="card empty"><span class="big">✓</span>Tidak ada yang menunggu. Semua beres.</div>')
      + (isStaff() && mine.some((l) => ['draft', 'perlu_revisi'].includes(l.status))
        ? '<div class="toolbar" style="margin-top:26px"><h2 style="margin:0">Draft dan Revisi Surat Saya</h2>'
          + '<div class="spacer"></div><button class="btn btn-outline btn-sm" data-nav="surat-saya">Buka Surat Saya</button></div>'
          + '<div class="letter-list">'
          + mine.filter((l) => ['draft', 'perlu_revisi'].includes(l.status)).slice(0, 4)
            .map((l) => letterCard(l,
              '<button class="btn btn-gold btn-sm" data-edit="' + l.id + '">'
              + (l.status === 'draft' ? 'Lanjutkan' : 'Revisi') + '</button>' + detailBtn(l))).join('')
          + '</div>'
        : '')
      + (isStaff() ? incomingDashboardHTML() : '');
  }

  function incomingDashboardHTML() {
    const baru = (Store.state.incoming || []).filter((x) => x.status === 'baru');
    return '<div class="toolbar" style="margin-top:26px"><h2 style="margin:0">Surat Masuk Baru</h2>'
      + '<div class="spacer"></div>'
      + '<button class="btn btn-outline btn-sm" data-nav="surat-masuk">Buka Surat Masuk</button></div>'
      + (baru.length
        ? '<div class="letter-list">' + baru.slice(0, 4).map((x) => incomingCard(x)).join('') + '</div>'
        : '<div class="card empty"><span class="big">⇥</span>Tidak ada surat masuk baru. Semua sudah didisposisikan.</div>');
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
      creator_phone: Store.user.phone || '',
      applicant_role: isStaff() ? D.ROLES[Store.user.role] : 'Panitia Kegiatan',
      recipient_name: '', subject: '', letter_date: now.toISOString().slice(0, 10),
      event_start: event.toISOString(), event_end: end.toISOString(),
      location: 'SMA Negeri 1 Bancar',
      form_data: { activity: '', sifat: 'penting', _creator_role: Store.user.role },
      participants: [], body_snapshot: null,
      status: 'draft', series_key: null, sequence_number: null, number_full: null,
      history: [], reviews: [], files: [], cancel_reason: null,
      submitted_at: null, created_at: now.toISOString(), updated_at: now.toISOString()
    };
  }
  /* Draft wizard tersimpan otomatis di perangkat setiap perubahan, agar
   * pindah menu, refresh, atau tab tertutup tidak menghilangkan isian.
   * Dipisah per pengguna login dan per surat yang sedang direvisi. */
  const AUTOSAVE_PREFIX = 'tu-smancar-wizard-autosave-v1:';
  function autosaveKey(letterId) {
    return AUTOSAVE_PREFIX + Store.mode + ':' + (Store.user ? Store.user.id : '-')
      + ':' + (letterId || 'baru');
  }
  function wizardHasMeaningfulInput(letter, step) {
    if (!letter) return false;
    // Memilih unit/template/kode di langkah 1 BUKAN isian berarti:
    // bebas ganti-ganti tanpa autosave dan tanpa dialog kosongkan.
    // Isian berarti hanya teks formulir sungguhan langkah 2 ke atas.
    const textFields = [letter.recipient_name];
    if (textFields.some((v) => String(v || '').trim())) return true;
    const tpl = Store.templateBySlug(letter.template_slug);
    const subject = String(letter.subject || '').trim();
    if (subject && (!tpl || subject !== tpl.name)) return true;
    if (letter.applicant_role && !['Panitia Kegiatan', 'Staff TU', 'Admin TU'].includes(letter.applicant_role)) return true;
    if (letter.location && letter.location !== 'SMA Negeri 1 Bancar') return true;
    if (letter.letter_date && letter.letter_date !== new Date().toISOString().slice(0, 10)) return true;
    const form = letter.form_data || {};
    const hasFormValue = Object.entries(form).some(([key, value]) => {
      if (key === 'sifat' || key === 'imported' || key === '_creator_role') return false;
      return Array.isArray(value)
        ? value.some((v) => String(v || '').trim())
        : String(value || '').trim();
    });
    if (hasFormValue) return true;
    return (letter.participants || []).some((participant) => participant
      && [participant.full_name, participant.class_or_position, participant.organization_role]
        .some((v) => String(v || '').trim()));
  }
  function updateWizardAutosaveChrome() {
    const note = $('#autosave-note');
    if (note) {
      note.textContent = autosaveNoteText();
      note.hidden = !ui.wizard || !ui.wizard.savedAt;
    }
    const newBtn = $('[data-action="wizard-new"]');
    if (newBtn) newBtn.hidden = !ui.wizard || !ui.wizard.touched;
  }
  function markWizardTouched() {
    if (!ui.wizard) return;
    ui.wizard.touched = true;
    updateWizardAutosaveChrome();
  }
  function saveWizardAutosave() {
    if (!ui.wizard || !Store.user) return;
    readWizardForm();
    if (!ui.wizard.touched || !wizardHasMeaningfulInput(ui.wizard.letter, ui.wizard.step)) {
      ui.wizard.touched = false;
      ui.wizard.savedAt = null;
      try { localStorage.removeItem(autosaveKey(ui.wizard.letter._isNew ? null : ui.wizard.letter.id)); }
      catch (e) { /* abaikan */ }
      updateWizardAutosaveChrome();
      return;
    }
    try {
      const letter = ui.wizard.letter;
      const key = autosaveKey(letter._isNew ? null : letter.id);
      const savedAt = new Date().toISOString();
      localStorage.setItem(key, JSON.stringify({
        step: ui.wizard.step, letter, savedAt, touched: true
      }));
      ui.wizard.savedAt = savedAt;
      updateWizardAutosaveChrome();
    } catch (e) { /* penyimpanan penuh: abaikan, draft resmi tetap bisa disimpan */ }
  }
  function loadWizardAutosave(letterId) {
    try {
      const raw = localStorage.getItem(autosaveKey(letterId));
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || !data.letter) return null;
      // Bersihkan simpanan lama yang hanya berisi wizard bawaan kosong.
      // Keadaan itu dulu ikut tersimpan sesudah dikosongkan, sehingga
      // terlihat seperti draft lama dan tombol kosongkan muncul lagi.
      if (!letterId && !wizardHasMeaningfulInput(data.letter, data.step || 1)) {
        localStorage.removeItem(autosaveKey(letterId));
        return null;
      }
      return data;
    } catch (e) { return null; }
  }
  function clearWizardAutosave(letter) {
    try {
      localStorage.removeItem(autosaveKey(null));
      if (letter && letter.id) localStorage.removeItem(autosaveKey(letter.id));
    } catch (e) { /* abaikan */ }
  }
  function autosaveNoteText() {
    if (!ui.wizard || !ui.wizard.savedAt) return '';
    const d = new Date(ui.wizard.savedAt);
    const pad = (n) => String(n).padStart(2, '0');
    return 'Tersimpan otomatis pukul ' + pad(d.getHours()) + ':' + pad(d.getMinutes())
      + ' — aman bila pindah menu atau halaman dimuat ulang.';
  }

  function initTemplateFields(letter, template) {
    letter.form_data = letter.form_data || {};
    if (!letter.form_data.sifat) letter.form_data.sifat = template.sifat || 'penting';
    (template.fields || []).forEach((f) => {
      if (letter.form_data[f.key] == null) {
        letter.form_data[f.key] = f.type === 'list' ? [''] : '';
      }
    });
  }
  function startWizard(existing, templateSlug) {
    // Memilih template secara eksplisit berarti mulai surat baru.
    if (!existing && !templateSlug) {
      const saved = loadWizardAutosave(null);
      if (saved) {
        ui.wizard = { step: saved.step || 1, letter: saved.letter, savedAt: saved.savedAt, restored: true, touched: true };
        ui.route = 'buat';
        location.hash = '#/buat';
        render();
        return;
      }
    }
    if (existing) {
      const saved = loadWizardAutosave(existing.id);
      if (saved && saved.letter && saved.letter.id === existing.id) {
        ui.wizard = { step: saved.step || 1, letter: saved.letter, savedAt: saved.savedAt, restored: true, touched: true };
        ui.route = 'buat';
        location.hash = '#/buat';
        render();
        return;
      }
    }
    const letter = existing ? Store.clone(existing) : blankLetter();
    initTemplateFields(letter, Store.templateBySlug(letter.template_slug) || {});
    if (templateSlug) {
      clearWizardAutosave(null);
      const t = Store.templateBySlug(templateSlug);
      if (t) {
        letter.template_slug = t.slug;
        letter.unit_slug = t.units[0];
        letter.classification_code = t.code || '';
        letter.form_data.sifat = t.sifat || 'penting';
        initTemplateFields(letter, t);
      }
    }
    ui.wizard = { step: 1, letter, touched: false, savedAt: null };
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
    const sifat = get('f-sifat');
    if (sifat) l.form_data.sifat = sifat;
    const tpl = wizardTemplate();
    (tpl.fields || []).forEach((f) => {
      if (f.type === 'list') {
        const rows = $$('.list-input[data-field="' + f.key + '"]');
        if (rows.length || document.getElementById('list-box-' + f.key)) {
          l.form_data[f.key] = rows.map((r) => r.value.trim()).filter(Boolean);
        }
      } else {
        const v = get('f-custom-' + f.key);
        if (v !== null) l.form_data[f.key] = v;
      }
    });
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
    if (!l.applicant_role) errors.push('Peran ' + (isStaff() ? 'pembuat' : 'pengaju') + ' wajib diisi, misalnya ' + (isStaff() ? 'Staff TU atau Panitia P5.' : 'Panitia P5.'));
    if (!l.form_data.activity) errors.push('Nama kegiatan wajib diisi.');
    if (l.unit_slug === 'sekolah' && !l.classification_code) errors.push('Kode klasifikasi wajib dipilih.');
    if (l.unit_slug === 'osis' && !l.activity_code) errors.push('Kode kegiatan wajib diisi, misalnya LDK-OSIS.');
    (t.fields || []).forEach((f) => {
      if (!f.required) return;
      const v = l.form_data[f.key];
      const empty = Array.isArray(v) ? !v.filter(Boolean).length : !String(v || '').trim();
      if (empty) errors.push('Field "' + f.label + '" wajib diisi.');
    });
    if (forSubmit && t.participants_mode === 'wajib' && !l.participants.length) {
      errors.push('Template ini wajib mempunyai lampiran daftar nama peserta/petugas.');
    }
    if (l.event_start && l.letter_date
      && l.event_start.slice(0, 10) < l.letter_date) {
      errors.push('Tanggal kegiatan lebih awal dari tanggal surat. Periksa kembali tanggalnya.');
    }
    return errors;
  }

  function customFieldHTML(f, value) {
    const label = esc(f.label) + (f.required ? ' <span class="req">*</span>' : '')
      + (f.type === 'list' ? ' <span class="hint">(satu baris satu ketentuan, tampil bernomor di surat)</span>' : '');
    if (f.type === 'list') {
      const items = Array.isArray(value) && value.length ? value : [''];
      return '<div class="field full"><span>' + label + '</span>'
        + '<div id="list-box-' + esc(f.key) + '">'
        + items.map((item, i) =>
          '<div class="list-row"><span class="list-num">' + (i + 1) + '.</span>'
          + '<input class="input list-input" data-field="' + esc(f.key) + '" value="' + esc(item)
          + '" placeholder="' + esc(f.placeholder || 'Tulis ketentuan') + '">'
          + '<button type="button" class="btn btn-danger btn-sm" data-remove-list="' + esc(f.key)
          + '" aria-label="Hapus baris keterangan">Hapus</button></div>').join('')
        + '</div><button type="button" class="btn btn-outline btn-sm" data-add-list="'
        + esc(f.key) + '">＋ Tambah Baris</button></div>';
    }
    if (f.type === 'textarea') {
      return '<label class="field full"><span>' + label + '</span>'
        + '<textarea class="input" id="f-custom-' + esc(f.key) + '" rows="3" placeholder="'
        + esc(f.placeholder || '') + '">' + esc(value || '') + '</textarea></label>';
    }
    if (f.type === 'select') {
      return '<label class="field"><span>' + label + '</span>'
        + '<select class="input" id="f-custom-' + esc(f.key) + '">'
        + '<option value="">— Pilih —</option>'
        + (f.options || []).map((o) => '<option value="' + esc(o) + '"'
          + (value === o ? ' selected' : '') + '>' + esc(o) + '</option>').join('')
        + '</select></label>';
    }
    return '<label class="field' + (f.type === 'date' ? '' : ' full') + '"><span>' + label + '</span>'
      + '<input class="input" id="f-custom-' + esc(f.key) + '" type="'
      + (f.type === 'date' ? 'date' : 'text') + '" value="' + esc(value || '')
      + '" placeholder="' + esc(f.placeholder || '') + '"></label>';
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
        + Store.state.templates
          .filter((tpl) => tpl.units.includes(l.unit_slug)
            && (tpl.is_active !== false || tpl.slug === l.template_slug))
          .map((tpl) =>
          '<button class="choice' + (l.template_slug === tpl.slug ? ' selected' : '')
          + '" data-template="' + tpl.slug + '"><div class="t">' + esc(tpl.name) + '</div>'
          + '<div class="d">' + esc(tpl.description || '') + '</div></button>').join('')
        + '</div>'
        + (Store.state.codes.some((c) => c.unit_slug === l.unit_slug)
          ? '<label class="field" style="margin-top:18px"><span>Kode Klasifikasi</span>'
            + '<select class="input" id="f-code">'
            + Store.state.codes.filter((c) => c.unit_slug === l.unit_slug).map((c) =>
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
        + '<label class="field"><span>Nama ' + (isStaff() ? 'Pembuat' : 'Pengaju') + '</span><input class="input" value="'
        + esc(l.creator_name) + '" disabled></label>'
        + '<label class="field"><span>Peran ' + (isStaff() ? 'Pembuat' : 'Pengaju')
        + ' <span class="hint">(bukan jabatan struktural)</span></span>'
        + '<input class="input" id="f-role" value="' + esc(l.applicant_role)
        + '" placeholder="Contoh: ' + (isStaff() ? 'Staff TU, atau Panitia P5 bila atas nama panitia' : 'Panitia P5') + '"></label>'
        + '<label class="field"><span>Penerima Surat</span><input class="input" id="f-recipient" value="'
        + esc(l.recipient_name) + '" placeholder="Contoh: Bapak Camat Bancar"></label>'
        + '<label class="field"><span>Perihal</span><input class="input" id="f-subject" value="'
        + esc(l.subject) + '" placeholder="Contoh: Permohonan Peminjaman Tenda"></label>'
        + '<label class="field"><span>Nama Kegiatan</span><input class="input" id="f-activity" value="'
        + esc(l.form_data.activity || '') + '" placeholder="Contoh: Gelar Karya P5"></label>'
        + '<label class="field"><span>Sifat Surat</span><select class="input" id="f-sifat">'
        + Object.entries(D.SIFAT).map(([v, label]) => '<option value="' + v + '"'
          + ((l.form_data.sifat || t.sifat || 'penting') === v ? ' selected' : '')
          + '>' + esc(label) + '</option>').join('')
        + '</select></label>'
        + (t.fields || []).map((f) => customFieldHTML(f, l.form_data[f.key])).join('')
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
        + '<p class="muted">' + (t.participants_mode === 'wajib'
          ? 'Template ini <strong>wajib</strong> mempunyai lampiran daftar nama peserta/petugas.'
          : t.participants_mode === 'tidak'
            ? 'Template ini tidak memakai lampiran daftar nama. Lanjut ke pratinjau.'
            : 'Lampiran bersifat pilihan untuk template ini. Tambahkan bila surat menyebut daftar nama.')
        + '</p>'
        + (t.participants_mode === 'tidak' ? '' : '<div id="participants-box">')
        + (l.participants.length ? l.participants : [{ full_name: '', class_or_position: '', organization_role: '' }])
          .map((p) =>
            '<div class="participant-row">'
            + '<label class="field" style="margin:0"><span>Nama</span><input class="input p-name" value="' + esc(p.full_name) + '"></label>'
            + '<label class="field" style="margin:0"><span>Kelas/Jabatan</span><input class="input p-class" value="' + esc(p.class_or_position || '') + '"></label>'
            + '<label class="field" style="margin:0"><span>Peran</span><input class="input p-role" value="' + esc(p.organization_role || '') + '" placeholder="Anggota/Peserta"></label>'
            + '<button class="btn btn-danger" data-remove-participant aria-label="Hapus baris">Hapus</button>'
            + '</div>').join('')
        + (t.participants_mode === 'tidak'
          ? '' : '</div><button class="btn btn-outline" data-action="add-participant">＋ Tambah Nama</button>');
    } else {
      body = '<h2>Pratinjau Surat</h2>'
        + (isStaff()
          ? '<p class="muted">Periksa isi surat, lalu pilih jalurnya. '
            + '<strong>Kunci Nomor &amp; Setujui Langsung</strong> adalah jalur utama TU: nomor terkunci, '
            + 'status langsung Disetujui TU, tidak mampir Inbox, dan siap ditandatangani serta distempel. '
            + '<strong>Ajukan untuk Diperiksa</strong> memasukkan surat ke Inbox bila memang perlu diperiksa TU lain.</p>'
          : '<p class="muted">Periksa isi surat. Nomor resmi terkunci otomatis saat Anda menekan '
            + '<strong>Ajukan &amp; Kunci Nomor</strong>, lalu Staff TU memeriksanya.</p>')
        + '<div class="preview-wrap">' + L.previewHTML(l, Store, { forceTemplate: true }) + '</div>'
        + '<div class="toolbar"><span class="muted small">Unduh pratinjau ini:</span>'
        + '<button class="btn btn-blue btn-sm" data-action="export-pdf">Unduh PDF</button>'
        + '<button class="btn btn-blue btn-sm" data-action="export-jpg">Unduh JPG</button></div>';
    }

    return '<div class="toolbar" style="margin-top:0"><div><h1 style="margin:0">'
      + (l.number_full ? 'Revisi Surat' : 'Buat Surat') + '</h1>'
      + '<p class="muted" style="margin:2px 0 0">Unit ' + esc((Store.unitBySlug(l.unit_slug) || {}).name || '')
      + ' · ' + esc(t.name || '') + (l.number_full ? ' · Nomor ' + esc(l.number_full) : '') + '</p></div>'
      + '<div class="spacer"></div>'
      + '<button class="btn btn-outline btn-sm" data-action="wizard-new"'
      + (w.touched ? '' : ' hidden') + '>Kosongkan Isian</button></div>'
      + '<p class="autosave-note" id="autosave-note"' + (w.savedAt ? '' : ' hidden') + '>'
      + esc(autosaveNoteText()) + '</p>'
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
        : isStaff()
          ? '<button class="btn btn-outline" data-wizard="submit">Ajukan untuk Diperiksa</button>'
            + '<button class="btn btn-gold" data-wizard="submit-approve">Kunci Nomor &amp; Setujui Langsung</button>'
          : '<button class="btn btn-blue" data-wizard="submit">Ajukan &amp; Kunci Nomor</button>')
      + '</div>';
  }

  function bindWizard(root) {
    bindExportButtons(root, () => readWizardForm(), { forceTemplate: true });
    let autosaveTimer = null;
    $$('input, textarea, select', root).forEach((input) => {
      const queue = () => {
        if (ui.wizard.step < 2) return;
        markWizardTouched();
        clearTimeout(autosaveTimer);
        autosaveTimer = setTimeout(saveWizardAutosave, 350);
      };
      input.addEventListener('input', queue);
      input.addEventListener('change', queue);
    });
    const newBtn = $('[data-action="wizard-new"]', root);
    if (newBtn) newBtn.addEventListener('click', async () => {
      const ok = await confirmModal('Kosongkan isian?',
        '<p>Isian surat yang belum diajukan ini akan dikosongkan dari penyimpanan otomatis. '
        + 'Draft resmi yang sudah disimpan lewat tombol Simpan Draft tidak terpengaruh.</p>',
        'Ya, kosongkan isian', true);
      if (!ok) return;
      clearWizardAutosave(ui.wizard.letter);
      ui.wizard = { step: 1, letter: blankLetter(), touched: false, savedAt: null };
      render();
      toast('Isian dikosongkan. Silakan mulai surat baru.', 'info');
    });
    $$('[data-unit]', root).forEach((b) => b.addEventListener('click', () => {
      readWizardForm();
      ui.wizard.letter.unit_slug = b.dataset.unit;
      const first = Store.state.templates.find((t) => t.units.includes(b.dataset.unit)
        && t.is_active !== false);
      if (first && !first.units.includes(ui.wizard.letter.unit_slug)) { /* noop */ }
      const current = wizardTemplate();
      if (first && (!current.units || !current.units.includes(b.dataset.unit))) {
        ui.wizard.letter.template_slug = first.slug;
        ui.wizard.letter.classification_code = first.code || '';
        ui.wizard.letter.form_data.sifat = first.sifat || 'penting';
        initTemplateFields(ui.wizard.letter, first);
      }
      render();
    }));
    $$('[data-template]', root).forEach((b) => b.addEventListener('click', () => {
      readWizardForm();
      const t = Store.templateBySlug(b.dataset.template);
      ui.wizard.letter.template_slug = t.slug;
      ui.wizard.letter.classification_code = t.code || ui.wizard.letter.classification_code;
      ui.wizard.letter.form_data.sifat = t.sifat || 'penting';
      initTemplateFields(ui.wizard.letter, t);
      render();
    }));
    $$('[data-add-list]', root).forEach((b) => b.addEventListener('click', () => {
      markWizardTouched();
      readWizardForm();
      const key = b.dataset.addList;
      const cur = Array.isArray(ui.wizard.letter.form_data[key])
        ? ui.wizard.letter.form_data[key] : [];
      cur.push('');
      ui.wizard.letter.form_data[key] = cur;
      render();
      saveWizardAutosave();
      const inputs = $$('.list-input[data-field="' + key + '"]');
      if (inputs.length) inputs[inputs.length - 1].focus();
    }));
    $$('[data-remove-list]', root).forEach((b) => b.addEventListener('click', () => {
      markWizardTouched();
      readWizardForm();
      const key = b.dataset.removeList;
      const rows = $$('.list-input[data-field="' + key + '"]', root);
      const idx = rows.indexOf(b.closest('.list-row').querySelector('.list-input'));
      const cur = Array.isArray(ui.wizard.letter.form_data[key])
        ? ui.wizard.letter.form_data[key] : [];
      cur.splice(idx, 1);
      ui.wizard.letter.form_data[key] = cur.length ? cur : [''];
      render();
      saveWizardAutosave();
    }));
    const addBtn = $('[data-action="add-participant"]', root);
    if (addBtn) addBtn.addEventListener('click', () => {
      markWizardTouched();
      readWizardForm();
      ui.wizard.letter.participants.push({ full_name: '', class_or_position: '', organization_role: '' });
      render();
      saveWizardAutosave();
    });
    $$('[data-remove-participant]', root).forEach((b) => b.addEventListener('click', () => {
      markWizardTouched();
      readWizardForm();
      const rows = $$('.participant-row', root);
      const idx = rows.indexOf(b.closest('.participant-row'));
      ui.wizard.letter.participants.splice(idx, 1);
      render();
      saveWizardAutosave();
    }));
    $$('[data-wizard]', root).forEach((b) => b.addEventListener('click', async () => {
      const action = b.dataset.wizard;
      try {
        if (action === 'back') {
          readWizardForm(); ui.wizard.step--; render(); saveWizardAutosave();
        } else if (action === 'next') {
          const errors = ui.wizard.step === 2 ? validateWizard(false) : [];
          if (errors.length) { toast(errors[0], true); return; }
          readWizardForm();
          ui.wizard.step++;
          render();
          saveWizardAutosave();
        } else if (action === 'draft') {
          readWizardForm();
          await withBtnLoading(b, 'Menyimpan draft…', async () => {
            await Store.saveLetter(ui.wizard.letter);
          });
          clearWizardAutosave(ui.wizard.letter);
          toast('Draft tersimpan. Draft belum mengambil nomor surat.');
          ui.route = 'surat-saya';
          location.hash = '#/' + ui.route;
          render();
        } else if (action === 'submit' || action === 'submit-approve') {
          const errors = validateWizard(true);
          if (errors.length) { toast(errors[0], true); return; }
          if (action === 'submit-approve') {
            const result = await withBtnLoading(b, 'Mengunci nomor dan menyetujui…',
              () => Store.submitAndApproveLetter(ui.wizard.letter));
            clearWizardAutosave(result.letter);
            if (result.approved) {
              toast('Surat disetujui langsung dengan nomor ' + result.letter.number_full + '.');
              showApprovedDirectModal(result.letter);
            } else {
              toast('Nomor terkunci, tetapi persetujuan langsung gagal.', true);
              showApproveFailedModal(result.letter, result.error);
            }
          } else {
            const letter = await withBtnLoading(b, 'Mengajukan dan mengunci nomor…',
              () => Store.submitLetter(ui.wizard.letter));
            clearWizardAutosave(letter);
            toast('Surat diajukan dengan nomor ' + letter.number_full + '.');
            showSubmittedModal(letter);
          }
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
    if (isStaff()) {
      modal({
        title: 'Nomor Surat Terkunci',
        body: '<p>Surat buatan TU ini sudah masuk <strong>Inbox Pengajuan</strong> untuk diperiksa TU lain, '
          + 'dengan nomor resmi berikut. Nomor ini tidak akan dipakai surat lain, termasuk bila surat direvisi.</p>'
          + '<div class="number-big">' + esc(letter.number_full) + '</div>',
        actions: [
          { label: 'Lihat Detail Surat', className: 'btn-gold', onClick: () => openDetail(letter.id) },
          { label: 'Kembali ke Dashboard', className: 'btn-outline', onClick: () => navigate('dashboard') }
        ]
      });
      return;
    }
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

  function showApprovedDirectModal(letter) {
    modal({
      title: 'Surat Disetujui Langsung',
      body: '<p>Surat buatan TU ini sudah bernomor resmi dan berstatus <strong>Disetujui TU</strong>, '
        + 'tanpa mampir Inbox. Tanda tangan dan stempel tampil resmi; surat siap dicetak, diunduh PDF/JPG, '
        + 'lalu ditandai menunggu tanda tangan dari halaman detail.</p>'
        + '<div class="number-big">' + esc(letter.number_full) + '</div>',
      actions: [
        { label: 'Lihat Detail Surat', className: 'btn-gold', onClick: () => openDetail(letter.id) },
        { label: 'Kembali ke Dashboard', className: 'btn-outline', onClick: () => navigate('dashboard') }
      ]
    });
  }
  function showApproveFailedModal(letter, error) {
    modal({
      title: 'Nomor Terkunci, Persetujuan Gagal',
      body: '<p>Nomor resmi <strong>' + esc(letter.number_full || '') + '</strong> sudah terkunci dan tidak dobel, '
        + 'tetapi langkah persetujuan langsung gagal' + (error ? ': ' + esc(error) : '') + '. '
        + 'Surat tetap berstatus <strong>Diajukan</strong> di Inbox Pengajuan; setujui dari halaman detail surat.</p>',
      actions: [
        { label: 'Lihat Detail Surat', className: 'btn-gold', onClick: () => openDetail(letter.id) },
        { label: 'Buka Inbox', className: 'btn-outline', onClick: () => navigate('inbox') }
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
    return '<h1>Surat Saya</h1><p class="muted">'
      + (isStaff()
        ? 'Draft, surat yang Anda buat dan setujui langsung, pengajuan untuk diperiksa TU lain, revisi, dan arsip Anda.'
        : 'Draft, pengajuan, revisi, dan arsip surat yang Anda buat.')
      + '</p>'
      + '<div class="toolbar">'
      + statusFilter(f, [['', 'Semua status']].concat(
        Object.entries(D.STATUS).map(([v, label]) => [v, label])), 'myStatus')
      + '<div class="spacer"></div><button class="btn btn-gold" data-nav="buat">＋ Buat Surat</button></div>'
      + (list.length
        ? '<div class="letter-list">' + list.map((l) => letterCard(l,
          (['draft', 'perlu_revisi'].includes(l.status)
            ? '<button class="btn btn-gold btn-sm" data-edit="' + l.id + '">'
              + (l.status === 'draft' ? 'Lanjutkan' : 'Revisi') + '</button>' : '')
          + detailBtn(l)
          + (l.status === 'draft'
            ? '<button class="btn btn-danger btn-sm" data-delete-draft="' + l.id + '">Hapus Draft</button>' : '')
          )).join('') + '</div>'
        : '<div class="card empty"><span class="big">▤</span>Belum ada surat pada status ini.</div>');
  }
  function viewInbox() {
    const f = ui.filters.inboxStatus;
    const list = inboxLetters().filter((l) => !f || l.status === f);
    return '<h1>Inbox Pengajuan</h1><p class="muted">Periksa pengajuan guru/panitia dan surat TU yang diajukan untuk diperiksa, minta revisi bila perlu, lalu setujui untuk dicetak dan ditandatangani. Surat TU yang disetujui langsung tidak masuk antrean ini.</p>'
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

  /* ---------- daftar surat keluar (buku agenda) ---------- */
  function agendaAllRows() {
    const source = (Store.state.agenda && Store.state.agenda.length)
      ? Store.state.agenda : Store.syncAgendaFromLetters();
    return source.map((r) => Object.assign({}, r, {
      unit_name: r.unit_name || (Store.unitBySlug(r.unit_slug) || {}).name || r.unit_slug || '',
      creator_name: r.creator_name || 'Pembuat'
    }));
  }
  function agendaRows() {
    const f = ui.filters;
    const q = f.agendaSearch.toLowerCase();
    return agendaAllRows()
      .filter((l) => l.number_full)
      .filter((l) => !f.agendaYear || String(l.letter_date || '').slice(0, 4) === f.agendaYear)
      .filter((l) => !f.agendaUnit || l.unit_slug === f.agendaUnit)
      .filter((l) => !f.agendaStatus || l.status === f.agendaStatus)
      .filter((l) => !q || (l.number_full + ' ' + l.subject + ' ' + l.recipient_name
        + ' ' + l.creator_name).toLowerCase().includes(q))
      .sort((a, b) => String(b.letter_date || '').localeCompare(String(a.letter_date || ''))
        || String(b.number_full).localeCompare(String(a.number_full)));
  }
  function agendaDetailCell(row) {
    const letter = Store.letterById(row.id);
    const canOpen = letter && (isStaff() || letter.created_by === Store.user.id);
    return canOpen ? detailBtn(letter) : '<span class="small muted">Riwayat</span>';
  }
  function importAgendaHTML() {
    if (!isAdmin()) return '';
    const imp = ui.importAgenda;
    let preview = '';
    if (imp) {
      const siap = imp.rows.filter((r) => r.import_state === 'siap').length;
      const dup = imp.rows.filter((r) => r.import_state === 'duplikat').length;
      const bad = imp.rows.filter((r) => r.import_state === 'bermasalah').length;
      preview = '<div class="import-preview"><p><strong>Pratinjau ' + esc(imp.fileName) + '</strong> — '
        + imp.rows.length + ' baris terbaca: ' + siap + ' siap diimpor, '
        + dup + ' duplikat dilewati, ' + bad + ' bermasalah.</p>'
        + '<div class="table-scroll"><table class="data"><thead><tr><th>Baris</th><th>Nomor Surat</th>'
        + '<th>Tanggal</th><th>Unit</th><th>Perihal</th><th>Penerima</th><th>Pembuat</th><th>Status</th><th>Keterangan</th></tr></thead><tbody>'
        + imp.rows.map((r) =>
          '<tr' + (r.import_state !== 'siap' ? ' class="row-batal"' : '') + '>'
          + '<td>' + r.row_number + '</td><td><span class="letter-number">' + esc(r.number_full || '-') + '</span></td>'
          + '<td>' + esc(r.letter_date ? L.fmtDateShort(r.letter_date) : '-') + '</td>'
          + '<td>' + esc(r.unit_name || '-') + '</td><td>' + esc(r.subject || '-') + '</td>'
          + '<td>' + esc(r.recipient_name || '-') + '</td><td>' + esc(r.creator_name || '-') + '</td>'
          + '<td>' + badge(r.status) + '</td><td>' + esc(r.import_message) + '</td></tr>').join('')
        + '</tbody></table></div>'
        + '<div class="toolbar"><button class="btn btn-gold" data-action="import-agenda-run"'
        + (siap ? '' : ' disabled') + '>Impor ' + siap + ' Surat Lama</button>'
        + '<button class="btn btn-outline" data-action="import-agenda-cancel">Batalkan Pratinjau</button></div></div>';
    }
    return '<div class="card import-card"><h2 style="margin-top:0">Impor Agenda Surat Keluar Lama</h2>'
      + '<p class="muted">TU yang sudah punya daftar surat keluar di Excel dapat memasukkannya ke sini '
      + 'agar riwayatnya terisi dan nomor berikutnya tidak bentrok. Unduh templatenya, isi atau sesuaikan '
      + 'kolom file lama (Nomor Surat, Tanggal Surat, Unit, Perihal, Penerima, Pembuat/Pengaju, Status), '
      + 'lalu unggah file .xlsx atau .csv. Nomor persis seperti di Excel, termasuk nomor sisipan desimal; '
      + 'nomor yang sudah ada dilewati.</p>'
      + '<div class="toolbar">'
      + '<button class="btn btn-outline" data-action="import-template-xlsx">Unduh Template Excel</button>'
      + '<button class="btn btn-outline" data-action="import-template-csv">Unduh Template CSV</button>'
      + '<label class="btn btn-blue" for="import-agenda-file">Unggah File Excel/CSV</label>'
      + '<input type="file" id="import-agenda-file" accept=".xlsx,.csv" hidden>'
      + '</div>' + preview + '</div>';
  }
  function viewAgenda() {
    const f = ui.filters;
    const all = agendaAllRows();
    const rows = agendaRows();
    const years = Array.from(new Set(all.map((r) => String(r.letter_date || '').slice(0, 4))
      .filter((y) => /^\d{4}$/.test(y)))).sort().reverse();
    return '<h1>Daftar Surat Keluar</h1>'
      + '<p class="muted">Buku agenda riwayat surat keluar seluruh sekolah. '
      + 'Daftar ini terisi otomatis setiap surat diajukan dan mendapat nomor resmi; '
      + 'draft yang belum diajukan belum masuk daftar ini. Nomor batal tetap tercatat dan tidak dipakai ulang.</p>'
      + importAgendaHTML()
      + '<div class="toolbar">'
      + '<input class="input search-box" data-filter="agendaSearch" placeholder="Cari nomor, perihal, penerima, pembuat…" value="' + esc(f.agendaSearch) + '">'
      + statusFilter(f.agendaYear, [['', 'Semua tahun']].concat(years.map((y) => [y, y])), 'agendaYear')
      + statusFilter(f.agendaUnit, [['', 'Semua unit']].concat(
        Store.state.units.map((u) => [u.slug, u.name])), 'agendaUnit')
      + statusFilter(f.agendaStatus, [['', 'Semua status']].concat(
        Object.entries(D.STATUS).filter(([v]) => v !== 'draft')), 'agendaStatus')
      + '<button class="btn btn-outline" data-action="export-agenda">Ekspor Excel (CSV)</button>'
      + '</div>'
      + (rows.length
        ? '<div class="table-scroll"><table class="data"><thead><tr><th>Nomor Surat</th><th>Tanggal</th><th>Unit</th><th>Perihal</th>'
          + '<th>Penerima</th><th>Pembuat</th><th>Status</th><th></th></tr></thead><tbody>'
          + rows.map((l) =>
            '<tr' + (l.status === 'batal' ? ' class="row-batal"' : '') + '>'
            + '<td><span class="letter-number">' + esc(l.number_full) + '</span></td>'
            + '<td>' + esc(L.fmtDateShort(l.letter_date)) + '</td>'
            + '<td><span class="unit-chip">' + esc(l.unit_name) + '</span></td>'
            + '<td><strong>' + esc(l.subject || '-') + '</strong>'
            + (l.status === 'batal' && l.cancel_reason
              ? '<br><span class="small">Alasan batal: ' + esc(l.cancel_reason) + '</span>' : '')
            + '</td><td>' + esc(l.recipient_name || '-') + '</td>'
            + '<td>' + esc(l.creator_name) + (l.applicant_role ? '<br><span class="small">' + esc(l.applicant_role) + '</span>' : '') + '</td>'
            + '<td>' + badge(l.status) + '</td>'
            + '<td>' + agendaDetailCell(l) + '</td></tr>').join('')
          + '</tbody></table></div>'
        : '<div class="card empty"><span class="big">☰</span>'
          + (all.length
            ? 'Tidak ada surat keluar yang cocok dengan pencarian/filter ini.'
            : '<strong>Belum ada surat keluar tercatat.</strong><br>'
              + 'Daftar ini terisi otomatis setiap surat diajukan dan mendapat nomor resmi. '
              + 'Draft yang belum diajukan belum masuk daftar ini.'
              + (isAdmin() ? '<br>Agenda lama dari Excel TU dapat dimasukkan lewat panel impor di atas.' : ''))
          + '</div>');
  }
  function exportAgenda() {
    const rows = agendaRows();
    const head = ['Nomor Surat', 'Tanggal Surat', 'Unit', 'Perihal', 'Penerima', 'Pembuat', 'Status'];
    const csv = [head].concat(rows.map((l) => [
      l.number_full, l.letter_date, l.unit_name,
      l.subject, l.recipient_name, l.creator_name, D.STATUS[l.status] || l.status
    ])).map((r) => r.map((c) => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(';')).join('\n');
    downloadBlob(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }), 'daftar-surat-keluar-tu-smancar.csv');
    toast('Daftar surat keluar diekspor. File CSV dapat dibuka di Excel.');
  }
  function bindAgenda(root) {
    const tplXlsx = $('[data-action="import-template-xlsx"]', root);
    if (tplXlsx) tplXlsx.addEventListener('click', () => {
      downloadBlob(window.TU_IMPORT.templateXLSX(), 'template-impor-surat-keluar.xlsx');
      toast('Template Excel diunduh.');
    });
    const tplCsv = $('[data-action="import-template-csv"]', root);
    if (tplCsv) tplCsv.addEventListener('click', () => {
      downloadBlob(new Blob([window.TU_IMPORT.templateCSV()], { type: 'text/csv;charset=utf-8' }),
        'template-impor-surat-keluar.csv');
      toast('Template CSV diunduh. File ini dapat dibuka dan diedit di Excel.');
    });
    const fileInput = $('#import-agenda-file', root);
    if (fileInput) fileInput.addEventListener('change', async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      try {
        showLoading('Membaca file ' + file.name + '…');
        const matrix = await window.TU_IMPORT.parseFile(file);
        const rows = window.TU_IMPORT.normalizeRows(matrix, Store.state.units,
          agendaAllRows().map((r) => r.number_full));
        ui.importAgenda = { fileName: file.name, rows };
        render();
        toast(rows.length + ' baris terbaca. Periksa pratinjau sebelum mengimpor.', 'info');
      } catch (e) {
        toast(e.message, true);
      } finally {
        hideLoading();
      }
    });
    const cancelBtn = $('[data-action="import-agenda-cancel"]', root);
    if (cancelBtn) cancelBtn.addEventListener('click', () => {
      ui.importAgenda = null;
      render();
    });
    const runBtn = $('[data-action="import-agenda-run"]', root);
    if (runBtn) runBtn.addEventListener('click', async () => {
      if (!ui.importAgenda) return;
      try {
        const result = await withBtnLoading(runBtn, 'Mengimpor agenda lama…',
          () => Store.importAgenda(ui.importAgenda.rows));
        const inserted = result.inserted != null ? result.inserted : 0;
        const skipped = result.skipped_duplicates || 0;
        ui.importAgenda = null;
        render();
        toast('Impor selesai: ' + inserted + ' surat lama masuk daftar surat keluar'
          + (skipped ? ', ' + skipped + ' duplikat dilewati' : '')
          + '. Nomor berikutnya mengikuti nomor urut tertinggi hasil impor.');
      } catch (e) {
        toast(e.message, true);
      }
    });
  }
  function downloadBlob(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }

  /* ---------- template surat: daftar + editor CRUD Admin ---------- */
  function templateUnitChips(t) {
    return t.units.map((u) => {
      const unit = Store.unitBySlug(u);
      return '<span class="unit-chip">' + esc(unit ? unit.name.toUpperCase() : u.toUpperCase()) + '</span>';
    }).join(' ');
  }
  function templateMetaStyleLabel(t) {
    const style = t.meta_style || (t.titled ? 'judul' : 'standar');
    return {
      standar: 'Meta standar',
      pemberitahuan: 'Meta pemberitahuan',
      judul: 'Judul di tengah',
      spd: 'Meta SPPD'
    }[style] || 'Meta standar';
  }
  function templateSummaryLine(t) {
    const fieldCount = (t.fields || []).length;
    const attachment = { wajib: 'wajib', pilihan: 'pilihan', tidak: 'tidak ada' }[t.participants_mode] || 'pilihan';
    return fieldCount + ' field khusus · Lampiran: ' + attachment + ' · ' + templateMetaStyleLabel(t);
  }
  function templateFieldGroups(t) {
    const fields = (t.fields || []).map((f, index) => Object.assign({ _index: index + 1 }, f));
    if (t.slug === 'surat-perjalanan-dinas') {
      const isApproval = (f) => /^(pengesahan|pemeriksaan_perjalanan|catatan_pengesahan)/.test(f.key || '');
      return [
        { title: 'Data perjalanan', fields: fields.filter((f) => !isApproval(f)) },
        { title: 'Pengesahan dan catatan', fields: fields.filter(isApproval) }
      ].filter((g) => g.fields.length);
    }
    return [
      { title: 'Field wajib', fields: fields.filter((f) => f.required) },
      { title: 'Field pilihan', fields: fields.filter((f) => !f.required) }
    ].filter((g) => g.fields.length);
  }
  function openTemplateFields(slug) {
    const t = Store.templateBySlug(slug);
    if (!t) { toast('Template tidak ditemukan.', true); return; }
    const typeLabels = {
      text: 'Teks pendek', textarea: 'Teks panjang', date: 'Tanggal',
      select: 'Pilihan', list: 'Daftar bernomor'
    };
    const groups = templateFieldGroups(t);
    const root = $('#modal-root');
    root.innerHTML = '<div class="modal-scrim"><div class="modal modal-wide template-fields-modal" role="dialog" aria-modal="true" aria-label="Daftar field template">'
      + '<div class="template-fields-head"><div>'
      + '<div>' + templateUnitChips(t)
      + (t.code ? ' <span class="unit-chip">Kode ' + esc(t.code) + '</span>' : '') + '</div>'
      + '<h2>' + esc(t.name) + '</h2>'
      + '<p class="muted">' + esc(t.description || 'Tidak ada deskripsi.') + '</p>'
      + '<p class="template-summary-line">' + esc(templateSummaryLine(t)) + '</p>'
      + '</div><button class="btn btn-outline btn-sm template-fields-close" data-template-fields-close aria-label="Tutup daftar field">×</button></div>'
      + (groups.length ? groups.map((g) =>
        '<section class="template-field-group"><h3>' + esc(g.title)
        + ' <span>' + g.fields.length + ' field</span></h3><ol class="template-field-list">'
        + g.fields.map((f) => '<li><span class="template-field-number">' + f._index + '</span>'
          + '<span class="template-field-main"><strong>' + esc(f.label) + '</strong>'
          + '<small>' + esc(typeLabels[f.type] || f.type || 'Teks pendek') + ' · '
          + (f.required ? 'Wajib' : 'Pilihan') + '</small></span></li>').join('')
        + '</ol></section>').join('')
        : '<div class="empty"><span class="big">▧</span>Template ini tidak mempunyai field khusus.</div>')
      + '<div class="modal-actions"><button class="btn btn-blue" data-template-fields-close>Tutup</button></div>'
      + '</div></div>';
    const close = () => { closeModal(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    $$('[data-template-fields-close]', root).forEach((b) => b.addEventListener('click', close));
    $('.modal-scrim', root).addEventListener('click', (e) => {
      if (e.target.classList.contains('modal-scrim')) close();
    });
    document.addEventListener('keydown', onKey);
    const closeBtn = $('.template-fields-close', root);
    if (closeBtn) closeBtn.focus();
  }
  function viewTemplates() {
    if (!isAdmin()) {
      const list = Store.activeTemplates();
      return '<h1>Template Surat</h1><p class="muted">Pilih template untuk langsung membuat surat. '
        + 'Redaksi template dikelola Admin TU.</p>'
        + '<div class="choice-grid" style="margin-top:16px">'
        + list.map((t) =>
          '<button class="choice" data-use-template="' + esc(t.slug) + '">'
          + '<div>' + templateUnitChips(t) + '</div>'
          + '<div class="t" style="margin-top:8px">' + esc(t.name) + '</div>'
          + '<div class="d template-description">' + esc(t.description || '') + '</div>'
          + '<div class="d template-summary-line">' + esc(templateSummaryLine(t)) + '</div>'
          + (t.participants_mode === 'wajib' ? '<div class="d"><strong>Wajib lampiran daftar nama</strong></div>' : '')
          + '</button>').join('')
        + '</div>';
    }
    return '<div class="toolbar" style="margin-top:0"><div><h1 style="margin:0">Template Surat</h1>'
      + '<p class="muted" style="margin:2px 0 0">Kelola redaksi, field formulir, dan penanda isian template. '
      + 'Surat yang sudah diajukan tidak berubah bila template diubah, karena redaksinya dibekukan saat diajukan.</p></div>'
      + '<div class="spacer"></div>'
      + '<button class="btn btn-gold" data-action="template-add">＋ Tambah Template</button></div>'
      + '<div class="letter-list">'
      + Store.state.templates.map((t) =>
        '<div class="letter-card template-card' + (t.is_active === false ? ' card-inactive' : '') + '"><div class="main">'
        + '<div>' + templateUnitChips(t) + ' '
        + (t.is_active === false
          ? '<span class="badge b-batal">Nonaktif</span>'
          : '<span class="badge b-terbit">Aktif</span>')
        + (t.code ? ' <span class="unit-chip">Kode ' + esc(t.code) + '</span>' : '')
        + '</div>'
        + '<div class="letter-subject">' + esc(t.name) + '</div>'
        + '<div class="letter-meta-line template-description">' + esc(t.description || '') + '</div>'
        + '<div class="template-summary-line">' + esc(templateSummaryLine(t)) + '</div>'
        + '</div>'
        + '<div class="letter-actions">'
        + '<button class="btn btn-outline btn-sm" data-template-fields="' + esc(t.slug) + '">Lihat field</button>'
        + (t.is_active !== false
          ? '<button class="btn btn-outline btn-sm" data-use-template="' + esc(t.slug) + '">Pakai</button>' : '')
        + '<button class="btn btn-gold btn-sm" data-template-edit="' + esc(t.slug) + '">Ubah Redaksi</button>'
        + '<button class="btn btn-outline btn-sm" data-template-duplicate="' + esc(t.slug) + '">Duplikat</button>'
        + '<button class="btn btn-outline btn-sm" data-template-toggle="' + esc(t.slug) + '">'
        + (t.is_active === false ? 'Aktifkan' : 'Nonaktifkan') + '</button>'
        + '<button class="btn btn-danger btn-sm" data-template-delete="' + esc(t.slug) + '">Hapus</button>'
        + '</div></div>').join('')
      + '</div>';
  }

  function blankTemplateDraft() {
    return {
      slug: null, name: '', description: '', units: ['sekolah'], code: '',
      sifat: 'penting', meta_label: 'Perihal', opening: 'Dengan hormat,',
      body: 'Sehubungan dengan kegiatan {nama_kegiatan}, kami menyampaikan surat ini kepada {penerima}.',
      closing: 'Demikian surat ini kami sampaikan. Atas perhatian dan perkenan Bapak/Ibu, kami mengucapkan terima kasih.',
      show_detail_table: true, participants_mode: 'pilihan', titled: false,
      meta_style: 'standar', signatory_mode: 'unit',
      is_active: true, sort_order: (Store.state.templates.length + 1),
      fields: []
    };
  }
  function openTemplateEditor(slug, duplicate) {
    if (slug) {
      const t = Store.templateBySlug(slug);
      if (!t) { toast('Template tidak ditemukan.', true); return; }
      ui.templateDraft = Store.clone(t);
      if (duplicate) {
        ui.templateDraft.slug = null;
        ui.templateDraft.db_ids = {};
        ui.templateDraft.name = t.name + ' (Salinan)';
      }
    } else {
      ui.templateDraft = blankTemplateDraft();
    }
    ui.route = 'template-edit';
    location.hash = '#/template-edit';
    render();
  }

  function sampleLetterForTemplate(t) {
    const now = new Date();
    const event = new Date(now.getTime() + 3 * 86400000);
    event.setHours(8, 0, 0, 0);
    const formData = {
      activity: 'Contoh Nama Kegiatan', sifat: t.sifat || 'penting'
    };
    (t.fields || []).forEach((f) => {
      if (f.type === 'list') formData[f.key] = ['hadir tepat waktu', 'memakai pakaian yang ditentukan'];
      else if (f.type === 'date') formData[f.key] = now.toISOString().slice(0, 10);
      else if (f.type === 'select') formData[f.key] = (f.options || [])[0] || '';
      else formData[f.key] = f.placeholder
        ? f.placeholder.replace(/^Contoh:\s*/i, '') : ('contoh ' + f.label.toLowerCase());
    });
    if ('dasar_pemberitahuan' in formData) formData.dasar_pemberitahuan = '';
    if ('lampiran_teks' in formData) formData.lampiran_teks = '- (-) lembar';
    if ('tempat_penerima' in formData) formData.tempat_penerima = 'Bancar';
    return {
      id: 'contoh', unit_slug: (t.units || ['sekolah'])[0],
      template_slug: t.slug || 'template-baru', classification_code: t.code || '',
      created_by: Store.user.id, creator_name: Store.user.full_name,
      creator_phone: '', applicant_role: 'Panitia Kegiatan',
      recipient_name: t.slug === 'pemberitahuan-kegiatan-internal'
        ? 'Bapak/Ibu Guru dan Staf TAS' : 'Dewan Guru dan Staf TAS',
      subject: t.name || 'Contoh Perihal',
      letter_date: now.toISOString().slice(0, 10),
      event_start: event.toISOString(),
      event_end: new Date(event.getTime() + 4 * 3600000).toISOString(),
      location: 'SMA Negeri 1 Bancar', form_data: formData,
      participants: t.participants_mode === 'wajib'
        ? [{ full_name: 'Nama Contoh', class_or_position: 'XI-1', organization_role: 'Peserta' }] : [],
      status: 'draft', number_full: null, history: [], reviews: [], files: [],
      body_snapshot: null
    };
  }

  function placeholderButtonsHTML(t) {
    const standard = L.STANDARD_PLACEHOLDERS.map((p) =>
      '<button type="button" class="chip-btn" data-placeholder="' + p.key + '" title="'
      + esc(p.label) + '">{' + p.key + '}</button>').join('');
    const custom = (t.fields || []).filter((f) => f.key).map((f) =>
      '<button type="button" class="chip-btn chip-custom" data-placeholder="' + esc(f.key)
      + '" title="Field: ' + esc(f.label) + '">{' + esc(f.key) + '}</button>').join('');
    return '<div class="small muted" style="margin-bottom:6px">Klik penanda untuk menyisipkannya '
      + 'ke kotak redaksi yang sedang aktif. Penanda diganti isian formulir guru.</div>'
      + '<div class="chip-row">' + standard + custom + '</div>';
  }

  function templateFieldRowHTML(f, i) {
    const types = [['text', 'Teks pendek'], ['textarea', 'Teks panjang'],
      ['date', 'Tanggal'], ['select', 'Pilihan'], ['list', 'Daftar bernomor']];
    return '<div class="tpl-field-row" data-field-row="' + i + '">'
      + '<label class="field"><span>Label field</span>'
      + '<input class="input tf-label" value="' + esc(f.label || '') + '" placeholder="Contoh: Keterangan pakaian"></label>'
      + '<label class="field"><span>Nama penanda</span>'
      + '<input class="input tf-key" value="' + esc(f.key || '') + '" placeholder="contoh: keterangan_pakaian"></label>'
      + '<label class="field"><span>Jenis</span><select class="input tf-type">'
      + types.map(([v, label]) => '<option value="' + v + '"'
        + (f.type === v ? ' selected' : '') + '>' + label + '</option>').join('')
      + '</select></label>'
      + '<label class="field"><span>Contoh isian</span>'
      + '<input class="input tf-placeholder" value="' + esc(f.placeholder || '') + '" placeholder="Contoh: hadir tepat waktu"></label>'
      + '<label class="check-field"><input type="checkbox" class="tf-required"'
      + (f.required ? ' checked' : '') + '> Wajib diisi</label>'
      + '<label class="field tf-options-wrap' + (f.type === 'select' ? '' : ' hidden') + '"><span>Pilihan (satu baris satu pilihan)</span>'
      + '<textarea class="input tf-options" rows="3">' + esc((f.options || []).join('\n')) + '</textarea></label>'
      + '<button type="button" class="btn btn-danger btn-sm" data-remove-tpl-field="' + i + '">Hapus Field</button>'
      + '</div>';
  }

  function viewTemplateEditor() {
    const t = ui.templateDraft || blankTemplateDraft();
    const unknown = L.unknownPlaceholders(t);
    return '<button class="btn btn-outline btn-sm" data-action="template-back">← Kembali ke Template</button>'
      + '<h1 style="margin-top:12px">' + (t.slug ? 'Ubah Template' : 'Template Baru') + '</h1>'
      + '<p class="muted">Atur redaksi dan field formulirnya. Pratinjau A4 di kanan berubah saat Anda mengetik, '
      + 'memakai data contoh.</p>'
      + '<div class="template-editor-grid"><div class="card">'
      + '<div class="form-grid">'
      + '<label class="field full"><span>Nama Template</span>'
      + '<input class="input" id="tpl-name" value="' + esc(t.name) + '" placeholder="Contoh: Undangan Rapat Orang Tua"></label>'
      + '<label class="field full"><span>Deskripsi singkat</span>'
      + '<input class="input" id="tpl-description" value="' + esc(t.description || '') + '"></label>'
      + '<div class="field full"><span>Unit penerbit yang boleh memakai</span><div class="chip-row">'
      + Store.state.units.map((u) =>
        '<label class="check-field"><input type="checkbox" class="tpl-unit" value="' + esc(u.slug) + '"'
        + (t.units.includes(u.slug) ? ' checked' : '') + '> ' + esc(u.name) + '</label>').join('')
      + '</div></div>'
      + '<label class="field"><span>Kode klasifikasi bawaan</span>'
      + '<input class="input" id="tpl-code" value="' + esc(t.code || '') + '" list="tpl-code-list" placeholder="Contoh: 005">'
      + '<datalist id="tpl-code-list">'
      + Store.state.codes.map((c) => '<option value="' + esc(c.code) + '">' + esc(c.label) + '</option>').join('')
      + '</datalist></label>'
      + '<label class="field"><span>Sifat bawaan</span><select class="input" id="tpl-sifat">'
      + Object.entries(D.SIFAT).map(([v, label]) => '<option value="' + v + '"'
        + (t.sifat === v ? ' selected' : '') + '>' + esc(label) + '</option>').join('')
      + '</select></label>'
      + '<label class="field"><span>Label meta</span><select class="input" id="tpl-meta">'
      + ['Perihal', 'Hal'].map((v) => '<option value="' + v + '"'
        + (t.meta_label === v ? ' selected' : '') + '>' + v + '</option>').join('')
      + '</select></label>'
      + '<label class="field"><span>Gaya meta surat</span><select class="input" id="tpl-meta-style">'
      + [['standar', 'Standar (Nomor, Sifat, Lampiran, Perihal)'],
        ['pemberitahuan', 'Pemberitahuan Admin TU (tanggal kanan atas, tanpa Sifat)'],
        ['judul', 'Judul di tengah + nomor'],
        ['spd', 'SPPD (Lembar ke, Kode Nomor, Nomor)']]
        .map(([v, label]) => '<option value="' + v + '"'
          + ((t.meta_style || (t.titled ? 'judul' : 'standar')) === v ? ' selected' : '')
          + '>' + label + '</option>').join('')
      + '</select></label>'
      + '<label class="field"><span>Blok penandatangan unit</span><select class="input" id="tpl-signatory-mode">'
      + [['unit', 'Tampilkan penandatangan unit'], ['none', 'Tidak tampilkan (mis. laporan petugas)']]
        .map(([v, label]) => '<option value="' + v + '"'
          + ((t.signatory_mode || 'unit') === v ? ' selected' : '') + '>' + label + '</option>').join('')
      + '</select></label>'
      + '<label class="field"><span>Lampiran daftar nama</span><select class="input" id="tpl-participants">'
      + [['wajib', 'Wajib'], ['pilihan', 'Pilihan'], ['tidak', 'Tidak ada']]
        .map(([v, label]) => '<option value="' + v + '"'
          + (t.participants_mode === v ? ' selected' : '') + '>' + label + '</option>').join('')
      + '</select></label>'
      + '<label class="check-field"><input type="checkbox" id="tpl-detail"'
      + (t.show_detail_table ? ' checked' : '') + '> Tampilkan tabel rincian kegiatan</label>'
      + '<label class="check-field"><input type="checkbox" id="tpl-titled"'
      + (t.titled ? ' checked' : '') + '> Judul surat di tengah (surat keterangan)</label>'
      + '<label class="check-field"><input type="checkbox" id="tpl-active"'
      + (t.is_active !== false ? ' checked' : '') + '> Template aktif</label>'
      + '<label class="field"><span>Urutan tampil</span>'
      + '<input class="input" id="tpl-sort" type="number" min="1" value="' + esc(t.sort_order || 99) + '"></label>'
      + '</div>'
      + '<h2 style="margin-top:20px">Field Formulir Khusus</h2>'
      + '<p class="muted small">Field baku (penerima, perihal, nama kegiatan, tanggal, waktu, tempat) selalu ada. '
      + 'Tambahkan field khusus template ini di sini; nama penandanya dapat disisipkan ke redaksi.</p>'
      + '<div id="tpl-fields">'
      + ((t.fields || []).length
        ? t.fields.map((f, i) => templateFieldRowHTML(f, i)).join('')
        : '<p class="muted small">Belum ada field khusus.</p>')
      + '</div>'
      + '<button type="button" class="btn btn-outline btn-sm" data-action="tpl-field-add">＋ Tambah Field</button>'
      + '<h2 style="margin-top:22px">Redaksi Surat</h2>'
      + '<div id="tpl-placeholders">' + placeholderButtonsHTML(t) + '</div>'
      + '<div id="tpl-unknown" class="review-note' + (unknown.length ? '' : ' hidden') + '">'
      + (unknown.length
        ? '<strong>Penanda tidak dikenal:</strong> ' + unknown.map((k) => '{' + esc(k) + '}')
          .join(', ') + '. Perbaiki atau tambahkan field khusus dengan nama itu sebelum menyimpan.'
        : '')
      + '</div>'
      + '<label class="field"><span>Sapaan pembuka <span class="hint">(boleh kosong)</span></span>'
      + '<textarea class="input tpl-redaksi" id="tpl-opening" rows="2">' + esc(t.opening || '') + '</textarea></label>'
      + '<label class="field"><span>Paragraf isi <span class="hint">(pisahkan paragraf dengan baris kosong)</span></span>'
      + '<textarea class="input tpl-redaksi" id="tpl-body" rows="8">' + esc(t.body || '') + '</textarea></label>'
      + '<label class="field"><span>Paragraf penutup</span>'
      + '<textarea class="input tpl-redaksi" id="tpl-closing" rows="3">' + esc(t.closing || '') + '</textarea></label>'
      + '<div class="toolbar"><button class="btn btn-gold" data-action="template-save">Simpan Template</button>'
      + '<button class="btn btn-outline" data-action="template-back">Batal</button></div>'
      + '</div>'
      + '<div class="template-preview-col"><h2>Pratinjau (data contoh)</h2>'
      + '<div class="preview-wrap" id="tpl-preview"></div></div>'
      + '</div>';
  }

  function readTemplateEditor() {
    const t = ui.templateDraft;
    if (!t) return null;
    const get = (id) => { const el = document.getElementById(id); return el ? el.value : null; };
    if (get('tpl-name') !== null) t.name = get('tpl-name').trim();
    if (get('tpl-description') !== null) t.description = get('tpl-description').trim();
    t.units = $$('.tpl-unit:checked').map((x) => x.value);
    if (get('tpl-code') !== null) t.code = get('tpl-code').trim();
    if (get('tpl-sifat')) t.sifat = get('tpl-sifat');
    if (get('tpl-meta')) t.meta_label = get('tpl-meta');
    if (get('tpl-meta-style')) t.meta_style = get('tpl-meta-style');
    if (get('tpl-signatory-mode')) t.signatory_mode = get('tpl-signatory-mode');
    if (get('tpl-participants')) t.participants_mode = get('tpl-participants');
    const detail = document.getElementById('tpl-detail');
    if (detail) t.show_detail_table = detail.checked;
    const titled = document.getElementById('tpl-titled');
    if (titled) t.titled = titled.checked;
    const active = document.getElementById('tpl-active');
    if (active) t.is_active = active.checked;
    if (get('tpl-sort')) t.sort_order = Number(get('tpl-sort')) || 99;
    if (get('tpl-opening') !== null) t.opening = get('tpl-opening');
    if (get('tpl-body') !== null) t.body = get('tpl-body');
    if (get('tpl-closing') !== null) t.closing = get('tpl-closing');
    const rows = $$('.tpl-field-row');
    if (rows.length || document.getElementById('tpl-fields')) {
      t.fields = rows.map((row) => ({
        label: $('.tf-label', row).value.trim(),
        key: $('.tf-key', row).value.trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_'),
        type: $('.tf-type', row).value,
        placeholder: $('.tf-placeholder', row).value.trim(),
        required: $('.tf-required', row).checked,
        options: $('.tf-options', row).value.split('\n').map((o) => o.trim()).filter(Boolean)
      }));
    }
    t.requires_participants = t.participants_mode === 'wajib';
    return t;
  }

  function refreshTemplatePreview() {
    if (!ui.templateDraft) return;
    const t = readTemplateEditor();
    if (!t) return;
    const preview = $('#tpl-preview');
    if (preview) {
      preview.innerHTML = L.previewHTML(sampleLetterForTemplate(t),
        Object.assign({}, Store, {
          templateBySlug: () => t
        }), { forceTemplate: true });
      requestAnimationFrame(() => fitOnePreview(preview));
    }
    const unknown = L.unknownPlaceholders(t);
    const box = $('#tpl-unknown');
    if (box) {
      box.classList.toggle('hidden', !unknown.length);
      box.innerHTML = unknown.length
        ? '<strong>Penanda tidak dikenal:</strong> '
          + unknown.map((k) => '{' + esc(k) + '}').join(', ')
          + '. Perbaiki atau tambahkan field khusus dengan nama itu sebelum menyimpan.'
        : '';
    }
    const ph = $('#tpl-placeholders');
    if (ph) {
      const sig = (t.fields || []).map((f) => f.key).join(',');
      if (ph.dataset.sig !== sig) {
        ph.dataset.sig = sig;
        ph.innerHTML = placeholderButtonsHTML(t);
        bindPlaceholderButtons(ph);
      }
    }
  }

  let lastRedaksiField = null;
  function bindPlaceholderButtons(root) {
    $$('[data-placeholder]', root).forEach((b) => b.addEventListener('click', () => {
      const target = lastRedaksiField && document.body.contains(lastRedaksiField)
        ? lastRedaksiField : document.getElementById('tpl-body');
      if (!target) return;
      const token = '{' + b.dataset.placeholder + '}';
      const start = target.selectionStart != null ? target.selectionStart : target.value.length;
      const end = target.selectionEnd != null ? target.selectionEnd : target.value.length;
      target.value = target.value.slice(0, start) + token + target.value.slice(end);
      target.focus();
      target.setSelectionRange(start + token.length, start + token.length);
      refreshTemplatePreview();
    }));
  }

  function bindTemplateEditor(root) {
    lastRedaksiField = document.getElementById('tpl-body');
    $$('.tpl-redaksi', root).forEach((el) => {
      el.addEventListener('focus', () => { lastRedaksiField = el; });
    });
    let timer = null;
    $$('input, textarea, select', root).forEach((input) => {
      input.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(refreshTemplatePreview, 250);
      });
      input.addEventListener('change', () => {
        if (input.classList.contains('tf-type')) {
          readTemplateEditor();
          render();
          return;
        }
        refreshTemplatePreview();
      });
    });
    bindPlaceholderButtons(root);
    const addField = $('[data-action="tpl-field-add"]', root);
    if (addField) addField.addEventListener('click', () => {
      readTemplateEditor();
      ui.templateDraft.fields.push({
        key: '', label: '', type: 'text', required: false, placeholder: '', options: []
      });
      render();
      const labels = $$('.tf-label');
      if (labels.length) labels[labels.length - 1].focus();
    });
    $$('[data-remove-tpl-field]', root).forEach((b) => b.addEventListener('click', () => {
      readTemplateEditor();
      ui.templateDraft.fields.splice(Number(b.dataset.removeTplField), 1);
      render();
    }));
    $$('[data-action="template-back"]', root).forEach((b) =>
      b.addEventListener('click', () => navigate('template')));
    const saveBtn = $('[data-action="template-save"]', root);
    if (saveBtn) saveBtn.addEventListener('click', async () => {
      const data = readTemplateEditor();
      try {
        const saved = await withBtnLoading(saveBtn, 'Menyimpan template…',
          () => Store.saveTemplate(data));
        toast('Template "' + saved.name + '" tersimpan dan siap dipakai.');
        ui.templateDraft = null;
        navigate('template');
      } catch (e) {
        toast(e.message, true);
        refreshTemplatePreview();
      }
    });
    refreshTemplatePreview();
  }

  function bindTemplates(root) {
    const add = $('[data-action="template-add"]', root);
    if (add) add.addEventListener('click', () => openTemplateEditor(null, false));
    $$('[data-template-fields]', root).forEach((b) =>
      b.addEventListener('click', () => openTemplateFields(b.dataset.templateFields)));
    $$('[data-template-edit]', root).forEach((b) =>
      b.addEventListener('click', () => openTemplateEditor(b.dataset.templateEdit, false)));
    $$('[data-template-duplicate]', root).forEach((b) =>
      b.addEventListener('click', () => openTemplateEditor(b.dataset.templateDuplicate, true)));
    $$('[data-template-toggle]', root).forEach((b) =>
      b.addEventListener('click', async () => {
        const t = Store.templateBySlug(b.dataset.templateToggle);
        if (!t) return;
        try {
          await withBtnLoading(b, 'Memproses…', () =>
            Store.saveTemplate(Object.assign({}, Store.clone(t), { is_active: t.is_active === false })));
          toast('Template "' + t.name + '" kini ' + (t.is_active === false ? 'aktif.' : 'nonaktif dan tidak dapat dipilih lagi.'));
          render();
        } catch (e) { toast(e.message, true); }
      }));
    $$('[data-template-delete]', root).forEach((b) =>
      b.addEventListener('click', async () => {
        const t = Store.templateBySlug(b.dataset.templateDelete);
        if (!t) return;
        const ok = await confirmModal('Hapus template?',
          '<p>Template <strong>' + esc(t.name) + '</strong> akan dihapus permanen. '
          + 'Template yang sudah dipakai surat tidak dapat dihapus, hanya dapat dinonaktifkan.</p>',
          'Ya, hapus template', true);
        if (!ok) return;
        try {
          await withBtnLoading(b, 'Menghapus…', () => Store.deleteTemplate(t.slug));
          toast('Template "' + t.name + '" dihapus.');
          render();
        } catch (e) { toast(e.message, true); }
      }));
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
    if (mine && !isStaff() && l.status === 'diajukan') {
      actions += '<button class="btn btn-wa" data-wa="tu">Kirim Konfirmasi ke WA TU</button>';
    }
    if (mine && l.status === 'draft') {
      actions += '<button class="btn btn-danger" data-delete-draft="' + l.id + '">Hapus Draft</button>';
    }
    if (isStaff() && !mine && !creatorIsTU(l)
      && ['perlu_revisi', 'disetujui_tu', 'batal', 'terbit'].includes(l.status)) {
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
      + badge(l.status)
      + (creatorIsTU(l) ? ' <span class="badge b-tu-creator">Dibuat TU</span>' : '')
      + ' <span class="letter-number">' + esc(l.number_full || 'Belum bernomor') + '</span></p>'
      + (l.status === 'perlu_revisi' && lastReview
        ? '<div class="review-note"><strong>Catatan revisi TU:</strong><br>'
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
      + '<dt>Pembuat</dt><dd>' + esc(l.creator_name) + (creatorIsTU(l) ? ' (TU)' : '') + '</dd>'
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

  async function doTransition(letter, newStatus, btn) {
    let note = '';
    if (newStatus === 'perlu_revisi') {
      note = await askNote('Minta Revisi', 'Catatan revisi untuk pembuat surat (wajib)');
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
      const updated = await withBtnLoading(btn, 'Memproses status…',
        () => Store.transitionLetter(letter, newStatus, note));
      render();
      toast('Status surat menjadi ' + D.STATUS[newStatus] + '.');
      if (['perlu_revisi', 'disetujui_tu', 'batal'].includes(newStatus)
        && updated.created_by !== Store.user.id && !creatorIsTU(updated)) {
        const link = L.waLink(updated.creator_phone, L.waTextToGuru(updated, Store, note));
        modal({
          title: 'Kabari Guru?',
          body: '<p>Status surat <strong>' + esc(updated.number_full || '') + '</strong> kini '
            + '<strong>' + esc(D.STATUS[newStatus]) + '</strong>.'
            + (link
              ? ' Kirim kabar ke WhatsApp guru pembuat dengan pesan formal yang sudah terisi otomatis.'
              : ' Nomor WhatsApp guru pembuat belum tercatat di profilnya.')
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

  function bindExportButtons(root, getLetter, opts) {
    const run = async (btn, kind) => {
      const letter = getLetter();
      const label = btn.textContent;
      btn.disabled = true;
      btn.classList.add('btn-loading');
      btn.innerHTML = '<span class="spinner" aria-hidden="true"></span>'
        + (kind === 'pdf' ? 'Menyiapkan PDF…' : 'Menyiapkan JPG…');
      try {
        const blob = kind === 'pdf'
          ? await A.exportPdf(letter, Store, opts)
          : await A.exportJpg(letter, Store, opts);
        downloadBlob(blob, A.exportFileName(letter, kind));
        toast('Surat diunduh sebagai ' + kind.toUpperCase() + '.');
      } catch (e) {
        toast(e.message, true);
      } finally {
        btn.disabled = false;
        btn.classList.remove('btn-loading');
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
      b.addEventListener('click', () => doTransition(l, b.dataset.transition, b)));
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
          toast('Nomor WhatsApp guru pembuat belum tercatat di profilnya.', true);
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
    if (docxBtn) docxBtn.addEventListener('click', async () => {
      const name = (l.number_full || 'draft-surat').replace(/[^\w.-]+/g, '-') + '.docx';
      try {
        await withBtnLoading(docxBtn, 'Menyiapkan DOCX…', async () => {
          downloadBlob(await L.docxBlob(l, Store), name);
        });
        toast('DOCX diunduh.');
      } catch (e) {
        toast(e.message, true);
      }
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
      copy.body_snapshot = null;
      copy.created_by = Store.user.id;
      copy.creator_name = Store.user.full_name;
      copy.creator_phone = Store.user.phone || '';
      copy.form_data = Object.assign({}, copy.form_data, { _creator_role: Store.user.role });
      if (isStaff() && ['Panitia Kegiatan'].includes(copy.applicant_role)) {
        copy.applicant_role = D.ROLES[Store.user.role];
      }
      startWizard(copy);
      toast('Surat diduplikat menjadi draft baru tanpa nomor.');
    });
    const scan = $('#scan-input', root);
    if (scan) scan.addEventListener('change', async () => {
      if (!scan.files.length) return;
      showLoading('Mengunggah scan final…');
      try {
        await Store.uploadScan(l, scan.files[0]);
        render();
        toast('Scan final tersimpan sebagai arsip resmi.');
      } catch (e) {
        toast(e.message, true);
      } finally {
        hideLoading();
      }
    });
  }


  /* ---------- surat masuk ---------- */
  function incomingBadge(status) {
    return '<span class="badge b-masuk-' + esc(status) + '">'
      + esc(D.INCOMING_STATUS[status] || status) + '</span>';
  }
  function incomingCard(x) {
    return '<div class="letter-card"><div class="main">'
      + '<div><span class="unit-chip">AGENDA ' + esc(x.incoming_number || '-') + '</span> '
      + incomingBadge(x.status)
      + ' <span class="badge b-sifat-' + esc(x.sifat) + '">' + esc(D.SIFAT[x.sifat] || x.sifat) + '</span></div>'
      + '<div class="letter-subject">' + esc(x.subject || '(tanpa perihal)') + '</div>'
      + '<div class="letter-meta-line">Dari: ' + esc(x.sender || '-')
      + (x.origin_number ? ' · Nomor asal: ' + esc(x.origin_number) : '')
      + '<br>Diterima: ' + esc(L.fmtDateShort(x.received_date))
      + (x.addressed_to ? ' · Ditujukan kepada: ' + esc(x.addressed_to) : '')
      + (x.storage_path ? '<br>Scan surat tersedia.' : '') + '</div>'
      + '</div><div class="letter-actions">'
      + '<button class="btn btn-outline btn-sm" data-incoming-detail="' + x.id + '">Detail</button>'
      + '</div></div>';
  }
  function incomingRows() {
    const f = ui.filters;
    const q = f.incomingSearch.toLowerCase();
    return (Store.state.incoming || [])
      .filter((x) => !f.incomingStatus || x.status === f.incomingStatus)
      .filter((x) => !f.incomingSifat || x.sifat === f.incomingSifat)
      .filter((x) => !f.incomingMonth
        || String(x.received_date || '').slice(0, 7) === f.incomingMonth)
      .filter((x) => !q || (x.incoming_number + ' ' + x.origin_number + ' ' + x.sender
        + ' ' + x.subject + ' ' + x.addressed_to).toLowerCase().includes(q))
      .sort((a, b) => String(b.received_date).localeCompare(String(a.received_date))
        || (Number(b.agenda_number) || 0) - (Number(a.agenda_number) || 0));
  }
  function viewIncoming() {
    const f = ui.filters;
    const rows = incomingRows();
    const baru = (Store.state.incoming || []).filter((x) => x.status === 'baru').length;
    return '<h1>Surat Masuk</h1>'
      + '<p class="muted">Catat surat yang diterima sekolah, beri nomor agenda masuk, '
      + 'tulis disposisinya, dan arsipkan scan-nya. '
      + (baru ? '<strong>' + baru + ' surat baru</strong> belum didisposisikan.' : 'Tidak ada surat baru yang menunggu.')
      + '</p>'
      + '<div class="toolbar">'
      + '<input class="input search-box" data-filter="incomingSearch" placeholder="Cari pengirim, perihal, nomor…" value="' + esc(f.incomingSearch) + '">'
      + '<input type="month" class="input filter-select" data-filter="incomingMonth" value="' + esc(f.incomingMonth) + '" aria-label="Filter bulan diterima">'
      + statusFilter(f.incomingStatus, [['', 'Semua status']].concat(
        Object.entries(D.INCOMING_STATUS)), 'incomingStatus')
      + statusFilter(f.incomingSifat, [['', 'Semua sifat']].concat(
        Object.entries(D.SIFAT)), 'incomingSifat')
      + '<div class="spacer"></div>'
      + '<button class="btn btn-gold" data-action="incoming-add">＋ Catat Surat Masuk</button>'
      + '</div>'
      + (rows.length
        ? '<table class="data incoming-table"><thead><tr><th>No. Agenda</th><th>Diterima</th>'
          + '<th>Pengirim</th><th>Perihal</th><th>Sifat</th><th>Status</th><th></th></tr></thead><tbody>'
          + rows.map((x) =>
            '<tr><td><span class="letter-number">' + esc(x.incoming_number || '-') + '</span>'
            + (x.origin_number ? '<br><span class="small muted">Asal: ' + esc(x.origin_number) + '</span>' : '')
            + '</td><td>' + esc(L.fmtDateShort(x.received_date))
            + (x.letter_date ? '<br><span class="small muted">Surat: ' + esc(L.fmtDateShort(x.letter_date)) + '</span>' : '')
            + '</td><td><strong>' + esc(x.sender) + '</strong>'
            + (x.addressed_to ? '<br><span class="small muted">Kepada: ' + esc(x.addressed_to) + '</span>' : '')
            + '</td><td>' + esc(x.subject)
            + (x.storage_path ? '<br><span class="small muted">Scan tersedia</span>' : '')
            + '</td><td><span class="badge b-sifat-' + esc(x.sifat) + '">'
            + esc(D.SIFAT[x.sifat] || x.sifat) + '</span></td>'
            + '<td>' + incomingBadge(x.status) + '</td>'
            + '<td><div class="letter-actions">'
            + '<button class="btn btn-outline btn-sm" data-incoming-detail="' + x.id + '">Detail</button>'
            + '<button class="btn btn-outline btn-sm" data-incoming-edit="' + x.id + '">Ubah</button>'
            + '<button class="btn btn-danger btn-sm" data-incoming-delete="' + x.id + '">Hapus</button>'
            + '</div></td></tr>').join('')
          + '</tbody></table>'
        : '<div class="card empty"><span class="big">⇥</span>Belum ada surat masuk yang cocok. '
          + 'Klik Catat Surat Masuk untuk mencatat yang pertama.</div>');
  }

  function openIncomingDetail(id) {
    ui.incomingDetailId = id;
    ui.route = 'surat-masuk-detail';
    location.hash = '#/surat-masuk/' + id;
    render();
  }
  function viewIncomingDetail() {
    const x = Store.incomingById(ui.incomingDetailId);
    if (!x) return '<div class="card empty">Surat masuk tidak ditemukan.</div>';
    const isImage = x.scan_data && String(x.scan_data).startsWith('data:image');
    return '<button class="btn btn-outline btn-sm" data-action="incoming-back">← Kembali ke Surat Masuk</button>'
      + '<h1 style="margin-top:12px">' + esc(x.subject) + '</h1>'
      + '<p><span class="unit-chip">AGENDA ' + esc(x.incoming_number || '-') + '</span> '
      + incomingBadge(x.status)
      + ' <span class="badge b-sifat-' + esc(x.sifat) + '">' + esc(D.SIFAT[x.sifat] || x.sifat) + '</span></p>'
      + '<div class="detail-grid"><div class="grid">'
      + '<div class="card"><h2>Keterangan Surat Masuk</h2><dl class="kv">'
      + '<dt>Pengirim</dt><dd>' + esc(x.sender) + '</dd>'
      + '<dt>Nomor Surat Asal</dt><dd>' + esc(x.origin_number || '-') + '</dd>'
      + '<dt>Tanggal Surat</dt><dd>' + esc(x.letter_date ? L.fmtDate(x.letter_date) : '-') + '</dd>'
      + '<dt>Tanggal Diterima</dt><dd>' + esc(L.fmtDate(x.received_date)) + '</dd>'
      + '<dt>Ditujukan Kepada</dt><dd>' + esc(x.addressed_to || '-') + '</dd>'
      + '<dt>Dicatat Oleh</dt><dd>' + esc(x.recorded_by_name || 'Staff TU') + '</dd>'
      + '<dt>Scan</dt><dd>' + esc(x.scan_name || (x.storage_path ? 'Tersedia' : 'Belum diunggah')) + '</dd>'
      + '</dl></div>'
      + '<div class="card"><h2>Disposisi / Catatan</h2>'
      + (x.disposition_note
        ? '<p style="white-space:pre-wrap;margin:0">' + esc(x.disposition_note) + '</p>'
        : '<p class="muted" style="margin:0">Belum ada disposisi. Ubah catatan ini untuk menulis instruksi diteruskan kepada siapa.</p>')
      + '</div>'
      + (isImage
        ? '<div class="card"><h2>Pratinjau Scan</h2><img class="scan-preview" src="'
          + esc(x.scan_data) + '" alt="Scan surat masuk"></div>' : '')
      + '</div><div class="grid">'
      + '<div class="card"><h2>Tindakan</h2><div class="grid" style="gap:10px">'
      + '<label class="field" style="margin:0"><span>Ubah Status</span>'
      + '<select class="input" id="incoming-status-change">'
      + Object.entries(D.INCOMING_STATUS).map(([v, label]) =>
        '<option value="' + v + '"' + (x.status === v ? ' selected' : '') + '>' + esc(label) + '</option>').join('')
      + '</select></label>'
      + '<button class="btn btn-blue" data-action="incoming-status-save">Simpan Status</button>'
      + (x.storage_path
        ? '<button class="btn btn-outline" data-action="incoming-scan-view">Lihat Scan</button>'
          + '<button class="btn btn-outline" data-action="incoming-scan-download">Unduh Scan</button>' : '')
      + '<button class="btn btn-outline" data-action="incoming-print-disposition">Cetak Lembar Disposisi</button>'
      + '<button class="btn btn-gold" data-incoming-edit="' + x.id + '">Ubah Catatan</button>'
      + '<button class="btn btn-danger" data-incoming-delete="' + x.id + '">Hapus Catatan</button>'
      + '</div></div></div></div>';
  }

  function dispositionSheetHTML(x) {
    return '<article class="a4 disposition-sheet">'
      + '<div style="text-align:center;font-weight:bold;font-size:14pt">LEMBAR DISPOSISI</div>'
      + '<div style="text-align:center;margin-bottom:14px">SMA Negeri 1 Bancar</div>'
      + '<table class="participants-table"><tbody>'
      + '<tr><td style="width:34%"><strong>Nomor Agenda Masuk</strong></td><td>' + esc(x.incoming_number || '-') + '</td></tr>'
      + '<tr><td><strong>Tanggal Diterima</strong></td><td>' + esc(L.fmtDate(x.received_date)) + '</td></tr>'
      + '<tr><td><strong>Pengirim</strong></td><td>' + esc(x.sender) + '</td></tr>'
      + '<tr><td><strong>Nomor Surat Asal</strong></td><td>' + esc(x.origin_number || '-') + '</td></tr>'
      + '<tr><td><strong>Tanggal Surat</strong></td><td>' + esc(x.letter_date ? L.fmtDate(x.letter_date) : '-') + '</td></tr>'
      + '<tr><td><strong>Perihal</strong></td><td>' + esc(x.subject) + '</td></tr>'
      + '<tr><td><strong>Sifat</strong></td><td>' + esc(D.SIFAT[x.sifat] || x.sifat) + '</td></tr>'
      + '<tr><td><strong>Ditujukan Kepada</strong></td><td>' + esc(x.addressed_to || '-') + '</td></tr>'
      + '<tr><td><strong>Disposisi / Instruksi</strong></td><td style="min-height:90px;white-space:pre-wrap">'
      + esc(x.disposition_note || '') + '<br><br><br></td></tr>'
      + '</tbody></table>'
      + '<div class="sign-row"><div class="sign-block"><div>Bancar, '
      + esc(L.fmtDateShort(new Date().toISOString().slice(0, 10))) + '</div>'
      + '<div>Staff Tata Usaha,</div><div class="sign-space"></div>'
      + '<div class="sign-name">(nama dan tanda tangan)</div></div></div></article>';
  }

  function openIncomingForm(existing) {
    const x = existing || {
      received_date: new Date().toISOString().slice(0, 10),
      letter_date: '', agenda_number: '', origin_number: '', sender: '',
      subject: '', sifat: 'biasa', addressed_to: 'Kepala SMA Negeri 1 Bancar',
      disposition_note: '', status: 'baru', scan_name: ''
    };
    const year = Number(String(x.received_date).slice(0, 4)) || new Date().getFullYear();
    const suggested = Store.nextAgendaNumber(year, x.id);
    const root = $('#modal-root');
    root.innerHTML = '<div class="modal-scrim"><div class="modal modal-wide" role="dialog" aria-modal="true">'
      + '<h2>' + (existing ? 'Ubah Surat Masuk' : 'Catat Surat Masuk') + '</h2>'
      + '<form id="incoming-form"><div class="form-grid">'
      + '<label class="field"><span>Nomor Agenda Masuk <span class="hint">(kosongkan untuk otomatis: '
      + suggested + ')</span></span>'
      + '<input class="input" id="im-agenda" type="number" min="1" value="'
      + esc(x.agenda_number || '') + '" placeholder="Otomatis: ' + suggested + '"></label>'
      + '<label class="field"><span>Tanggal Diterima</span>'
      + '<input class="input" id="im-received" type="date" required value="' + esc(x.received_date) + '"></label>'
      + '<label class="field"><span>Tanggal Surat</span>'
      + '<input class="input" id="im-letter-date" type="date" value="' + esc(x.letter_date || '') + '"></label>'
      + '<label class="field"><span>Nomor Surat Asal</span>'
      + '<input class="input" id="im-origin" value="' + esc(x.origin_number || '')
      + '" placeholder="Nomor pada surat yang diterima"></label>'
      + '<label class="field full"><span>Pengirim / Instansi</span>'
      + '<input class="input" id="im-sender" required value="' + esc(x.sender)
      + '" placeholder="Contoh: Dinas Pendidikan Provinsi Jawa Timur"></label>'
      + '<label class="field full"><span>Perihal</span>'
      + '<input class="input" id="im-subject" required value="' + esc(x.subject) + '"></label>'
      + '<label class="field"><span>Sifat</span><select class="input" id="im-sifat">'
      + Object.entries(D.SIFAT).map(([v, label]) =>
        '<option value="' + v + '"' + (x.sifat === v ? ' selected' : '') + '>' + esc(label) + '</option>').join('')
      + '</select></label>'
      + '<label class="field"><span>Status</span><select class="input" id="im-status">'
      + Object.entries(D.INCOMING_STATUS).map(([v, label]) =>
        '<option value="' + v + '"' + (x.status === v ? ' selected' : '') + '>' + esc(label) + '</option>').join('')
      + '</select></label>'
      + '<label class="field full"><span>Ditujukan Kepada</span>'
      + '<input class="input" id="im-addressed" value="' + esc(x.addressed_to || '')
      + '" placeholder="Contoh: Kepala Sekolah, Waka Kurikulum, Bendahara"></label>'
      + '<label class="field full"><span>Disposisi / Catatan</span>'
      + '<textarea class="input" id="im-disposition" rows="3" '
      + 'placeholder="Instruksi diteruskan kepada siapa dan tindak lanjutnya">'
      + esc(x.disposition_note || '') + '</textarea></label>'
      + '<label class="field full"><span>Scan / Foto Surat (PDF, JPG, PNG)</span>'
      + '<input class="input" id="im-scan" type="file" accept=".pdf,image/jpeg,image/png,image/webp">'
      + '<span class="hint">' + (x.scan_name
        ? 'Scan sekarang: ' + esc(x.scan_name) + '. Pilih berkas baru untuk menggantinya.'
        : 'Boleh dikosongkan dulu dan dilengkapi kemudian lewat menu Ubah.') + '</span></label>'
      + '</div>'
      + '<div class="modal-actions">'
      + '<button class="btn btn-gold" type="submit" id="im-save">'
      + (existing ? 'Simpan Perubahan' : 'Simpan Surat Masuk') + '</button>'
      + '<button class="btn btn-outline" type="button" id="im-cancel">Batal</button>'
      + '</div></form></div></div>';
    $('#im-cancel').addEventListener('click', closeModal);
    $('#incoming-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = $('#im-save');
      const data = {
        id: existing ? existing.id : null,
        agenda_number: $('#im-agenda').value,
        received_date: $('#im-received').value,
        letter_date: $('#im-letter-date').value,
        origin_number: $('#im-origin').value,
        sender: $('#im-sender').value,
        subject: $('#im-subject').value,
        sifat: $('#im-sifat').value,
        status: $('#im-status').value,
        addressed_to: $('#im-addressed').value,
        disposition_note: $('#im-disposition').value
      };
      const file = $('#im-scan').files[0] || null;
      try {
        const saved = await withBtnLoading(btn, 'Menyimpan surat masuk…',
          () => Store.saveIncoming(data, file));
        closeModal();
        toast('Surat masuk tersimpan dengan nomor agenda ' + saved.incoming_number + '.');
        if (ui.route === 'surat-masuk-detail') ui.incomingDetailId = saved.id;
        render();
      } catch (err) {
        toast(err.message, true);
      }
    });
    const sender = $('#im-sender');
    if (sender && !existing) sender.focus();
  }

  async function deleteIncomingWithConfirm(x, after) {
    const ok = await confirmModal('Hapus catatan surat masuk?',
      '<p>Catatan agenda <strong>' + esc(x.incoming_number || '-') + '</strong> dari '
      + esc(x.sender) + ' tentang “' + esc(x.subject) + '” akan dihapus'
      + (x.storage_path ? ' beserta scan-nya' : '') + '. Tindakan ini tidak dapat dibatalkan.</p>',
      'Ya, hapus catatan', true);
    if (!ok) return;
    showLoading('Menghapus surat masuk…');
    try {
      await Store.deleteIncoming(x.id);
      toast('Catatan surat masuk dihapus.');
      if (after) after(); else render();
    } catch (e) {
      toast(e.message, true);
    } finally {
      hideLoading();
    }
  }

  function bindIncoming(root) {
    const add = $('[data-action="incoming-add"]', root);
    if (add) add.addEventListener('click', () => openIncomingForm(null));
    $$('[data-incoming-detail]', root).forEach((b) =>
      b.addEventListener('click', () => openIncomingDetail(b.dataset.incomingDetail)));
    $$('[data-incoming-edit]', root).forEach((b) =>
      b.addEventListener('click', () =>
        openIncomingForm(Store.incomingById(b.dataset.incomingEdit))));
    $$('[data-incoming-delete]', root).forEach((b) =>
      b.addEventListener('click', () => {
        const x = Store.incomingById(b.dataset.incomingDelete);
        if (x) deleteIncomingWithConfirm(x, () => {
          if (ui.route === 'surat-masuk-detail') navigate('surat-masuk');
          else render();
        });
      }));
    const back = $('[data-action="incoming-back"]', root);
    if (back) back.addEventListener('click', () => navigate('surat-masuk'));
    const x = Store.incomingById(ui.incomingDetailId);
    if (!x || ui.route !== 'surat-masuk-detail') return;
    const statusSave = $('[data-action="incoming-status-save"]', root);
    if (statusSave) statusSave.addEventListener('click', async () => {
      const status = $('#incoming-status-change', root).value;
      try {
        await withBtnLoading(statusSave, 'Menyimpan status…',
          () => Store.saveIncoming(Object.assign({}, x, { status }), null));
        toast('Status surat masuk menjadi ' + D.INCOMING_STATUS[status] + '.');
        render();
      } catch (e) { toast(e.message, true); }
    });
    const scanView = $('[data-action="incoming-scan-view"]', root);
    if (scanView) scanView.addEventListener('click', async () => {
      try {
        const url = await withBtnLoading(scanView, 'Menyiapkan scan…',
          () => Store.incomingScanObjectUrl(x));
        window.open(url, '_blank');
      } catch (e) { toast(e.message, true); }
    });
    const scanDownload = $('[data-action="incoming-scan-download"]', root);
    if (scanDownload) scanDownload.addEventListener('click', async () => {
      try {
        const url = await withBtnLoading(scanDownload, 'Menyiapkan unduhan…',
          () => Store.incomingScanObjectUrl(x));
        const a = document.createElement('a');
        a.href = url;
        a.download = x.scan_name || ('surat-masuk-' + (x.incoming_number || x.id));
        document.body.appendChild(a);
        a.click();
        a.remove();
        toast('Scan surat masuk diunduh.');
      } catch (e) { toast(e.message, true); }
    });
    const printBtn = $('[data-action="incoming-print-disposition"]', root);
    if (printBtn) printBtn.addEventListener('click', () => {
      $('#print-area').innerHTML = dispositionSheetHTML(x);
      window.print();
      toast('Lembar disposisi siap dicetak.', 'info');
    });
  }

  /* ---------- pengaturan admin ---------- */
  function assetCard(kind, target, title, subtitle) {
    const isKopLogo = kind === 'kop-logo';
    const customUrl = isKopLogo
      ? ((target.letterhead || {}).logo_url || (target.letterhead || {}).logo_path || '')
      : '';
    const url = isKopLogo
      ? (customUrl || 'assets/logo-provinsi-jatim.svg')
      : kind === 'stamp' ? target.stamp_url : target.signature_url;
    const width = isKopLogo ? 65
      : kind === 'stamp' ? (target.stamp_width || 110) : (target.signature_width || 150);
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
      + (isKopLogo
        ? '<p class="muted small">' + (customUrl
          ? 'Gambar unggahan Admin sedang dipakai. Menghapusnya mengembalikan lambang Provinsi Jawa Timur bawaan aplikasi.'
          : 'Lambang Provinsi Jawa Timur bawaan aplikasi sedang dipakai. Logo SMA Negeri 1 Bancar tidak dipakai pada kop surat Sekolah.')
          + '</p>'
        : '<label class="field" style="margin-top:12px"><span>Lebar di surat: '
          + '<span data-asset-width-label="' + esc(key) + '">' + width + '</span> px</span>'
          + '<input type="range" min="' + min + '" max="' + max + '" step="2" value="' + width
          + '" data-asset-width="' + esc(key) + '" aria-label="Lebar ' + esc(title) + ' di surat"></label>')
      + '<div class="asset-actions">'
      + '<label class="btn btn-gold" style="margin:0">'
      + (isKopLogo ? (customUrl ? 'Ganti Logo Kop Provinsi' : 'Unggah Logo Kop Provinsi')
        : (url ? 'Ganti Gambar' : 'Unggah Gambar'))
      + '<input type="file" accept="image/png,image/jpeg,image/webp" hidden data-asset-file="'
      + esc(key) + '"></label>'
      + ((isKopLogo ? customUrl : url)
        ? '<button class="btn btn-danger" data-asset-delete="' + esc(key) + '">'
          + (isKopLogo ? 'Hapus Unggahan' : 'Hapus') + '</button>'
        : '')
      + '</div></div>';
  }
  function assetTarget(key) {
    const [kind, id] = key.split(':');
    const target = (kind === 'stamp' || kind === 'kop-logo')
      ? Store.state.units.find((u) => u.id === id)
      : Store.state.signatories.find((s) => s.id === id);
    return { kind, target };
  }
  function settingsRow(title, meta, actions) {
    return '<div class="settings-row"><div class="main">'
      + '<div class="settings-title">' + title + '</div>'
      + '<div class="letter-meta-line">' + meta + '</div></div>'
      + '<div class="letter-actions">' + actions + '</div></div>';
  }
  function viewSettings() {
    return '<h1>Pengaturan Admin</h1>'
      + '<p class="muted">Semua data master dapat ditambah, diubah, dan dihapus dari halaman ini: '
      + 'unit penerbit beserta nomor WhatsApp TU dan kopnya, penandatangan beserta pangkat/golongan, '
      + 'kode klasifikasi, tanda tangan, dan stempel. '
      + (Store.mode === 'demo' ? 'Di Mode Demo perubahan tersimpan di perangkat ini.' : 'Perubahan tersimpan ke database Supabase.')
      + '</p>'

      + '<div class="card" style="margin-bottom:16px"><div class="toolbar" style="margin-top:0">'
      + '<h2 style="margin:0">Unit Penerbit dan Nomor WhatsApp TU</h2><div class="spacer"></div>'
      + '<button class="btn btn-gold btn-sm" data-action="unit-add">＋ Tambah Unit</button></div>'
      + '<p class="muted small">Nomor WhatsApp TU adalah tujuan tombol Kirim Konfirmasi ke WA TU. '
      + 'Format bebas, misalnya 0812xxxxxxx; aplikasi menormalkannya menjadi 62. '
      + 'Unit yang masih mempunyai surat, template, penandatangan, atau kode tidak dapat dihapus.</p>'
      + Store.state.units.map((u) => settingsRow(
        esc(u.name) + ' <span class="unit-chip">' + esc(u.slug.toUpperCase()) + '</span>',
        'WA TU: ' + esc(u.wa_number || 'belum diatur')
          + ' · Kode unit: ' + esc(u.unit_code)
          + '<br>Pola nomor: <span class="letter-number">' + esc(u.number_pattern) + '</span>'
          + '<br>Kop: ' + esc(((u.letterhead || {}).lines || []).join(' · ') || '-'),
        '<button class="btn btn-outline btn-sm" data-unit-edit="' + u.id + '">Ubah</button>'
          + '<button class="btn btn-danger btn-sm" data-unit-delete="' + u.id + '">Hapus</button>'
      )).join('')
      + '</div>'

      + '<div class="card" style="margin-bottom:16px"><div class="toolbar" style="margin-top:0">'
      + '<h2 style="margin:0">Penandatangan</h2><div class="spacer"></div>'
      + '<button class="btn btn-gold btn-sm" data-action="sign-add">＋ Tambah Penandatangan</button></div>'
      + '<p class="muted small">Di surat urutannya: jabatan, tanda tangan dan stempel, nama, '
      + '<strong>pangkat/golongan</strong>, lalu NIP. Isi NIP tanpa awalan “NIP”, '
      + 'misalnya cukup angkanya saja; bila terlanjur tertulis, aplikasi membersihkannya. '
      + 'Penandatangan yang sudah mempunyai tanda tangan terunggah akan dinonaktifkan, bukan dihapus, '
      + 'agar surat lama tidak berubah.</p>'
      + Store.state.signatories.map((x) => settingsRow(
        esc(x.position_label) + ' <span class="unit-chip">' + esc(x.unit_slug.toUpperCase()) + '</span>'
          + (x.is_active === false ? ' <span class="badge b-batal">Nonaktif</span>' : ''),
        esc(x.person_name || 'Nama belum diisi')
          + ((x.rank_grade || x.rank_label) ? '<br>Pangkat/Golongan: ' + esc(x.rank_grade || x.rank_label) : '<br>Pangkat/Golongan: belum diisi')
          + '<br>NIP: ' + esc(L.cleanNip(x.nip) || 'belum diisi')
          + ' · Tanda tangan: ' + (x.signature_url ? 'sudah diunggah' : 'belum diunggah'),
        '<button class="btn btn-outline btn-sm" data-sign-edit="' + x.id + '">Ubah</button>'
          + (x.is_active === false
            ? '<button class="btn btn-blue btn-sm" data-sign-activate="' + x.id + '">Aktifkan</button>' : '')
          + '<button class="btn btn-danger btn-sm" data-sign-delete="' + x.id + '">Hapus</button>'
      )).join('')
      + '</div>'

      + '<div class="card" style="margin-bottom:16px"><div class="toolbar" style="margin-top:0">'
      + '<h2 style="margin:0">Kode Klasifikasi</h2><div class="spacer"></div>'
      + '<button class="btn btn-gold btn-sm" data-action="code-add">＋ Tambah Kode</button></div>'
      + '<p class="muted small">Kode harus unik pada unit yang sama. '
      + 'Kode yang sudah dipakai surat tercatat tidak dapat dihapus, hanya labelnya yang dapat diubah.</p>'
      + (Store.state.codes.length
        ? Store.state.codes.map((c) => settingsRow(
          '<span class="letter-number">' + esc(c.code) + '</span> '
            + '<span class="unit-chip">' + esc(c.unit_slug.toUpperCase()) + '</span>',
          esc(c.label),
          '<button class="btn btn-outline btn-sm" data-code-edit="' + c.id + '">Ubah</button>'
            + '<button class="btn btn-danger btn-sm" data-code-delete="' + c.id + '">Hapus</button>'
        )).join('')
        : '<p class="muted">Belum ada kode klasifikasi.</p>')
      + '</div>'

      + '<div class="card" style="margin-bottom:16px"><h2>Logo Kop Surat Sekolah</h2>'
      + '<p class="muted small">Kop unit Sekolah memakai <strong>lambang Provinsi Jawa Timur</strong> '
      + 'sesuai template terbaru Admin TU, bukan logo SMA Negeri 1 Bancar. Logo sekolah tetap dipakai '
      + 'sebagai ikon aplikasi, sidebar, dan halaman masuk. Teks kop tetap dapat diubah pada kartu '
      + 'Unit Penerbit di atas. Bila gambar unggahan dihapus, aplikasi kembali ke lambang provinsi bawaan.</p>'
      + '<div class="asset-grid">'
      + Store.state.units.filter((u) => u.slug === 'sekolah').map((u) =>
        assetCard('kop-logo', u, 'Logo Kop Provinsi Jawa Timur',
          'Lambang provinsi untuk kop surat unit Sekolah. Unggah hanya bila Admin TU mempunyai berkas lambang provinsi yang lebih bersih.')).join('')
      + '</div></div>'

      + '<div class="card" style="margin-bottom:16px"><h2>Tanda Tangan dan Stempel</h2>'
      + '<p class="muted small">Paling bagus memakai <strong>PNG transparan</strong>. '
      + 'Foto atau scan tanda tangan/stempel di <strong>kertas putih</strong> (JPG biasa) juga bisa: '
      + 'aplikasi menghapus latar putihnya secara otomatis menjadi transparan. '
      + 'Latar berwarna atau bercorak hasilnya kurang bersih, jadi gunakan kertas putih polos '
      + 'dengan pencahayaan merata. Tanda tangan dan stempel tampil resmi pada surat yang sudah '
      + 'disetujui Staff TU; sebelumnya tampil pudar berlabel pratinjau.</p>'
      + '<h3 style="margin-top:16px">Tanda Tangan per Penandatangan</h3>'
      + '<div class="asset-grid">'
      + Store.state.signatories.map((x) => assetCard('signature', x,
        x.position_label,
        'Unit ' + x.unit_slug.toUpperCase() + (x.person_name ? ' · ' + x.person_name : ''))).join('')
      + '</div>'
      + '<h3 style="margin-top:20px">Stempel per Unit Penerbit</h3>'
      + '<div class="asset-grid">'
      + Store.state.units.map((u) => assetCard('stamp', u,
        'Stempel Unit ' + u.name,
        'Menimpa sebagian tanda tangan seperti praktik surat resmi.')).join('')
      + '</div></div>';
  }

  function settingsFormModal(title, fieldsHtml, saveLabel, onSave) {
    const root = $('#modal-root');
    root.innerHTML = '<div class="modal-scrim"><div class="modal modal-wide" role="dialog" aria-modal="true">'
      + '<h2>' + esc(title) + '</h2><form id="settings-form">' + fieldsHtml
      + '<div class="modal-actions">'
      + '<button class="btn btn-gold" type="submit" id="settings-save">' + esc(saveLabel) + '</button>'
      + '<button class="btn btn-outline" type="button" id="settings-cancel">Batal</button>'
      + '</div></form></div></div>';
    $('#settings-cancel').addEventListener('click', closeModal);
    $('#settings-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = $('#settings-save');
      try {
        await withBtnLoading(btn, 'Menyimpan…', onSave);
        closeModal();
        render();
      } catch (err) {
        toast(err.message, true);
      }
    });
  }
  function unitOptions(selected) {
    return Store.state.units.map((u) =>
      '<option value="' + esc(u.slug) + '"' + (selected === u.slug ? ' selected' : '')
      + '>' + esc(u.name) + '</option>').join('');
  }
  function openUnitForm(existing) {
    const u = existing || {
      name: '', unit_code: '', wa_number: '', number_pattern: '{nomor}/{unit}/{tahun}',
      letterhead: { lines: [], address: '', contact: '' }
    };
    const lh = u.letterhead || { lines: [], address: '', contact: '' };
    settingsFormModal(existing ? 'Ubah Unit ' + u.name : 'Tambah Unit Penerbit',
      '<div class="form-grid">'
      + '<label class="field"><span>Nama Unit</span><input class="input" id="un-name" required value="'
      + esc(u.name) + '" placeholder="Contoh: Sekolah, DWP, OSIS, Yayasan"></label>'
      + '<label class="field"><span>Kode Unit pada Nomor Surat</span><input class="input" id="un-code" value="'
      + esc(u.unit_code) + '" placeholder="Contoh: 101.6.22.6"></label>'
      + '<label class="field"><span>Nomor WhatsApp TU</span><input class="input" id="un-wa" inputmode="tel" value="'
      + esc(u.wa_number || '') + '" placeholder="Contoh: 081234567890"></label>'
      + '<label class="field"><span>Pola Nomor Surat</span><input class="input" id="un-pattern" required value="'
      + esc(u.number_pattern) + '">'
      + '<span class="hint">Token: {kode} {kegiatan} {unit} {nomor} {bulan_romawi} {bulan} {tahun}. '
      + 'Mengubah pola hanya memengaruhi surat berikutnya.</span></label>'
      + '<label class="field full"><span>Kop Surat <span class="hint">(satu baris per baris kop)</span></span>'
      + '<textarea class="input" id="un-kop" rows="4">' + esc((lh.lines || []).join('\n')) + '</textarea></label>'
      + '<label class="field full"><span>Alamat pada Kop</span><textarea class="input" id="un-address" rows="2">'
      + esc(lh.address || '') + '</textarea></label>'
      + '<label class="field full"><span>Kontak pada Kop <span class="hint">(satu baris per baris kontak)</span></span>'
      + '<textarea class="input" id="un-contact" rows="3" placeholder="Telepon ..., Faksimile: -,\nPos-el: ..., Laman: ...">'
      + esc(lh.contact || '') + '</textarea>'
      + (u.slug === 'sekolah'
        ? '<span class="hint">Gambar di kiri kop unit Sekolah adalah lambang Provinsi Jawa Timur. '
          + 'Logo SMA Negeri 1 Bancar hanya identitas aplikasi, bukan kop surat.</span>' : '')
      + '</label>'
      + '</div>',
      existing ? 'Simpan Unit' : 'Tambah Unit',
      async () => {
        const saved = await Store.saveUnit({
          id: existing ? existing.id : null,
          name: $('#un-name').value, unit_code: $('#un-code').value,
          wa_number: $('#un-wa').value, number_pattern: $('#un-pattern').value,
          letterhead_lines: $('#un-kop').value,
          letterhead_address: $('#un-address').value,
          letterhead_contact: $('#un-contact').value
        });
        toast('Unit ' + saved.name + ' tersimpan.');
      });
  }
  function openSignatoryForm(existing) {
    const x = existing || {
      unit_slug: Store.state.units[0] ? Store.state.units[0].slug : 'sekolah',
      position_label: '', person_name: '', rank_grade: '', nip: '',
      sort_order: 1, is_active: true
    };
    settingsFormModal(existing ? 'Ubah Penandatangan' : 'Tambah Penandatangan',
      '<div class="form-grid">'
      + '<label class="field"><span>Unit</span><select class="input" id="sg-unit">'
      + unitOptions(x.unit_slug) + '</select></label>'
      + '<label class="field"><span>Jabatan</span><input class="input" id="sg-position" required value="'
      + esc(x.position_label) + '" placeholder="Contoh: Kepala SMA Negeri 1 Bancar"></label>'
      + '<label class="field full"><span>Nama Lengkap beserta Gelar</span>'
      + '<input class="input" id="sg-name" value="' + esc(x.person_name || '') + '"></label>'
      + '<label class="field"><span>Pangkat / Golongan</span>'
      + '<input class="input" id="sg-rank" value="' + esc(x.rank_grade || x.rank_label || '')
      + '" placeholder="Contoh: Penata TK. I, III/d">'
      + '<span class="hint">Tampil di bawah nama, di atas NIP.</span></label>'
      + '<label class="field"><span>NIP</span><input class="input" id="sg-nip" inputmode="numeric" value="'
      + esc(L.cleanNip(x.nip)) + '" placeholder="Angka NIP saja, tanpa awalan NIP"></label>'
      + '<label class="field"><span>Urutan Tampil</span><input class="input" id="sg-sort" type="number" min="1" value="'
      + esc(x.sort_order || 1) + '"></label>'
      + '<label class="field"><span>Status</span><select class="input" id="sg-active">'
      + '<option value="1"' + (x.is_active !== false ? ' selected' : '') + '>Aktif</option>'
      + '<option value="0"' + (x.is_active === false ? ' selected' : '') + '>Nonaktif</option>'
      + '</select></label>'
      + '</div>',
      existing ? 'Simpan Penandatangan' : 'Tambah Penandatangan',
      async () => {
        const saved = await Store.saveSignatory({
          id: existing ? existing.id : null,
          unit_slug: $('#sg-unit').value,
          position_label: $('#sg-position').value,
          person_name: $('#sg-name').value,
          rank_grade: $('#sg-rank').value,
          nip: $('#sg-nip').value,
          sort_order: $('#sg-sort').value,
          is_active: $('#sg-active').value === '1'
        });
        toast('Penandatangan ' + saved.position_label + ' tersimpan.');
        if (saved._rankWarning) toast(saved._rankWarning, 'info');
      });
  }
  function openCodeForm(existing) {
    const c = existing || {
      unit_slug: Store.state.units[0] ? Store.state.units[0].slug : 'sekolah',
      code: '', label: ''
    };
    settingsFormModal(existing ? 'Ubah Kode Klasifikasi' : 'Tambah Kode Klasifikasi',
      '<div class="form-grid">'
      + '<label class="field"><span>Unit</span><select class="input" id="cd-unit">'
      + unitOptions(c.unit_slug) + '</select></label>'
      + '<label class="field"><span>Kode</span><input class="input" id="cd-code" required value="'
      + esc(c.code) + '" placeholder="Contoh: 400.3.8"></label>'
      + '<label class="field full"><span>Label Kode</span><input class="input" id="cd-label" required value="'
      + esc(c.label) + '" placeholder="Nama resmi kelompok surat kode ini"></label>'
      + '</div>',
      existing ? 'Simpan Kode' : 'Tambah Kode',
      async () => {
        const saved = await Store.saveCode({
          id: existing ? existing.id : null,
          unit_slug: $('#cd-unit').value,
          code: $('#cd-code').value,
          label: $('#cd-label').value
        });
        toast('Kode ' + saved.code + ' tersimpan.');
      });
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
      : kind === 'kop-logo'
        ? 'Logo Kop Provinsi Jawa Timur'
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
    const save = async (dataUrl, btn) => {
      try {
        await withBtnLoading(btn, 'Menyimpan gambar…',
          () => Store.saveAsset(kind, target, dataUrl));
        closeModal();
        render();
        toast(kind === 'kop-logo'
          ? 'Logo kop provinsi tersimpan dan akan tampil pada kop surat Sekolah.'
          : title + ' tersimpan dan akan tampil pada surat yang disetujui TU.');
      } catch (e) {
        toast(e.message, true);
      }
    };
    $('#asset-use-processed').addEventListener('click', (e) => save(processedUrl, e.currentTarget));
    $('#asset-use-original').addEventListener('click', (e) => save(prepared.originalDataUrl, e.currentTarget));
    $('#asset-cancel').addEventListener('click', closeModal);
  }

  function bindSettings(root) {
    const on = (sel, fn) => { const el = $(sel, root); if (el) el.addEventListener('click', fn); };
    on('[data-action="unit-add"]', () => openUnitForm(null));
    on('[data-action="sign-add"]', () => openSignatoryForm(null));
    on('[data-action="code-add"]', () => openCodeForm(null));
    $$('[data-unit-edit]', root).forEach((b) => b.addEventListener('click', () =>
      openUnitForm(Store.state.units.find((u) => u.id === b.dataset.unitEdit))));
    $$('[data-sign-edit]', root).forEach((b) => b.addEventListener('click', () =>
      openSignatoryForm(Store.state.signatories.find((x) => x.id === b.dataset.signEdit))));
    $$('[data-code-edit]', root).forEach((b) => b.addEventListener('click', () =>
      openCodeForm(Store.state.codes.find((c) => c.id === b.dataset.codeEdit))));

    $$('[data-unit-delete]', root).forEach((b) => b.addEventListener('click', async () => {
      const u = Store.state.units.find((x) => x.id === b.dataset.unitDelete);
      if (!u) return;
      const ok = await confirmModal('Hapus unit ' + u.name + '?',
        '<p>Unit ini akan dihapus dari daftar unit penerbit. '
        + 'Bila masih mempunyai surat, template, penandatangan, atau kode, penghapusan akan ditolak '
        + 'dengan penjelasan.</p>', 'Ya, hapus unit', true);
      if (!ok) return;
      try {
        await withBtnLoading(b, 'Menghapus…', () => Store.deleteUnit(u.id));
        toast('Unit ' + u.name + ' dihapus.');
        render();
      } catch (e) { toast(e.message, true); }
    }));
    $$('[data-sign-delete]', root).forEach((b) => b.addEventListener('click', async () => {
      const x = Store.state.signatories.find((y) => y.id === b.dataset.signDelete);
      if (!x) return;
      const ok = await confirmModal('Hapus penandatangan?',
        '<p><strong>' + esc(x.position_label) + '</strong>'
        + (x.person_name ? ' (' + esc(x.person_name) + ')' : '') + ' akan dihapus. '
        + (x.signature_path
          ? 'Karena tanda tangannya sudah terunggah, data ini akan <strong>dinonaktifkan</strong> '
            + 'agar surat lama tidak berubah, bukan dihapus permanen.'
          : 'Tindakan ini tidak dapat dibatalkan.')
        + '</p>', 'Ya, lanjutkan', true);
      if (!ok) return;
      try {
        const result = await withBtnLoading(b, 'Memproses…', () => Store.deleteSignatory(x.id));
        toast(result.deactivated
          ? 'Penandatangan dinonaktifkan. Namanya tidak lagi tampil pada surat baru.'
          : 'Penandatangan dihapus.');
        render();
      } catch (e) { toast(e.message, true); }
    }));
    $$('[data-sign-activate]', root).forEach((b) => b.addEventListener('click', async () => {
      const x = Store.state.signatories.find((y) => y.id === b.dataset.signActivate);
      if (!x) return;
      try {
        await withBtnLoading(b, 'Mengaktifkan…', () =>
          Store.saveSignatory(Object.assign({}, x, { is_active: true })));
        toast('Penandatangan ' + x.position_label + ' diaktifkan kembali.');
        render();
      } catch (e) { toast(e.message, true); }
    }));
    $$('[data-code-delete]', root).forEach((b) => b.addEventListener('click', async () => {
      const c = Store.state.codes.find((x) => x.id === b.dataset.codeDelete);
      if (!c) return;
      const ok = await confirmModal('Hapus kode ' + c.code + '?',
        '<p>Kode <strong>' + esc(c.code) + '</strong> — ' + esc(c.label)
        + ' akan dihapus. Bila kode ini sudah dipakai surat tercatat, penghapusan akan ditolak.</p>',
        'Ya, hapus kode', true);
      if (!ok) return;
      try {
        await withBtnLoading(b, 'Menghapus…', () => Store.deleteCode(c.id));
        toast('Kode ' + c.code + ' dihapus.');
        render();
      } catch (e) { toast(e.message, true); }
    }));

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
        const label = kind === 'stamp'
          ? 'stempel unit ' + target.name
          : kind === 'kop-logo'
            ? 'logo kop provinsi unggahan Admin'
            : 'tanda tangan ' + target.position_label;
        const ok = await confirmModal('Hapus gambar?',
          '<p>Gambar ' + esc(label) + ' akan dihapus. '
          + (kind === 'kop-logo'
            ? 'Kop surat Sekolah kembali memakai lambang Provinsi Jawa Timur bawaan aplikasi, bukan logo sekolah.'
            : 'Surat berikutnya tampil dengan ruang tanda tangan kosong sampai gambar baru diunggah.')
          + '</p>',
          'Ya, hapus gambar', true);
        if (!ok) return;
        try {
          await withBtnLoading(btn, 'Menghapus…', () => Store.deleteAsset(kind, target));
          toast('Gambar ' + label + ' dihapus.');
          render();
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
        if (Store.mode === 'demo') {
          toast('Lebar gambar di surat tersimpan.', 'info');
          return;
        }
        showLoading('Menyimpan lebar gambar…');
        try {
          await Store.saveSettings();
          toast('Lebar gambar di surat tersimpan.');
        } catch (e) {
          toast(e.message, true);
        } finally {
          hideLoading();
        }
      });
    });
  }


  /* ---------- menu Pengguna (Admin TU) ----------
   * Admin mengelola nama, nomor HP/WA, role, dan aktif/nonaktif dari
   * HP tanpa SQL Editor. Akun baru daftar sendiri di halaman login
   * berrole Guru/Panitia, lalu Admin menaikkan rolenya di sini. */
  function viewUsers() {
    if (!isAdmin()) {
      return '<h1>Pengguna</h1><div class="card empty"><span class="big">🔒</span>'
        + 'Menu Pengguna hanya untuk Admin TU.</div>';
    }
    const all = Store.state.users || [];
    const q = (ui.filters.userSearch || '').trim().toLowerCase();
    const roleF = ui.filters.userRole || '';
    const list = all.filter((u) =>
      (!q || String(u.full_name || '').toLowerCase().includes(q)
        || String(u.phone || '').includes(q))
      && (!roleF || u.role === roleF));
    const activeAdmins = all.filter((u) => u.role === 'admin_tu' && u.is_active !== false).length;
    const cards = list.map((u) => {
      const isSelf = u.id === Store.user.id;
      const initials = String(u.full_name || '?').split(/\s+/).slice(0, 2)
        .map((w) => w[0] || '').join('').toUpperCase();
      const roleOpts = Object.keys(D.ROLES).map((r) =>
        '<option value="' + r + '"' + (u.role === r ? ' selected' : '') + '>'
        + esc(D.ROLES[r]) + '</option>').join('');
      return '<div class="card user-card' + (u.is_active === false ? ' card-inactive' : '') + '">'
        + '<div class="user-head"><div class="avatar user-avatar">' + esc(initials) + '</div>'
        + '<div class="user-head-main"><strong>' + esc(u.full_name || '(tanpa nama)') + '</strong>'
        + (isSelf ? ' <span class="badge b-disetujui_tu">Anda</span>' : '')
        + '<div class="small muted">' + esc(D.ROLES[u.role] || u.role)
        + ' · ' + (u.is_active === false ? 'Nonaktif' : 'Aktif')
        + (u.created_at ? ' · Bergabung ' + esc(L.fmtDateShort(u.created_at)) : '')
        + '</div></div>'
        + '<span class="badge ' + (u.is_active === false ? 'b-batal' : 'b-terbit') + '">'
        + (u.is_active === false ? 'Nonaktif' : 'Aktif') + '</span></div>'
        + '<label class="field"><span>Nama Lengkap</span>'
        + '<input class="input" data-user-name="' + esc(u.id) + '" value="' + esc(u.full_name || '') + '"></label>'
        + '<label class="field"><span>Nomor HP/WA</span>'
        + '<input class="input" data-user-phone="' + esc(u.id) + '" value="' + esc(u.phone || '')
        + '" inputmode="tel" placeholder="Contoh: 081234567890"></label>'
        + '<div class="form-grid">'
        + '<label class="field"><span>Role</span><select class="input" data-user-role="' + esc(u.id) + '"'
        + (isSelf ? ' disabled' : '') + '>' + roleOpts + '</select></label>'
        + '<label class="field"><span>Status</span><select class="input" data-user-active="' + esc(u.id) + '"'
        + (isSelf ? ' disabled' : '') + '>'
        + '<option value="1"' + (u.is_active !== false ? ' selected' : '') + '>Aktif</option>'
        + '<option value="0"' + (u.is_active === false ? ' selected' : '') + '>Nonaktif</option>'
        + '</select></label></div>'
        + (isSelf
          ? '<p class="muted small">Role dan status akun Anda sendiri dikunci di menu ini agar Anda tidak terkunci di luar aplikasi'
            + (activeAdmins <= 1 ? '; Anda juga Admin TU aktif terakhir' : '') + '.</p>'
          : '')
        + '<button class="btn btn-gold" data-save-user="' + esc(u.id) + '">Simpan Perubahan</button>'
        + '</div>';
    }).join('');
    return '<h1>Pengguna</h1>'
      + '<p class="muted">Kelola pengguna TU SMANCAR dari HP: nama, nomor HP/WA, role, dan status aktif. '
      + 'Perubahan role berlaku saat pengguna itu memuat ulang atau login lagi.</p>'
      + '<div class="card user-guide"><h2 style="margin-top:0">Menambah Staff TU dari HP</h2>'
      + '<ol class="user-steps">'
      + '<li>Staff TU baru membuka aplikasi ini di HP-nya.</li>'
      + '<li>Di halaman masuk, ia menekan <strong>Daftar Akun Baru</strong>, mengisi nama, email, kata sandi, dan nomor HP/WA.</li>'
      + '<li>Akunnya langsung jadi berrole <strong>Guru/Panitia</strong>.</li>'
      + '<li>Anda membuka menu <strong>Pengguna</strong> ini, mencari namanya, mengubah Role menjadi <strong>Staff TU</strong>, lalu menekan <strong>Simpan Perubahan</strong>.</li>'
      + '<li>Minta Staff TU itu keluar lalu login lagi; dashboardnya langsung menjadi dashboard TU.</li>'
      + '</ol></div>'
      + '<div class="toolbar">'
      + '<input class="input search-box" type="search" placeholder="Cari nama atau nomor HP…" '
      + 'data-filter="userSearch" value="' + esc(ui.filters.userSearch) + '">'
      + '<select class="input filter-select" data-filter="userRole">'
      + '<option value="">Semua role</option>'
      + Object.keys(D.ROLES).map((r) => '<option value="' + r + '"'
        + (roleF === r ? ' selected' : '') + '>' + esc(D.ROLES[r]) + '</option>').join('')
      + '</select><span class="muted small">' + list.length + ' dari ' + all.length + ' pengguna</span></div>'
      + (list.length
        ? '<div class="user-grid">' + cards + '</div>'
        : '<div class="card empty"><span class="big">☺</span>Tidak ada pengguna yang cocok. '
          + 'Pengguna baru muncul di sini setelah mendaftar lewat Daftar Akun Baru di halaman masuk.</div>');
  }
  function bindUsers(view) {
    $$('[data-save-user]', view).forEach((btn) => btn.addEventListener('click', async () => {
      const id = btn.dataset.saveUser;
      const before = (Store.state.users || []).find((u) => u.id === id) || {};
      const profile = {
        id,
        full_name: $('[data-user-name="' + id + '"]', view).value.trim(),
        phone: $('[data-user-phone="' + id + '"]', view).value.trim(),
        role: $('[data-user-role="' + id + '"]', view).value,
        is_active: $('[data-user-active="' + id + '"]', view).value === '1'
      };
      if (!profile.full_name) { toast('Nama pengguna wajib diisi.', true); return; }
      try {
        const saved = await withBtnLoading(btn, 'Menyimpan pengguna…', () => Store.saveUser(profile));
        if (before.role !== saved.role) {
          toast('Role ' + saved.full_name + ' menjadi ' + D.ROLES[saved.role]
            + '. Minta pengguna itu keluar lalu login lagi agar rolenya berlaku.');
        } else if (before.is_active !== saved.is_active) {
          toast(saved.full_name + (saved.is_active ? ' diaktifkan kembali.' : ' dinonaktifkan. Ia akan ditolak masuk sampai diaktifkan lagi.'));
        } else {
          toast('Data pengguna ' + saved.full_name + ' tersimpan.');
        }
        render();
      } catch (e) { toast(e.message, true); }
    }));
  }

  /* ---------- login supabase ---------- */
  function viewLogin() {
    const register = ui.authMode === 'register';
    const notice = ui.authNotice
      ? '<div class="auth-notice" role="status">' + esc(ui.authNotice) + '</div>' : '';
    const tabs = '<div class="auth-tabs" role="tablist">'
      + '<button type="button" data-auth-mode="login" class="' + (!register ? 'active' : '') + '">Masuk</button>'
      + '<button type="button" data-auth-mode="register" class="' + (register ? 'active' : '') + '">Daftar Akun Baru</button>'
      + '</div>';
    const form = register
      ? '<form id="register-form">'
        + '<label class="field"><span>Nama Lengkap</span><input class="input" id="reg-name" required autocomplete="name" placeholder="Nama sesuai data sekolah"></label>'
        + '<label class="field"><span>Email</span><input class="input" type="email" id="reg-email" required autocomplete="username" placeholder="nama@contoh.sch.id"></label>'
        + '<label class="field"><span>Kata Sandi</span><input class="input" type="password" id="reg-password" required autocomplete="new-password" minlength="6" placeholder="Minimal 6 karakter"></label>'
        + '<label class="field"><span>Nomor HP/WA <span class="hint">(pilihan)</span></span><input class="input" type="tel" id="reg-phone" autocomplete="tel" inputmode="tel" placeholder="Contoh: 081234567890"></label>'
        + '<button class="btn btn-gold" style="width:100%" type="submit">Daftar Akun Baru</button>'
        + '</form><p class="muted small">Akun baru otomatis berrole <strong>Guru/Panitia</strong>. '
        + 'Bila Anda Staff TU, sesudah mendaftar beri tahu Admin TU agar role Anda dinaikkan menjadi Staff TU lewat menu Pengguna, lalu login lagi.</p>'
      : '<form id="login-form">'
        + '<label class="field"><span>Email</span><input class="input" type="email" id="login-email" required autocomplete="username"></label>'
        + '<label class="field"><span>Kata Sandi</span><input class="input" type="password" id="login-password" required autocomplete="current-password"></label>'
        + '<button class="btn btn-gold" style="width:100%" type="submit">Masuk</button>'
        + '</form><p class="muted small">Belum punya akun? Tekan <strong>Daftar Akun Baru</strong> di atas. '
        + 'Pengguna baru otomatis berrole Guru/Panitia; Admin TU menaikkan role Staff TU lewat menu Pengguna.</p>';
    return '<div class="login-wrap"><div class="login-card">'
      + '<img src="assets/logo.svg" alt="Logo SMA Negeri 1 Bancar">'
      + '<h1>TU SMANCAR</h1><p class="muted">Surat-Menyurat SMA Negeri 1 Bancar</p>'
      + tabs + notice + form
      + '</div></div>';
  }
  function viewInactive() {
    return '<div class="login-wrap"><div class="login-card">'
      + '<img src="assets/logo.svg" alt="Logo SMA Negeri 1 Bancar">'
      + '<h1>Akun Nonaktif</h1>'
      + '<p class="muted">Akun <strong>' + esc(Store.user.full_name || '') + '</strong> sedang dinonaktifkan, '
      + 'jadi Anda belum dapat masuk ke dashboard. Hubungi Admin TU untuk mengaktifkan kembali akun Anda.</p>'
      + '<button class="btn btn-gold" style="width:100%" data-action="logout-inactive">Keluar</button>'
      + '</div></div>';
  }

  /* ---------- render utama ---------- */
  function render() {
    renderShell();
    const view = $('#view');
    if (Store.user && Store.user.is_active === false) {
      $('#sidebar').style.display = 'none';
      $('#bottom-nav').style.display = 'none';
      $('#topbar').innerHTML = '';
      view.innerHTML = viewInactive();
      const out = $('[data-action="logout-inactive"]', view);
      if (out) out.addEventListener('click', () => {
        if (Store.mode === 'demo') Store.setDemoRole('guru');
        else Store.sbLogout();
        ui.route = 'dashboard';
        render();
      });
      return;
    }
    if (!Store.user) {
      view.innerHTML = viewLogin();
      $$('[data-auth-mode]', view).forEach((b) => b.addEventListener('click', () => {
        ui.authMode = b.dataset.authMode;
        ui.authNotice = '';
        render();
      }));
      const regForm = $('#register-form', view);
      if (regForm) regForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = $('button[type="submit"]', regForm);
        const input = {
          full_name: $('#reg-name', regForm).value.trim(),
          email: $('#reg-email', regForm).value.trim(),
          password: $('#reg-password', regForm).value,
          phone: $('#reg-phone', regForm).value.trim()
        };
        if (!input.full_name) { toast('Nama lengkap wajib diisi.', true); return; }
        if (input.password.length < 6) {
          toast('Kata sandi minimal 6 karakter.', true); return;
        }
        try {
          const result = await withBtnLoading(btn, 'Membuat akun…', () => Store.sbSignUp(input));
          ui.authNotice = '';
          if (result.session) {
            ui.route = 'dashboard';
            render();
            modal({
              title: 'Akun Berhasil Dibuat',
              body: '<p>Selamat datang, <strong>' + esc(input.full_name) + '</strong>. '
                + 'Akun Anda sudah aktif berrole <strong>Guru/Panitia</strong>.</p>'
                + '<p>Bila Anda Staff TU, beri tahu Admin TU agar role Anda dinaikkan menjadi '
                + '<strong>Staff TU</strong> lewat menu Pengguna. Sesudah itu keluar lalu login lagi '
                + 'agar dashboard TU tampil.</p>',
              actions: [{ label: 'Masuk Dashboard', className: 'btn-gold' }]
            });
          } else {
            ui.authMode = 'login';
            ui.authNotice = 'Akun berhasil dibuat berrole Guru/Panitia. Silakan masuk dengan email dan kata sandi Anda. '
              + 'Bila Anda Staff TU, beri tahu Admin TU agar role Anda dinaikkan lewat menu Pengguna.';
            render();
            toast('Akun berhasil dibuat. Silakan masuk.');
          }
        } catch (err) {
          toast(err.message, true);
        }
      });
      const form = $('#login-form');
      if (form) form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = $('button[type="submit"]', form);
        try {
          await withBtnLoading(btn, 'Memeriksa akun dan memuat data…', () =>
            Store.sbLogin($('#login-email').value.trim(), $('#login-password').value));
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
      'template-edit': viewTemplateEditor,
      detail: viewDetail,
      'surat-masuk': viewIncoming,
      'surat-masuk-detail': viewIncomingDetail,
      pengaturan: viewSettings,
      pengguna: viewUsers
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
      const eventName = (input.tagName === 'SELECT' || input.type === 'month') ? 'change' : 'input';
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
    if (ui.route === 'agenda') bindAgenda(view);
    if (ui.route === 'detail') bindDetail(view);
    if (ui.route === 'pengaturan') bindSettings(view);
    if (ui.route === 'pengguna') bindUsers(view);
    if (ui.route === 'template') bindTemplates(view);
    if (ui.route === 'template-edit') bindTemplateEditor(view);
    $$('[data-delete-draft]', view).forEach((b) => b.addEventListener('click', async () => {
      const letter = Store.letterById(b.dataset.deleteDraft);
      if (!letter) return;
      const ok = await confirmModal('Hapus draft?',
        '<p>Draft <strong>' + esc(letter.subject || '(tanpa perihal)') + '</strong> akan dihapus permanen. '
        + 'Draft belum mengambil nomor surat, jadi tidak ada nomor yang hilang.</p>',
        'Ya, hapus draft', true);
      if (!ok) return;
      try {
        await withBtnLoading(b, 'Menghapus draft…', () => Store.deleteDraft(letter));
        clearWizardAutosave(letter);
        toast('Draft dihapus.');
        if (ui.route === 'detail') navigate('surat-saya');
        else render();
      } catch (e) { toast(e.message, true); }
    }));
    bindIncoming(view);
    requestAnimationFrame(() => fitPreviews(view));
  }

  function applyHash() {
    const hash = location.hash.replace('#/', '');
    if (hash.startsWith('surat-masuk/')) {
      ui.incomingDetailId = hash.slice('surat-masuk/'.length);
      ui.route = 'surat-masuk-detail';
    } else if (hash.startsWith('surat/')) {
      ui.detailId = hash.slice('surat/'.length);
      ui.route = 'detail';
    } else if (['dashboard', 'surat-saya', 'inbox', 'agenda', 'template', 'template-edit', 'pengaturan', 'pengguna', 'surat-masuk'].includes(hash)) {
      if (hash === 'template-edit' && !ui.templateDraft) {
        ui.route = 'template';
        return;
      }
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

  window.addEventListener('beforeunload', () => {
    if (ui.route === 'buat') saveWizardAutosave();
  });
  showLoading('Memuat TU SMANCAR…');
  Store.init().then(() => {
    applyHash();
    if (location.hash === '#/buat' && Store.user) {
      startWizard();
    } else {
      render();
    }
  }).catch((e) => {
    $('#view').innerHTML = '<div class="card empty">Gagal memuat aplikasi: ' + esc(e.message) + '</div>';
    toast('Gagal memuat aplikasi: ' + e.message, true);
  }).finally(() => hideLoading());
})();
