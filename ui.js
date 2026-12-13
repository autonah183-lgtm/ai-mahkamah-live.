/* Panel pembangunan: paparan, kualiti, kecerahan, zon TikTok & statistik prestasi. */

export function initUI(app) {
  const $ = (id) => document.getElementById(id);
  const body = document.body;

  const modeBtns = [...document.querySelectorAll('#modeSeg button')];
  const qBtns = [...document.querySelectorAll('#qSeg button')];

  const markMode = (m) => modeBtns.forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
  const markQ = (q) => qBtns.forEach((b) => b.classList.toggle('on', b.dataset.q === q));

  modeBtns.forEach((b) => b.addEventListener('click', () => { app.setMode(b.dataset.mode); markMode(b.dataset.mode); }));
  qBtns.forEach((b) => b.addEventListener('click', () => { app.setQuality(b.dataset.q); markQ(b.dataset.q); }));

  const exp = $('exposure');
  const expOut = $('expOut');
  exp.value = app.state.exposure;
  expOut.textContent = Number(app.state.exposure).toFixed(2);
  exp.addEventListener('input', () => {
    app.setExposure(parseFloat(exp.value));
    expOut.textContent = parseFloat(exp.value).toFixed(2);
  });

  $('autoRes').checked = app.state.autoRes;
  $('autoRes').addEventListener('change', (e) => app.setAutoRes(e.target.checked));

  const safe = $('safe');
  const safeT = $('safeToggle');
  const setSafe = (on) => { safe.hidden = !on; safeT.checked = on; };
  safeT.addEventListener('change', () => setSafe(safeT.checked));

  const badgeT = $('badgeToggle');
  badgeT.checked = app.state.badge;
  body.classList.toggle('no-badge', !app.state.badge);
  badgeT.addEventListener('change', () => { body.classList.toggle('no-badge', !badgeT.checked); app.save({ badge: badgeT.checked }); });

  const hide = () => body.classList.add('ui-hidden');
  const show = () => body.classList.remove('ui-hidden');
  $('hideBtn').addEventListener('click', hide);
  $('gear').addEventListener('click', () => body.classList.toggle('panel-open'));

  // Ketik tiga kali pada pentas untuk memaparkan semula panel
  let taps = [];
  $('stage').addEventListener('pointerdown', () => {
    const now = performance.now();
    taps = taps.filter((t) => now - t < 600);
    taps.push(now);
    if (taps.length >= 3) { show(); body.classList.add('panel-open'); taps = []; }
    else body.classList.remove('panel-open');
  });

  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'TEXTAREA' || (e.target.tagName === 'INPUT' && e.target.type !== 'checkbox' && e.target.type !== 'range')) return;
    const k = e.key.toLowerCase();
    if (k === 'l') { app.setMode('live'); markMode('live'); }
    else if (k === 'd') { app.setMode('desktop'); markMode('desktop'); }
    else if (k === '1' || k === '2' || k === '3') { const q = ['low', 'medium', 'high'][+k - 1]; app.setQuality(q); markQ(q); }
    else if (k === 'h') body.classList.contains('ui-hidden') ? show() : hide();
    else if (k === 's') setSafe(safe.hidden);
  });

  markMode(app.state.mode);
  markQ(app.state.quality);

  const sFps = $('sFps'), sCalls = $('sCalls'), sTris = $('sTris'), sRes = $('sRes');
  setInterval(() => {
    const s = app.stats();
    sFps.textContent = s.fps.toFixed(0);
    sCalls.textContent = s.calls;
    sTris.textContent = s.tris.toLocaleString('ms-MY');
    sRes.textContent = `${s.w}×${s.h} (${s.pr.toFixed(2)}x)`;
  }, 500);
}
