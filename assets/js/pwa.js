/* PWA TU SMANCAR: service worker, tombol Pasang Aplikasi, status offline. */
(function () {
  'use strict';
  let deferredPrompt = null;

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => { /* tetap jalan tanpa SW */ });
    });
  }

  function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches
      || window.navigator.standalone === true;
  }
  function isIOS() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent);
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    document.querySelectorAll('[data-install-btn]').forEach((b) => { b.hidden = false; });
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    document.querySelectorAll('[data-install-btn]').forEach((b) => { b.hidden = true; });
    if (window.TU_APP) window.TU_APP.toast('TU SMANCAR berhasil dipasang di perangkat ini.');
  });

  window.TU_PWA = {
    isStandalone,
    async install() {
      if (isStandalone()) {
        if (window.TU_APP) window.TU_APP.toast('Aplikasi sudah terpasang dan berjalan mandiri.');
        return;
      }
      if (deferredPrompt) {
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') deferredPrompt = null;
        return;
      }
      const steps = isIOS()
        ? 'Di iPhone/iPad: ketuk tombol Bagikan (ikon kotak dengan panah ke atas) di Safari, lalu pilih "Tambahkan ke Layar Utama", kemudian ketuk "Tambah".'
        : 'Buka menu browser (titik tiga), lalu pilih "Pasang aplikasi" atau "Tambahkan ke layar utama".';
      if (window.TU_APP) {
        window.TU_APP.modal({
          title: 'Pasang TU SMANCAR',
          body: '<p>' + steps + '</p><p class="muted small">Setelah terpasang, TU SMANCAR terbuka seperti aplikasi biasa dengan ikon logo SMA Negeri 1 Bancar.</p>',
          actions: [{ label: 'Mengerti', className: 'btn-gold' }]
        });
      }
    }
  };

  function syncOfflineBar() {
    const bar = document.getElementById('offline-bar');
    if (bar) bar.hidden = navigator.onLine;
  }
  window.addEventListener('online', syncOfflineBar);
  window.addEventListener('offline', syncOfflineBar);
  syncOfflineBar();
})();
