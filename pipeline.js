/*
 * Saluran acara LIVE → mahkamah (Fasa 4) + sistem hadiah & peranan automatik (Fasa 5).
 *
 *  - Penapis pendua (ID acara); hadiah streak dimuktamadkan sekali sahaja (repeatEnd / tamat masa)
 *  - Penapisan komen + had kadar ke otak AI
 *  - Peranan disimpan sepanjang LIVE: penonton → juri → peguam → hakim jemputan (naik taraf sahaja)
 *  - Tempat duduk terhad: kerusi kosong atau kerusi avatar dummy digunakan dahulu.
 *    Jika penuh dengan pengguna LIVE → SENARAI MENUNGGU automatik (tiada sesiapa ditolak keluar).
 *    Apabila kerusi kosong, pengguna menunggu (coin tertinggi dahulu) didudukkan secara automatik.
 *  - Satu avatar sahaja bagi setiap username
 *  - LIVE tamat → sesi dikosongkan untuk LIVE seterusnya
 * Modul ini tidak bergantung pada Three.js (boleh diuji dalam Node.js).
 */
import { Deduper } from './normalize.js';
import { loadRoleConfig, saveRoleConfig, roleFor, rank, configured, giftValue, ROLE_ORDER } from './roles.js';
import { isAbusive, maskAbuse } from '../brain/simulator.js';
import { JURY_SPOTS, GALLERY_SPOTS, LAWYER_SPOTS, GUEST_SEATS } from '../avatars/places.js';

const AI_MIN_GAP_MS = 3500;
const AI_USER_COOLDOWN_MS = 15000;
const STREAK_TIMEOUT_MS = 15000;
const SPAWN_GAP_MS = 350;
const SESSION_STORE = 'ai-mahkamah-live:sesi-live';
const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|my|org|xyz|link|ly|io|co)\b)/i;

const AV_ROLE = { juror: 'juri', lawyer: 'peguam', guest: 'hakim', penonton: 'penonton' };
const CAPACITY = { penonton: GALLERY_SPOTS.length, juri: JURY_SPOTS.length, peguam: LAWYER_SPOTS.length, hakim: GUEST_SEATS.length };
const emptyWaiting = () => ({ penonton: [], juri: [], peguam: [], hakim: [] });

export class LivePipeline {
  constructor({ mgr, brain, giftfx, rolefx = null, storage = (typeof localStorage !== 'undefined' ? localStorage : null) }) {
    this.mgr = mgr;
    this.brain = brain;
    this.giftfx = giftfx;
    this.rolefx = rolefx;
    this.storage = storage;
    this.cfg = loadRoleConfig();
    this.dedup = new Deduper(5000);
    this.users = new Map();
    this.waiting = emptyWaiting();
    this.streaks = new Map();
    this.giftsSeen = new Map(); // nama → { name, dataCoins, count }
    this.lastAI = 0;
    this.spawnQ = [];
    this.spawnBusy = false;
    this.sessionKey = '';
    this.stats = this.freshStats();
    this.h = { comment: [], gift: [], log: [], stats: [], roles: [] };

    // Kerusi dikosongkan (avatar dibuang) → lupakan pautan & isi daripada senarai menunggu
    mgr.on('remove', (av) => {
      for (const u of this.users.values()) {
        if (u.av !== av) continue;
        u.av = null;
        u.seatRole = null;
        // Avatar LIVE dibuang oleh pihak lain (cth. butang ujian) → kembali ke senarai menunggu
        if (av.live && !av.leaving) setTimeout(() => this.queuePlace(u.id), 500);
      }
      const role = AV_ROLE[av.role];
      if (role) setTimeout(() => this.drain(role), 400);
    });

    this.idleTimer = setInterval(() => this.releaseIdle(), 20000);
    if (this.idleTimer.unref) this.idleTimer.unref();
  }

  freshStats() {
    return { comments: 0, filtered: 0, toAI: 0, gifts: 0, coins: 0, coinsKnown: true, likes: 0, joins: 0, duplicates: 0, viewers: null, roleChanges: 0, waiting: 0 };
  }

