/* Panel ujian sementara Fasa 2: spawn avatar & uji setiap animasi. */
import { unlockAudio } from './manager.js';
import { DummyLive } from '../live/viewers.js';

const STATE_MS = {
  idle: 'idle', walk: 'berjalan', enter: 'masuk', sit: 'duduk', stand: 'berdiri',
  talk: 'bercakap', gesture: 'isyarat', react: 'reaksi', gavel: 'ketuk tukul',
};

export function initAvatarPanel(mgr, tags) {
  const $ = (id) => document.getElementById(id);
  const sel = $('avSelect');
  const stateEl = $('avState');
  const walkIn = $('avWalkIn');
  const guestSeat = $('avGuestSeat');
  const talkBtn = document.querySelector('[data-act="talk"]');
  const pauseBtn = document.querySelector('[data-act="pause"]');

  const current = () => mgr.avatars.find((a) => a.id === sel.value) || null;

  function refresh(prefer) {
    const keep = prefer ? prefer.id : sel.value;
    sel.innerHTML = '';
    const list = [...mgr.main, ...mgr.crowd.filter((a) => a.role === 'juror').slice(0, 12)];
    for (const a of list) {
      const o = document.createElement('option');
      o.value = a.id;
      o.textContent = a.username ? `${a.name} · @${a.username}` : a.name;
      sel.appendChild(o);
    }
    if (list.some((a) => a.id === keep)) sel.value = keep;
    mgr.select(current());
  }
  mgr.onChange = () => refresh();

  sel.addEventListener('change', () => mgr.select(current()));

  document.querySelectorAll('[data-spawn]').forEach((b) => b.addEventListener('click', () => {
    unlockAudio();
    const walk = walkIn.checked;
    const username = takeUser();
    let av = null;
    switch (b.dataset.spawn) {
      case 'chief': av = mgr.spawnChief({ walk }); break;
      case 'guest': av = mgr.spawnGuest({ walk, seatIndex: +guestSeat.value, username }); break;
      case 'lawyerM': av = mgr.spawnLawyer({ walk, female: false, username }); break;
      case 'lawyerF': av = mgr.spawnLawyer({ walk, female: true, username }); break;
      case 'juror': av = mgr.spawnJuror({ username }); break;
      case 'jury-all': mgr.fillJury(); break;
      default: break;
    }
    refresh(av);
  }));

  document.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
    unlockAudio();
    const act = b.dataset.act;
    if (act === 'gavel') {
      if (!mgr.gavel()) flash('Spawn Ketua Hakim dahulu');
      return;
    }
    const av = current();
    if (!av) { flash('Pilih avatar dahulu'); return; }
    if (act === 'pause') {
      pauseBtn.textContent = mgr.togglePause(av) ? 'Sambung' : 'Jeda';
      return;
    }
    if (act === 'stop') { mgr.stop(av); pauseBtn.textContent = 'Jeda'; return; }
    if (act === 'argue' && av.role !== 'lawyer') { flash('Berhujah hanya untuk peguam'); return; }
    const [state, type] = act.split(':');
    mgr.play(av, state, { type });
  }));

  document.querySelectorAll('[data-crowd]').forEach((b) => b.addEventListener('click', () => {
    const [group, kind] = b.dataset.crowd.split(':');
    mgr.crowdAct(group, kind);
  }));

  $('avReset').addEventListener('click', () => { mgr.reset(); refresh(); });

  /* ---------- Nama terapung & simulasi viewer ---------- */
  const userIn = $('avUser');
  function takeUser() {
    const v = userIn.value.trim().replace(/^@/, '');
    userIn.value = '';
    return v || undefined;
  }
  $('tagToggle').addEventListener('change', (e) => tags.setEnabled(e.target.checked));
  $('tagMode').addEventListener('change', (e) => { tags.crowdMode = e.target.value; });

  const live = new DummyLive(mgr.names);
  const info = $('simInfo');
  let joins = 0, leaves = 0;
  const report = (msg) => { info.textContent = `${msg} · masuk ${joins}, keluar ${leaves}`; };
  live.on('join', ({ uniqueId }) => {
    const av = mgr.viewerJoin(uniqueId);
    if (av) { joins++; report(`@${uniqueId} masuk sebagai ${av.role === 'juror' ? 'juri' : 'penonton'}`); }
  });
  live.on('leave', () => {
    const viewers = mgr.crowd.filter((a) => !a.leaving);
    if (viewers.length < 20) return;
    const av = viewers[Math.floor(Math.random() * viewers.length)];
    leaves++;
    report(`@${av.username} keluar`);
    mgr.viewerLeave(av);
  });
  $('simLive').addEventListener('click', (e) => {
    if (live.running) { live.stop(); e.target.textContent = 'Mula simulasi LIVE'; report('Simulasi berhenti'); }
    else { live.start(); e.target.textContent = 'Henti simulasi'; report('Simulasi berjalan'); }
  });
  $('simJoin').addEventListener('click', () => {
    const u = takeUser() || mgr.names.next();
    live.emit('join', { uniqueId: u, nickname: u });
  });
  $('simLeave').addEventListener('click', () => {
    const viewers = mgr.crowd.filter((a) => !a.leaving);
    if (!viewers.length) return;
    const av = viewers[Math.floor(Math.random() * viewers.length)];
    leaves++;
    report(`@${av.username} keluar`);
    mgr.viewerLeave(av);
  });
  $('renameSel').addEventListener('click', () => {
    const av = current();
    if (!av) { flash('Pilih avatar dahulu'); return; }
    if (av.role === 'chief') { flash('Ketua Hakim memaparkan label KETUA HAKIM'); return; }
    mgr.setUsername(av, takeUser());
    refresh(av);
  });

  let flashT = 0;
  function flash(msg) {
    stateEl.textContent = msg;
    flashT = performance.now() + 1600;
  }

  setInterval(() => {
    const av = current();
    if (talkBtn) talkBtn.textContent = av && av.overlays.has('talk') ? 'Henti cakap' : 'Bercakap';
    if (performance.now() < flashT) return;
    stateEl.textContent = av
      ? `${av.name}: ${STATE_MS[av.state] || av.state} · ${av.posture === 'sit' ? 'duduk' : 'berdiri'}`
      : 'Tiada avatar dipilih';
  }, 250);

  window.addEventListener('keydown', (e) => {
    if (['SELECT', 'INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === 'g') { unlockAudio(); mgr.gavel(); }
    if (k === 't' && mgr.chief) mgr.play(mgr.chief, 'talk');
  });

  refresh(mgr.chief);
}
