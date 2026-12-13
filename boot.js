/* Pemeriksaan awal: WebGL & pengesanan gagal muat (skrip biasa, bukan modul). */
(function () {
  var loader = document.getElementById('loader');
  var txt = document.getElementById('loadtxt');

  function fail(msg) {
    if (window.__courtReady) return;
    loader.classList.add('error');
    txt.textContent = msg;
  }
  window.__courtFail = fail;

  var c = document.createElement('canvas');
  var gl = c.getContext('webgl2') || c.getContext('webgl');
  if (!gl) {
    fail('Peranti atau pelayar ini tidak menyokong WebGL. Cuba Chrome versi terkini.');
    return;
  }

  window.addEventListener('error', function (e) {
    if (!window.__courtReady) fail('Ralat semasa memuatkan: ' + (e.message || 'tidak diketahui'));
  });

  setTimeout(function () {
    fail('Three.js tidak dapat dimuat. Semak sambungan internet, kemudian muat semula. Jika dibuka terus dari fail (file://), jalankan melalui pelayan tempatan seperti dalam README.');
  }, 25000);
})();