  on(ev, fn) { this.h[ev].push(fn); }
  emit(ev, d) { (this.h[ev] || []).forEach((fn) => fn(d)); }
  log(msg) { this.emit('log', { t: Date.now(), msg }); }
  pushStats() {
    this.stats.waiting = Object.values(this.waiting).reduce((n, l) => n + l.length, 0);
    this.emit('stats', { ...this.stats });
    this.emit('roles', this.snapshot());
    this.persistSoon();
  }

  setConfig(cfg) {
    this.cfg = saveRoleConfig(cfg);
    this.log('Konfigurasi hadiah & peranan disimpan');
    // Nilai semula peranan semua pengguna dengan konfigurasi baharu (naik taraf sahaja)
    for (const u of this.users.values()) this.reevaluate(u, false);
    this.pushStats();
  }

  user(uniqueId) {
    let u = this.users.get(uniqueId);
    if (!u) {
      u = { id: uniqueId, coins: null, gifts: new Set(), role: 'penonton', seatRole: null, av: null, last: Date.now(), since: Date.now(), lastText: '', lastTextAt: 0, lastAI: 0, waitAnnounced: {} };
      this.users.set(uniqueId, u);
    }
    u.last = Date.now();
    return u;
  }

  safeName(user) {
    const n = (user && user.uniqueId) || '';
    if (!n) return '';
    return isAbusive(n) ? 'penonton_' + String(user.id || '').slice(-4) : n;
  }

  /* ================= Pintu masuk acara ================= */
  handle(ev) {
    if (!ev || !ev.type) return;
    if (ev.id && this.dedup.seen(ev.id)) {
      this.stats.duplicates++;
      this.log(`Acara pendua diabaikan (${ev.type})`);
      this.pushStats();
      return;
    }
    switch (ev.type) {
      case 'comment': this.onComment(ev); break;
      case 'gift': this.onGift(ev); break;
      case 'like': this.onLike(ev); break;
      case 'join': this.onJoin(ev); break;
      case 'viewers': this.stats.viewers = ev.viewerCount; break;
      case 'follow': this.log(`@${this.safeName(ev.user)} mengikuti akaun`); break;
      case 'share': this.log(`@${this.safeName(ev.user)} berkongsi LIVE`); break;
      default: break;
    }
    this.pushStats();
  }

  onJoin(ev) {
    const name = this.safeName(ev.user);
    if (!name) return;
    this.stats.joins++;
    this.user(name);
    this.ensureSeat(name);
  }

  onLike(ev) {
    const name = this.safeName(ev.user);
    if (name && this.users.has(name)) this.user(name); // kiraan aktiviti
    this.stats.likes = ev.totalLikes ?? this.stats.likes + (ev.likeCount || 0);
    this.brain.likes(this.stats.likes);
  }

