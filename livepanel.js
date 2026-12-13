/* Panel kawalan TikTok LIVE (Fasa 4) + admin hadiah & peranan (Fasa 5). */
import { BackendSource, BrowserSimSource, SIM_GIFTS } from './sources.js';
import { ROLE_LABEL } from './roles.js';
import { runAutoTest } from './autotest.js';
import { unlockAudio } from '../avatars/manager.js';

const STATE_TXT = {
  idle: 'Terputus', connecting: 'Menyambung…', connected: 'Bersambung', reconnecting: 'Menyambung semula…',
  ended: 'LIVE tamat', error: 'Ralat', 'backend-lost': 'Backend terputus',
};
const ROLE_SHORT = { penonton: 'Galeri', juri: 'Juri', peguam: 'Peguam', hakim: 'Hakim jemputan' };

export function initLivePanel(pipeline) {
  const $ = (id) => document.getElementById(id);
  const sources = { backend: new BackendSource(), sim: new BrowserSimSource() };
  let src = sources.sim;
  let status = { state: 'idle', message: 'Belum bersambung' };
  const statusHooks = [];
  let endHandler = null;

  const statusEl = $('lvStatus');
  const msgEl = $('lvMsg');
  const user = $('lvUser');
  try { user.value = localStorage.getItem('ai-mahkamah-live:tiktok-user') || ''; } catch { /* tiada storan */ }

  for (const s of Object.values(sources)) {
    s.on('event', (ev) => { if (s === src) pipeline.handle(ev); });
    s.on('status', (st) => { if (s === src) setStatus(st); });
    s.on('log', (m) => { if (s === src) addLog(m); });
  }

  function setStatus(st) {
    const prev = status.state;
    status = st;
    statusEl.textContent = (STATE_TXT[st.state] || st.state) + (st.simulated ? ' · SIMULASI' : st.state === 'connected' ? ' · LIVE SEBENAR' : '');
    statusEl.className = 'lvstatus ' + st.state;
    msgEl.textContent = st.message || '';
    if (st.state !== prev) addLog(`Status: ${STATE_TXT[st.state] || st.state}${st.message ? ' · ' + st.message : ''}`);
    $('lvSimTools').hidden = !(src.kind === 'sim' || st.simulated);
    // Fasa 5: sesi mengikut LIVE (room); LIVE tamat → kosongkan untuk LIVE seterusnya
    if (st.state === 'connected' && st.username) pipeline.setSession(`${st.username}|${st.roomId || ''}`, { restore: !st.simulated });
    if (st.state === 'ended' && prev !== 'ended') {
      if (endHandler) endHandler(); // Fasa 7: pengurus LIVE menutup mahkamah dahulu, kemudian kosongkan sesi
      else pipeline.endSession('LIVE tamat');
    }
    statusHooks.forEach((f) => f(st, prev));
  }

  /* ---- Sumber ---- */
  const segBtns = [...document.querySelectorAll('#lvSource button')];
  function useSource(kind) {
    if (src.kind === kind) return;
    if (status.state !== 'idle') src.disconnect().catch(() => {});
    src = sources[kind];
    segBtns.forEach((b) => b.classList.toggle('on', b.dataset.src === kind));
    $('lvSrcNote').textContent = kind === 'sim'
      ? 'Simulasi dalam pelayar: tiada TikTok, tiada backend. Bukan LIVE sebenar.'
      : 'Backend Node.js menyambung ke TikTok LIVE (read-only). Taip "simulasi" sebagai username untuk menguji backend tanpa LIVE.';
    if (kind === 'backend') sources.backend.open();
    setStatus(kind === 'backend' ? { ...sources.backend.status } : { ...sources.sim.status });
  }
  segBtns.forEach((b) => b.addEventListener('click', () => useSource(b.dataset.src)));
  src = sources.backend;
  useSource('sim');

  /* ---- CONNECT / DISCONNECT ---- */
  $('lvConnect').addEventListener('click', async () => {
    unlockAudio();
    const u = user.value.trim();
    if (!u && src.kind === 'backend') { msgEl.textContent = 'Masukkan username TikTok pemilik LIVE.'; user.focus(); return; }
    try { localStorage.setItem('ai-mahkamah-live:tiktok-user', u); } catch { /* tiada storan */ }
    try { await src.connect(u || 'simulasi'); } catch (e) { setStatus({ state: 'error', message: e.message, simulated: src.kind === 'sim' }); }
  });
  $('lvDisconnect').addEventListener('click', async () => {
    try { await src.disconnect(); } catch (e) { setStatus({ state: 'error', message: e.message }); }
    sources.sim.stopFlow();
    $('lvFlow').textContent = 'Mula aliran rawak';
  });

  /* ---- Alat simulasi ---- */
  const giftSel = $('lvGift');
  SIM_GIFTS.forEach((g, i) => {
    const o = document.createElement('option');
    o.value = i;
    o.textContent = `${g.name} (${g.coins} coin, data ujian)`;
    giftSel.appendChild(o);
  });
  const simUser = () => $('lvSimUser').value.trim().replace(/^@/, '') || 'penguji_' + Math.floor(Math.random() * 900 + 100);
  const sim = (kind, data) => src.simulate(kind, data).catch((e) => addLog('Simulasi gagal: ' + e.message));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  $('lvFlow').addEventListener('click', (e) => {
    if (src.kind !== 'sim') { addLog('Aliran rawak hanya untuk Simulasi pelayar'); return; }
    if (sources.sim.flow) { sources.sim.stopFlow(); e.target.textContent = 'Mula aliran rawak'; } else { sources.sim.startFlow(); e.target.textContent = 'Henti aliran rawak'; }
  });
  $('lvSendComment').addEventListener('click', () => {
    const t = $('lvSimText').value.trim();
    if (!t) return;
    sim('comment', { user: simUser(), text: t });
    $('lvSimText').value = '';
  });
  $('lvSendGift').addEventListener('click', () => {
    const g = SIM_GIFTS[+giftSel.value];
    sim('gift', { user: simUser(), giftId: g.id, giftName: g.name, giftType: 2, diamondCount: g.coins, repeatCount: 1, repeatEnd: true });
  });
  $('lvGiftNoCoin').addEventListener('click', () => {
    sim('gift', { user: simUser(), giftId: 'sim-tiada', giftName: 'Hadiah Ujian Tanpa Nilai', giftType: 2, diamondCount: null, repeatCount: 1, repeatEnd: true });
  });
  $('lvStreak').addEventListener('click', async () => {
    const g = SIM_GIFTS[+giftSel.value];
    const u = simUser();
    if (src.kind === 'sim') { sources.sim.streak({ user: u, gift: g, count: 8 }); return; }
    const groupId = 'grp-' + Date.now();
    for (let i = 1; i <= 8; i++) {
      await sim('gift', { user: u, giftId: g.id, giftName: g.name, giftType: 1, diamondCount: g.coins, repeatCount: i, repeatEnd: false, groupId });
      await wait(260);
    }
    sim('gift', { user: u, giftId: g.id, giftName: g.name, giftType: 1, diamondCount: g.coins, repeatCount: 8, repeatEnd: true, groupId });
  });
  $('lvJoin').addEventListener('click', () => sim('join', { user: simUser() }));
  $('lvDup').addEventListener('click', async () => {
    if (src.kind === 'sim') { sim('duplicate', { user: simUser() }); return; }
    const msgId = 'pendua-' + Date.now();
    const u = simUser();
    await sim('comment', { user: u, text: 'Komen pendua (ujian)', msgId });
    sim('comment', { user: u, text: 'Komen pendua (ujian)', msgId });
  });
  $('lvDrop').addEventListener('click', () => sim('drop', {}));
  $('lvEnd').addEventListener('click', () => sim('end', {}));

  /* ---- Admin: ambang coin & katalog hadiah ---- */
  const th = { juri: $('lvTJuri'), peguam: $('lvTPeguam'), hakim: $('lvTHakim') };
  const catBody = $('lvCatalog');
  let draftCatalog = {};

  function catalogRows() {
    // Gabung katalog tersimpan + hadiah yang dikesan dalam sesi ini
    const names = new Set([...Object.keys(draftCatalog), ...pipeline.giftsSeen.keys()]);
    catBody.innerHTML = '';
    if (!names.size) {
      catBody.innerHTML = '<tr><td colspan="4" class="none">Belum ada hadiah. Hadiah yang diterima semasa LIVE akan disenaraikan di sini, atau tambah secara manual.</td></tr>';
      return;
    }
    for (const name of [...names].sort((a, b) => a.localeCompare(b))) {
      const e = draftCatalog[name] || { coins: null, role: null };
      const seen = pipeline.giftsSeen.get(name);
      const tr = document.createElement('tr');
      const tdName = document.createElement('td');
      tdName.textContent = name;
      const tdData = document.createElement('td');
      tdData.textContent = seen && typeof seen.dataCoins === 'number' ? seen.dataCoins : '–';
      const tdCoin = document.createElement('td');
      const inp = document.createElement('input');
      inp.type = 'number';
      inp.min = '0';
      inp.inputMode = 'numeric';
      inp.placeholder = 'kosong';
      inp.value = typeof e.coins === 'number' ? e.coins : '';
      inp.addEventListener('input', () => { draftCatalog[name] = { ...(draftCatalog[name] || { role: null }), coins: inp.value === '' ? null : Math.max(0, Math.floor(+inp.value)) }; });
      tdCoin.appendChild(inp);
      const tdRole = document.createElement('td');
      const sel = document.createElement('select');
      for (const [v, t] of [['', 'Tiada'], ['juri', 'Juri'], ['peguam', 'Peguam'], ['hakim', 'Hakim']]) {
        const o = document.createElement('option');
        o.value = v;
        o.textContent = t;
        sel.appendChild(o);
      }
      sel.value = e.role || '';
      sel.addEventListener('change', () => { draftCatalog[name] = { ...(draftCatalog[name] || { coins: null }), role: sel.value || null }; });
      tdRole.appendChild(sel);
      tr.append(tdName, tdData, tdCoin, tdRole);
      catBody.appendChild(tr);
    }
  }

  function showCfg() {
    const c = pipeline.cfg;
    for (const k of Object.keys(th)) th[k].value = typeof c.thresholds[k] === 'number' ? c.thresholds[k] : '';
    $('lvSeat').checked = c.seatViewers;
    $('lvIdle').value = c.idleReleaseMin || '';
    draftCatalog = JSON.parse(JSON.stringify(c.giftCatalog || {}));
    catalogRows();
  }
  showCfg();

  $('lvAddGift').addEventListener('click', () => {
    const n = $('lvNewGift').value.trim().slice(0, 40);
    if (!n) return;
    if (!draftCatalog[n]) draftCatalog[n] = { coins: null, role: null };
    $('lvNewGift').value = '';
    catalogRows();
  });
  $('lvRefreshGifts').addEventListener('click', catalogRows);
  $('lvSaveCfg').addEventListener('click', () => {
    const num = (el) => (el.value.trim() === '' ? null : Math.max(0, Math.floor(Number(el.value))));
    pipeline.setConfig({
      thresholds: { juri: num(th.juri), peguam: num(th.peguam), hakim: num(th.hakim) },
      giftCatalog: draftCatalog,
      seatViewers: $('lvSeat').checked,
      idleReleaseMin: num($('lvIdle')),
    });
    showCfg();
  });
  $('lvExample').addEventListener('click', () => {
    th.juri.value = 10;
    th.peguam.value = 500;
    th.hakim.value = 1000;
    addLog('Contoh nilai UJIAN diisi (10 / 500 / 1000 coin). Tekan Simpan untuk guna. Tetapkan nilai sebenar anda sebelum LIVE.');
  });

  /* ---- Sesi ---- */
  $('lvEndSession').addEventListener('click', () => pipeline.endSession('Sesi ditamatkan oleh admin'));
  $('lvAutoTest').addEventListener('click', async (e) => {
    unlockAudio();
    const btn = e.target;
    if (status.state === 'connected' && !status.simulated) {
      $('lvTestOut').innerHTML = '<li class="fail">Ujian automatik tidak dijalankan semasa LIVE sebenar kerana ia mengosongkan sesi. Putuskan sambungan dahulu.</li>';
      return;
    }
    btn.disabled = true;
    btn.textContent = 'Ujian berjalan…';
    const out = $('lvTestOut');
    out.innerHTML = '';
    const report = (ok, msg) => {
      const el = document.createElement('li');
      el.className = ok === null ? '' : ok ? 'pass' : 'fail';
      el.textContent = (ok === null ? '• ' : ok ? 'LULUS  ' : 'GAGAL  ') + msg;
      out.appendChild(el);
    };
    try { await runAutoTest(pipeline, report); } catch (err) { report(false, 'Ralat ujian: ' + err.message); }
    btn.disabled = false;
    btn.textContent = 'Jalankan ujian automatik';
  });

  /* ---- Suapan, peranan & log ---- */
  const list = (id, max) => (node) => {
    const ul = $(id);
    ul.prepend(node);
    while (ul.children.length > max) ul.lastChild.remove();
  };
  const addComment = list('lvComments', 20);
  const addGift = list('lvGifts', 12);
  const addLogNode = list('lvLog', 80);
  function li(parts) {
    const el = document.createElement('li');
    for (const [tag, text, cls] of parts) {
      const n = document.createElement(tag);
      n.textContent = text;
      if (cls) n.className = cls;
      el.appendChild(n);
    }
    return el;
  }
  function addLog(m) {
    const t = new Date().toLocaleTimeString('ms-MY', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    addLogNode(li([['time', t], ['span', m]]));
  }
  pipeline.on('log', (e) => addLog(e.msg));
  pipeline.on('comment', (c) => addComment(li([['b', '@' + c.user], ['span', c.text], ['i', c.status, /ditapis/.test(c.status) ? 'bad' : /AI/.test(c.status) && !/had/.test(c.status) ? 'ok' : '']])));
  pipeline.on('gift', (g) => {
    addGift(li([
      ['b', '@' + g.user],
      ['span', `${g.gift} x${g.count}`],
      ['i', `${g.coins !== null ? g.coins + ' coin' + (g.source === 'admin' ? ' (nilai admin)' : '') : 'nilai coin tiada'}${g.role ? (g.waiting ? ` · layak ${ROLE_LABEL[g.role]}, menunggu #${g.waiting}` : ' · dilantik ' + ROLE_LABEL[g.role]) : ''}`, g.role ? 'ok' : ''],
    ]));
    if (!pipeline.cfg.giftCatalog[g.gift]) catalogRows();
  });
  pipeline.on('stats', (s) => {
    $('lvViewers').textContent = s.viewers ?? '–';
    $('lvLikes').textContent = s.likes;
    $('lvCmts').textContent = `${s.comments} (${s.toAI} ke AI, ${s.filtered} ditapis)`;
    $('lvGiftsN').textContent = s.gifts;
    $('lvCoins').textContent = s.coinsKnown ? s.coins : `${s.coins} (sebahagian tiada nilai)`;
    $('lvDups').textContent = s.duplicates;
    const ul = $('lvUsers');
    ul.innerHTML = '';
    for (const u of pipeline.topUsers()) {
      const where = u.waiting ? `menunggu ${ROLE_SHORT[u.waiting]}` : u.seatRole ? `duduk: ${ROLE_SHORT[u.seatRole]}` : 'belum duduk';
      ul.appendChild(li([['b', '@' + u.name], ['span', `${ROLE_LABEL[u.role]} · ${where}`], ['i', u.coins !== null ? u.coins + ' coin' : 'tiada nilai coin']]));
    }
  });
  pipeline.on('roles', (snap) => {
    const box = $('lvSeats');
    box.innerHTML = '';
    for (const r of ['hakim', 'peguam', 'juri', 'penonton']) {
      const row = document.createElement('div');
      row.className = 'seatrow';
      const b = document.createElement('b');
      b.textContent = ROLE_SHORT[r];
      const s = document.createElement('span');
      s.textContent = `${snap.seated[r].length} LIVE / ${snap.capacity[r]} kerusi`;
      const w = document.createElement('i');
      w.textContent = snap.waiting[r].length ? `Menunggu: ${snap.waiting[r].map((n, i) => `${i + 1}. @${n}`).join(', ')}` : 'Tiada menunggu';
      row.append(b, s, w);
      box.appendChild(row);
    }
  });
  pipeline.pushStats();
  $('lvReset').addEventListener('click', () => { pipeline.reset(); addLog('Data sesi LIVE dikosongkan'); });

  return {
    sources,
    get source() { return src; },
    get status() { return status; },
    onStatus: (fn) => statusHooks.push(fn),
    setEndHandler: (fn) => { endHandler = fn; },
  };
}
