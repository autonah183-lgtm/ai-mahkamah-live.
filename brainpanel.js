/* Panel ujian Fasa 3B: hantar komen manual kepada otak Ketua Hakim (tanpa TikTok). */
import { unlockAudio } from '../avatars/manager.js';

const PHASE = { menunggu: 'Menunggu', dibuka: 'Sidang dibuka', cadangan: 'Cadangan kes dibuka', perbicaraan: 'Perbicaraan', ditangguh: 'Ditangguhkan' };

export function initBrainPanel(bridge, names) {
  const $ = (id) => document.getElementById(id);
  const { brain } = bridge;
  const user = $('brUser');
  const text = $('brText');
  const log = $('brLog');
  const mode = $('brMode');

  function send(msg) {
    unlockAudio();
    const u = user.value.trim().replace(/^@/, '') || names.next();
    if (!user.value.trim()) user.placeholder = `contoh: ${names.next()}`;
    brain.comment(u, msg);
  }

  $('brSend').addEventListener('click', () => {
    const msg = text.value.trim();
    if (!msg) { text.focus(); return; }
    send(msg);
    text.value = '';
  });
  text.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('brSend').click(); }
  });
  document.querySelectorAll('[data-cmt]').forEach((b) => b.addEventListener('click', () => send(b.dataset.cmt)));
  document.querySelectorAll('[data-cmd]').forEach((b) => b.addEventListener('click', () => { unlockAudio(); brain.command(b.dataset.cmd); }));

  $('brJoins').addEventListener('change', (e) => { brain.announceJoins = e.target.checked; });
  $('brAuto').addEventListener('change', (e) => { unlockAudio(); bridge.autoComments(e.target.checked); });
  $('brStop').addEventListener('click', () => bridge.stopAll());
  $('brReset').addEventListener('click', () => { brain.resetMemory(); log.innerHTML = ''; });
  $('brPreferAI').addEventListener('change', (e) => brain.setPreferAI(e.target.checked));
  $('brCheck').addEventListener('click', async () => {
    mode.textContent = 'Menyemak backend…';
    await brain.init();
  });

  /* Log perbualan (teks pengguna dipapar sebagai teks biasa, bukan HTML) */
  bridge.onLog((e) => {
    const row = document.createElement('li');
    row.className = e.role;
    const who = document.createElement('b');
    who.textContent = e.role === 'hakim' ? `Ketua Hakim${e.mode === 'ai' ? ' · AI' : ' · simulasi'}` : '@' + e.user;
    const msg = document.createElement('span');
    msg.textContent = e.text;
    row.append(who, msg);
    if (e.note) {
      const n = document.createElement('i');
      n.textContent = e.note;
      row.appendChild(n);
    }
    log.prepend(row);
    while (log.children.length > 30) log.lastChild.remove();
  });

  bridge.onState((st) => {
    if (st.mode === 'ai') {
      mode.textContent = `AI SEBENAR aktif (${st.backend?.provider || 'backend'}${st.backend?.model ? ' · ' + st.backend.model : ''})`;
      mode.className = 'brmode ai';
    } else {
      const why = st.aiAvailable ? 'AI tersedia tetapi dimatikan' : st.backend && st.backend.ok ? 'backend aktif tetapi kunci API belum dikonfigurasi' : 'tiada backend AI';
      mode.textContent = `MOD SIMULASI: bukan AI sebenar (${why})`;
      mode.className = 'brmode sim';
    }
    $('brPhase').textContent = PHASE[st.phase] || st.phase;
    $('brCase').textContent = st.caseTitle || '–';
    $('brStats').textContent = `${st.stats.comments} komen · ${st.stats.replies} jawapan · ${st.viewers} penonton dikenali · ${st.pending} menunggu`;
    const ul = $('brSugg');
    ul.innerHTML = '';
    for (const s of st.suggestions.slice(-8)) {
      const li = document.createElement('li');
      li.textContent = `${s.id}. ${s.title} (@${s.user}, ${s.votes} undi)`;
      ul.appendChild(li);
    }
    if (!st.suggestions.length) ul.innerHTML = '<li class="none">Tiada cadangan lagi</li>';
  });

  brain.init();
}
