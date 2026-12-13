/* Panel pengurus LIVE automatik (Fasa 7): AUTO MODE, PAUSE, RESUME, END SESSION, laporan. */
import { MS, MS_LABEL } from './livemanager.js';
import { runManagerTest } from './managertest.js';
import { BrowserSimSource } from '../live/sources.js';
import { unlockAudio } from '../avatars/manager.js';

const FLOW = [MS.WAIT_CONN, MS.WAIT_AUD, MS.OPEN, MS.SELECT, MS.TRIAL, MS.VOTE, MS.VERDICT, MS.COMMENTS, MS.SWITCH, MS.CLOSE, MS.ENDED];

export function initManagerPanel({ manager, livePanel, pipeline, brain, engine }) {
  const $ = (id) => document.getElementById(id);
  const autoBtn = $('mgAuto');

  autoBtn.addEventListener('click', () => { unlockAudio(); manager.setAuto(!manager.auto); });
  $('mgPause').addEventListener('click', () => manager.pause());
  $('mgResume').addEventListener('click', () => { unlockAudio(); manager.resume(); });
  $('mgEnd').addEventListener('click', () => manager.endSession());

  // Konfigurasi
  const fields = { minAudience: 'mgMinAud', waitMaxSec: 'mgWait', commentSec: 'mgComment', casesPerSession: 'mgCases', collectSec: 'mgCollect', voteSec: 'mgVote', recoveryTimeoutSec: 'mgRecover' };
  for (const [k, id] of Object.entries(fields)) $(id).value = manager.cfg[k];
  $('mgCases2').value = manager.rotation.list.join('\n');
  $('mgCooldown').value = manager.rotation.cooldownCases;
  $('mgSave').addEventListener('click', () => {
    const patch = {};
    for (const [k, id] of Object.entries(fields)) {
      const v = Math.max(0, Math.floor(Number($(id).value)));
      if (Number.isFinite(v)) patch[k] = v;
    }
    patch.minAudience = Math.max(1, patch.minAudience || 1);
    patch.voteSec = Math.max(10, patch.voteSec || 30);
    patch.recoveryTimeoutSec = Math.max(30, patch.recoveryTimeoutSec || 180);
    manager.saveCfg(patch);
    manager.rotation.setList($('mgCases2').value.split('\n'));
    manager.rotation.cooldownCases = Math.max(0, Math.floor(+$('mgCooldown').value || 0));
    manager.rotation.save();
    $('mgCases2').value = manager.rotation.list.join('\n');
    $('mgSaved').textContent = 'Disimpan';
    setTimeout(() => { $('mgSaved').textContent = ''; }, 2000);
  });

  // Aliran keadaan
  const flow = $('mgFlow');
  function render(s) {
    autoBtn.textContent = s.auto ? 'AUTO MODE: ON' : 'AUTO MODE: OFF';
    autoBtn.classList.toggle('on', s.auto);
    autoBtn.setAttribute('aria-pressed', String(s.auto));
    const left = s.deadline ? ` · ${Math.max(0, Math.ceil((s.deadline - Date.now()) / 1000))} s` : '';
    $('mgState').textContent = `${s.label}${s.paused ? ' (DIJEDA)' : ''}${left}${s.caseTitle ? ' · ' + s.caseTitle : ''}`;
    $('mgConn').textContent = `Sambungan: ${s.conn.state}${s.conn.simulated ? ' (simulasi)' : ''}${s.conn.message ? ' · ' + s.conn.message : ''}`;
    flow.innerHTML = '';
    for (const st of FLOW) {
      const li = document.createElement('li');
      li.textContent = MS_LABEL[st];
      if (st === s.state) li.className = 'now';
      flow.appendChild(li);
    }
    if (s.state === MS.DOWN) {
      const li = document.createElement('li');
      li.className = 'down';
      li.textContent = `${MS_LABEL[MS.DOWN]} (dari: ${MS_LABEL[s.prev] || '-'})`;
      flow.prepend(li);
    }
  }
  manager.on('state', render);
  render(manager.snapshot());

  /* Fasa 8: elak konflik antara modul — semasa AUTO MODE, pengurus LIVE yang mengawal
   * perbicaraan & sesi. Butang manual yang boleh bertembung dikunci (bukan dipadam). */
  const LOCKED = ['trStart', 'trTest', 'lvAutoTest', 'lvEndSession', 'lvReset', 'brReset'];
  const isLocked = (el) => LOCKED.includes(el.id) || (el.dataset && el.dataset.cmd); // + arahan sidang manual (Fasa 3B)
  document.querySelectorAll('#panel button').forEach((el) => { if (isLocked(el)) el.classList.add('auto-lock'); });
  document.addEventListener('click', (e) => {
    const el = e.target.closest && e.target.closest('button');
    if (!el || !manager.auto || !isLocked(el)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    $('mgState').textContent = 'AUTO MODE aktif: butang manual itu dikunci. Matikan AUTO MODE dahulu.';
  }, true);
  manager.on('state', (st) => document.body.classList.toggle('auto-on', !!st.auto));
  document.body.classList.toggle('auto-on', manager.auto);

  // Laporan
  const repEl = $('mgReport');
  const showReport = () => { repEl.textContent = manager.report.text(manager.report.current || manager.lastReport || manager.report.history().slice(-1)[0]); };
  setInterval(() => { if (!$('mgReportBox').hidden) showReport(); }, 3000);
  $('mgShowReport').addEventListener('click', () => { $('mgReportBox').hidden = !$('mgReportBox').hidden; showReport(); });
  $('mgCopy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(repEl.textContent); $('mgCopy').textContent = 'Disalin'; } catch { $('mgCopy').textContent = 'Tidak dapat menyalin'; }
    setTimeout(() => { $('mgCopy').textContent = 'Salin laporan'; }, 2000);
  });

  // Ujian
  $('mgTest').addEventListener('click', async (e) => {
    unlockAudio();
    const out = $('mgTestOut');
    out.innerHTML = '';
    const btn = e.target;
    if (livePanel.status.state === 'connected' && !livePanel.status.simulated) {
      out.innerHTML = '<li class="fail">Ujian tidak dijalankan semasa LIVE sebenar. Putuskan sambungan dahulu.</li>';
      return;
    }
    btn.disabled = true;
    btn.textContent = 'Ujian berjalan… (~1–2 minit)';
    const report = (ok, msg) => {
      const li = document.createElement('li');
      li.className = ok === null ? '' : ok ? 'pass' : 'fail';
      li.textContent = (ok === null ? '• ' : ok ? 'LULUS  ' : 'GAGAL  ') + msg;
      out.appendChild(li);
    };
    try {
      await runManagerTest({
        manager, pipeline, brain, engine,
        makeSource: () => new BrowserSimSource(),
        restoreFeed: () => manager.setFeed(livePanel),
      }, report);
    } catch (err) { report(false, 'Ralat ujian: ' + err.message); }
    btn.disabled = false;
    btn.textContent = 'Uji pengurus LIVE (simulasi)';
  });
}
