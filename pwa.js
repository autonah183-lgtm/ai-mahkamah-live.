/*
 * PWA (skrip biasa): daftar service worker + butang "Pasang aplikasi".
 * Apabila dibuka dari ikon skrin utama, Chrome Android memaparkan aplikasi
 * dalam mod "standalone": tiada bar alamat & toolbar Chrome.
 * Tiada fungsi lain diubah. Jika PWA tidak disokong, aplikasi berjalan seperti biasa.
 */
(function () {
  var stateEl = document.getElementById('pwaState');
  var btn = document.getElementById('pwaInstall');
  var deferred = null;

  function standalone() {
    return (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches))
      || window.navigator.standalone === true;
  }
  function say(t) { if (stateEl) stateEl.textContent = t; }

  function refresh() {
    document.documentElement.classList.toggle('pwa-standalone', standalone());
    if (standalone()) { say('Berjalan sebagai aplikasi (tanpa bar alamat).'); if (btn) btn.hidden = true; return; }
    if (!window.isSecureContext) {
      say('Pemasangan aplikasi memerlukan HTTPS atau localhost. Lihat README: "Pasang sebagai aplikasi Android".');
    } else if (!deferred) {
      say('Untuk paparan tanpa bar alamat: menu Chrome (⋮) → "Tambahkan ke skrin utama" / "Pasang aplikasi", kemudian buka dari ikon.');
    }
  }

  // Service worker: hanya dalam konteks selamat (HTTPS / localhost)
  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', { scope: './' }).then(function () {
        window.__pwaSW = 'didaftarkan';
      }).catch(function (e) {
        window.__pwaSW = 'gagal: ' + (e && e.message); // contoh: dalam iframe/kotak pasir artifak
      });
    });
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    if (btn) btn.hidden = false;
    say('Aplikasi boleh dipasang. Selepas dipasang, buka dari ikon "Mahkamah Live".');
  });
  if (btn) {
    btn.addEventListener('click', function () {
      if (!deferred) return;
      deferred.prompt();
      deferred.userChoice.then(function (c) {
        say(c && c.outcome === 'accepted' ? 'Dipasang. Buka dari ikon "Mahkamah Live" di skrin utama.' : 'Pemasangan dibatalkan.');
        deferred = null;
        btn.hidden = true;
      });
    });
  }
  // Sandaran tanpa pemasangan (cth. http://IP-komputer): Skrin penuh menyorok bar alamat sehingga ditutup
  var fs = document.getElementById('fsBtn');
  var root = document.documentElement;
  if (fs && (root.requestFullscreen || root.webkitRequestFullscreen)) {
    fs.hidden = false;
    var label = function () { fs.textContent = document.fullscreenElement ? 'Keluar skrin penuh' : 'Skrin penuh (sorok bar alamat)'; };
    label();
    fs.addEventListener('click', function () {
      if (document.fullscreenElement) { document.exitFullscreen().catch(function () {}); return; }
      var req = root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen();
      if (req && req.catch) req.catch(function (e) { say('Skrin penuh ditolak oleh pelayar: ' + (e && e.message)); });
    });
    document.addEventListener('fullscreenchange', label);
  }

  window.addEventListener('appinstalled', function () { say('Dipasang. Buka dari ikon "Mahkamah Live" di skrin utama.'); if (btn) btn.hidden = true; });
  if (window.matchMedia) {
    var mq = matchMedia('(display-mode: standalone)');
    if (mq.addEventListener) mq.addEventListener('change', refresh);
  }
  document.addEventListener('DOMContentLoaded', refresh);
  if (document.readyState !== 'loading') refresh();
})();