  /* ---------------- Komen ---------------- */
  onComment(ev) {
    const name = this.safeName(ev.user);
    const text = String(ev.text || '').trim();
    if (!name || !text) return;
    this.stats.comments++;
    const u = this.user(name);
    this.ensureSeat(name);

    const now = Date.now();
    let reason = '';
    if (LINK.test(text)) reason = 'pautan';
    else if (text.length > 150) reason = 'terlalu panjang';
    else if (!/[\p{L}\p{N}]/u.test(text)) reason = 'tiada teks (emoji/simbol sahaja)';
    else if (/(.)\1{7,}/.test(text)) reason = 'spam huruf berulang';
    else if (u.lastText === text.toLowerCase() && now - u.lastTextAt < 30000) reason = 'ulangan';
    u.lastText = text.toLowerCase();
    u.lastTextAt = now;

    const abusive = isAbusive(text);
    if (reason === 'pautan' || abusive) {
      const v = this.brain.memory.viewer(name);
      if (v) v.muted = true;
    }
    const shown = abusive ? maskAbuse(text) : text;
    if (reason) {
      this.stats.filtered++;
      this.emit('comment', { user: name, text: reason === 'pautan' ? '[pautan disembunyikan]' : shown, status: 'ditapis: ' + reason });
      return;
    }
    const busy = this.brain.inbox.length >= 3;
    const tooSoon = now - this.lastAI < AI_MIN_GAP_MS;
    const userCool = now - u.lastAI < AI_USER_COOLDOWN_MS;
    const suggestionOrVote = /^(kes|cadangan|tajuk)\s*[:\-]/i.test(text) || (this.brain.memory.phase === 'cadangan' && /^#?\d{1,2}$/.test(text))
      || (this.brain.voteOpen && /^\s*(1|2|bersalah|tidak bersalah|tak bersalah|x bersalah)\s*[.!]*\s*$/i.test(text));
    const important = suggestionOrVote || (abusive && !userCool);
    if (!important && (busy || tooSoon || userCool)) {
      this.emit('comment', { user: name, text: shown, status: 'dipapar sahaja (had kadar AI)' });
      return;
    }
    this.lastAI = now;
    u.lastAI = now;
    this.stats.toAI++;
    this.emit('comment', { user: name, text: shown, status: abusive ? 'dihantar bertopeng ke AI (amaran)' : 'dihantar ke AI' });
    this.brain.comment(name, text);
  }

  /* ---------------- Hadiah ---------------- */
  onGift(ev) {
    const name = this.safeName(ev.user);
    if (!name) return;
    const g = ev.gift;
    this.noteGift(g);
    const key = `${name}|${g.id}|${g.groupId || ''}`;
    if (g.type === 1 && !g.repeatEnd) {
      let s = this.streaks.get(key);
      if (!s) { s = { name, gift: g, count: 0, timer: null }; this.streaks.set(key, s); }
      s.count = Math.max(s.count, g.repeatCount || 1);
      s.gift = g;
      clearTimeout(s.timer);
      s.timer = setTimeout(() => {
        this.streaks.delete(key);
        this.log(`Streak @${name} tamat tanpa isyarat akhir; dimuktamadkan x${s.count}`);
        this.finalizeGift(name, s.gift, s.count, key);
      }, STREAK_TIMEOUT_MS);
      this.giftfx.progress(key, name, g, s.count);
      return;
    }
    let count = g.repeatCount || 1;
    const s = this.streaks.get(key);
    if (s) { clearTimeout(s.timer); this.streaks.delete(key); count = Math.max(count, s.count); }
    this.finalizeGift(name, g, count, key);
  }

  noteGift(g) {
    const e = this.giftsSeen.get(g.name) || { name: g.name, dataCoins: null, count: 0 };
    if (typeof g.diamondCount === 'number') e.dataCoins = g.diamondCount;
    e.count++;
    this.giftsSeen.set(g.name, e);
  }

  finalizeGift(name, g, count, key) {
    const u = this.user(name);
    const { coins, source } = giftValue(this.cfg, g.name, g.diamondCount, count);
    if (coins === null) this.stats.coinsKnown = false;
    else { u.coins = (u.coins || 0) + coins; this.stats.coins += coins; }
    u.gifts.add(g.name);
    this.stats.gifts++;

    const up = this.reevaluate(u, true);
    const waitPos = up && !this.hasSeat(up) ? this.waiting[up].filter((id) => id !== name).length + 1 : 0;
    this.emit('gift', { user: name, gift: g.name, count, coins, source, image: g.image, role: up, waiting: waitPos, total: u.coins });
    this.giftfx.final(key || `${name}|${g.id}|x`, name, g, count, coins, up);
    this.log(`Hadiah: @${name} ${g.name} x${count}${coins !== null ? ` = ${coins} coin${source === 'admin' ? ' (nilai admin)' : ''} (jumlah ${u.coins})` : ' (nilai coin tiada: isi dalam katalog hadiah jika perlu)'}${up ? ` → ${up.toUpperCase()}${waitPos ? ` (senarai menunggu #${waitPos})` : ''}` : ''}`);
    if (!up && !configured(this.cfg)) this.log('Peranan tidak ditukar: katalog hadiah / ambang coin belum ditetapkan');
    if (!up) this.ensureSeat(name);
    const av = this.avatarOf(name);
    if (av) setTimeout(() => this.giftfx.burstAt(av, g.name), 50);
    if (up) u.waitAnnounced[up] = true; // pengumuman hadiah sudah menyebut senarai menunggu
    this.brain.gift({ user: name, gift: g.name, count, coins, role: up, waiting: waitPos });
  }

  /* Naik taraf peranan jika layak. Kembalikan peranan baharu atau null. */
  reevaluate(u, fromGift) {
    const target = roleFor(this.cfg, u.coins, u.gifts);
    if (rank(target) <= rank(u.role)) return null;
    const from = u.role;
    u.role = target;
    this.stats.roleChanges++;
    for (const r of ROLE_ORDER) if (r !== target) this.unwait(u.id, r);
    if (!fromGift) this.log(`@${u.id} dinaik taraf ${from} → ${target} (konfigurasi baharu)`);
    this.queuePlace(u.id);
    return target;
  }

  /* ================= Tempat duduk & senarai menunggu ================= */
  avatarOf(name) {
    const u = this.users.get(name);
    if (u && u.av && this.mgr.avatars.includes(u.av) && !u.av.leaving) return u.av;
    const found = this.mgr.avatars.find((a) => a.username === name && !a.leaving);
    if (found && u) {
      u.av = found;
      u.seatRole = AV_ROLE[found.role] || null;
      found.live = true;
    }
    return found || null;
  }

  hasSeat(role) {
    const m = this.mgr;
    const dummy = (list) => list.some((a) => !a.live && !a.leaving);
    if (role === 'peguam') return m.lawyers.length < CAPACITY.peguam || dummy(m.lawyers);
    if (role === 'hakim') return m.guests.length < CAPACITY.hakim || dummy(m.guests);
    if (role === 'juri') return m.juryTaken.size < CAPACITY.juri || dummy(m.crowd.filter((a) => a.role === 'juror'));
    const spec = m.crowd.filter((a) => a.role === 'penonton');
    return spec.length < CAPACITY.penonton || dummy(spec);
  }

  ensureSeat(name) {
    if (!this.cfg.seatViewers && this.user(name).role === 'penonton') return;
    if (this.avatarOf(name) || this.spawnQ.some((q) => q.name === name)) return;
    if (Object.values(this.waiting).some((l) => l.includes(name)) && this.user(name).role === 'penonton') return;
    this.queuePlace(name);
  }

  queuePlace(name, delay = 0) {
    this.spawnQ = this.spawnQ.filter((q) => q.name !== name);
    this.spawnQ.push({ name, at: Date.now() + delay, fn: () => this.place(name) });
    this.pumpSpawn();
  }

  /* Letak pengguna di kerusi peranannya; jika penuh → senarai menunggu (+ kerusi sementara lebih rendah) */
  place(name) {
    const u = this.user(name);
    const target = u.role;
    const cur = this.avatarOf(name);
    const curRole = cur ? AV_ROLE[cur.role] : null;
    if (curRole === target) { this.unwait(name, target); return; }
    if (curRole && rank(curRole) > rank(target)) return;
    if (this.hasSeat(target)) {
      this.unwait(name, target);
      this.seat(name, target, cur);
      return;
    }
    // Penuh: masuk senarai menunggu
    if (!this.waiting[target].includes(name)) {
      this.waiting[target].push(name);
      const pos = this.waiting[target].length;
      this.log(`Tempat ${target} penuh: @${name} dalam senarai menunggu #${pos}`);
      if (!u.waitAnnounced[target] && target !== 'penonton') {
        u.waitAnnounced[target] = true;
        this.brain.roleNotice({ user: name, role: target, kind: 'waiting', position: pos });
      }
    }
    // Belum ada avatar: duduk sementara di tahap lebih rendah yang ada ruang
    if (!cur) {
      for (let i = rank(target) - 1; i >= 0; i--) {
        const r = ROLE_ORDER[i];
        if (this.hasSeat(r)) { this.seat(name, r, null, true); break; }
      }
    }
    this.pushStats();
  }

  seat(name, role, cur, temporary = false) {
    const u = this.user(name);
    const go = () => {
      const av = this.spawnFor(name, role);
      if (!av) { this.log(`Gagal mendudukkan @${name} sebagai ${role}`); return; }
      av.live = true;
      u.av = av;
      u.seatRole = role;
      if (!temporary && this.rolefx) this.rolefx.play(role, av, name);
      this.emit('roles', this.snapshot());
    };
    if (cur) {
      cur.leaving = true;
      cur.tween(0.35, (p) => cur.root.scale.setScalar(Math.max(0.01, 1 - p))).then(() => this.mgr.remove(cur));
      setTimeout(go, 450);
    } else go();
  }

  spawnFor(name, role) {
    const m = this.mgr;
    if (role === 'hakim') return m.spawnGuest({ walk: true, username: name, multi: true });
    if (role === 'peguam') return m.spawnLawyer({ walk: true, female: Math.random() < 0.4, username: name });
    const avRole = role === 'juri' ? 'juror' : 'penonton';
    const spawn = () => (role === 'juri' ? m.spawnJuror({ username: name }) : m.spawnSpectator({ username: name }));
    let av = spawn();
    if (!av) {
      const dummy = m.crowd.find((a) => a.role === avRole && !a.live && !a.leaving);
      if (dummy) { m.remove(dummy); av = spawn(); }
    }
    return av;
  }

  unwait(name, role) {
    const l = this.waiting[role];
    const i = l.indexOf(name);
    if (i >= 0) l.splice(i, 1);
  }

  /* Kerusi kosong → pengguna menunggu dengan coin tertinggi (kemudian paling awal) didudukkan */
  drain(role) {
    const list = this.waiting[role];
    if (!list.length || !this.hasSeat(role)) return;
    const coinsOf = (id) => (this.users.get(id) || {}).coins || 0;
    const id = [...list].sort((a, b) => coinsOf(b) - coinsOf(a) || list.indexOf(a) - list.indexOf(b))[0];
    this.unwait(id, role);
    const u = this.users.get(id);
    if (!u || u.role !== role) { this.drain(role); return; }
    this.log(`Kerusi ${role} kosong: @${id} didudukkan daripada senarai menunggu`);
    if (role !== 'penonton') this.brain.roleNotice({ user: id, role, kind: 'seated' });
    this.queuePlace(id);
    setTimeout(() => this.drain(role), 1200);
    this.pushStats();
  }

  /* Pilihan admin: kerusi pengguna tidak aktif diberi kepada senarai menunggu */
  releaseIdle() {
    const min = this.cfg.idleReleaseMin;
    if (!min) return;
    const cutoff = Date.now() - min * 60000;
    for (const role of ['hakim', 'peguam', 'juri']) {
      if (!this.waiting[role].length) continue;
      const idle = [...this.users.values()].filter((u) => u.seatRole === role && u.av && u.last < cutoff).sort((a, b) => a.last - b.last)[0];
      if (!idle) continue;
      this.log(`@${idle.id} tidak aktif ${min} minit: kerusi ${role} diberi kepada senarai menunggu`);
      this.waiting[role].push(idle.id);
      const av = idle.av;
      idle.av = null;
      idle.seatRole = null;
      av.leaving = true;
      av.tween(0.35, (p) => av.root.scale.setScalar(Math.max(0.01, 1 - p))).then(() => this.mgr.remove(av));
      setTimeout(() => this.seat(idle.id, 'penonton', null, true), 500);
    }
  }

  pumpSpawn() {
    if (this.spawnBusy) return;
    const next = this.spawnQ[0];
    if (!next) return;
    this.spawnBusy = true;
    const wait = Math.max(0, next.at - Date.now());
    setTimeout(() => {
      const item = this.spawnQ.shift();
      try { if (item) item.fn(); } catch (e) { this.log('Gagal mencipta avatar: ' + e.message); }
      setTimeout(() => { this.spawnBusy = false; this.pumpSpawn(); }, SPAWN_GAP_MS);
    }, wait);
  }

  /* ================= Sesi ================= */
  snapshot() {
    const users = [...this.users.values()];
    return {
      seated: Object.fromEntries(ROLE_ORDER.map((r) => [r, users.filter((u) => u.seatRole === r && u.av).map((u) => u.id)])),
      waiting: Object.fromEntries(ROLE_ORDER.map((r) => [r, [...this.waiting[r]]])),
      capacity: { ...CAPACITY },
    };
  }

  topUsers(n = 10) {
    return [...this.users.values()]
      .filter((u) => u.coins || u.role !== 'penonton')
      .sort((a, b) => rank(b.role) - rank(a.role) || (b.coins || 0) - (a.coins || 0))
      .slice(0, n)
      .map((u) => ({ name: u.id, role: u.role, seatRole: u.seatRole, coins: u.coins, gifts: [...u.gifts], waiting: ROLE_ORDER.find((r) => this.waiting[r].includes(u.id)) || null }));
  }

  /* Sambungan LIVE baharu/semula: pulihkan peranan jika LIVE (room) sama */
  setSession(key, { restore = true } = {}) {
    if (this.sessionKey === key) return;
    this.sessionKey = key;
    if (!restore || !this.storage) return;
    try {
      const saved = JSON.parse(this.storage.getItem(SESSION_STORE) || 'null');
      if (!saved || saved.key !== key || Date.now() - saved.savedAt > 12 * 3600 * 1000) return;
      for (const s of saved.users) {
        const u = this.user(s.id);
        u.coins = s.coins;
        u.role = s.role;
        s.gifts.forEach((g) => u.gifts.add(g));
      }
      this.stats.coins = saved.coins || 0;
      this.log(`Sesi LIVE dipulihkan: ${saved.users.length} pengguna dengan peranan/coin`);
      for (const s of saved.users) if (s.role !== 'penonton') this.queuePlace(s.id);
      this.pushStats();
    } catch { /* abaikan */ }
  }

  persistSoon() {
    if (!this.storage || !this.sessionKey || this.persistT) return;
    this.persistT = setTimeout(() => {
      this.persistT = null;
      const users = [...this.users.values()].filter((u) => u.coins || u.role !== 'penonton')
        .map((u) => ({ id: u.id, coins: u.coins, role: u.role, gifts: [...u.gifts] }));
      try { this.storage.setItem(SESSION_STORE, JSON.stringify({ key: this.sessionKey, savedAt: Date.now(), coins: this.stats.coins, users })); } catch { /* penuh */ }
    }, 1500);
  }

  /* LIVE tamat: buang avatar LIVE, kosongkan peranan, senarai menunggu & memori untuk LIVE seterusnya */
  endSession(reason = 'LIVE tamat') {
    const live = this.mgr.avatars.filter((a) => a.live);
    for (const av of live) {
      av.leaving = true;
      av.tween(0.4, (p) => av.root.scale.setScalar(Math.max(0.01, 1 - p))).then(() => this.mgr.remove(av));
    }
    this.reset();
    this.brain.resetMemory();
    this.sessionKey = '';
    if (this.storage) try { this.storage.removeItem(SESSION_STORE); } catch { /* abaikan */ }
    this.log(`${reason}: sesi dikosongkan (${live.length} avatar LIVE dibuang). Sedia untuk LIVE seterusnya.`);
  }

  reset() {
    for (const s of this.streaks.values()) clearTimeout(s.timer);
    this.streaks.clear();
    this.users.clear();
    this.waiting = emptyWaiting();
    this.dedup.clear();
    this.spawnQ = [];
    this.stats = this.freshStats();
    this.pushStats();
  }
}
