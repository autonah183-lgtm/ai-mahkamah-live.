/*
 * Sumber acara LIVE untuk pelayar. Kedua-duanya mempunyai antara muka yang sama:
 *   on('event'|'status'|'log', fn), connect(username), disconnect(), simulate(kind, data)
 *
 * BackendSource   → backend Node.js (server/server.js) melalui Server-Sent Events.
 *                   TikTok LIVE sebenar, atau username "simulasi" untuk ujian backend.
 * BrowserSimSource → simulasi sepenuhnya dalam pelayar (tiada backend, tiada TikTok).
 */
import { normalizeChat, normalizeGift, normalizeLike, normalizeMember, normalizeRoomUser } from './normalize.js';

class Emitter {
  constructor() { this.h = { event: [], status: [], log: [] }; }
  on(ev, fn) { this.h[ev].push(fn); }
  emit(ev, d) { this.h[ev].forEach((fn) => fn(d)); }
}

/* Hadiah UJIAN untuk simulasi. Nilai ini DATA UJIAN, bukan nilai hadiah TikTok sebenar. */
export const SIM_GIFTS = [
  { id: 'sim1', name: 'Hadiah Ujian A', coins: 1, streak: true },
  { id: 'sim10', name: 'Hadiah Ujian B', coins: 10, streak: true },
  { id: 'sim100', name: 'Hadiah Ujian C', coins: 100, streak: false },
  { id: 'sim500', name: 'Hadiah Ujian D', coins: 500, streak: false },
  { id: 'sim1000', name: 'Hadiah Ujian E', coins: 1000, streak: false },
];

let simSeq = 1;
const mid = () => 'sim-' + Date.now() + '-' + simSeq++;

/* Data mentah berbentuk tiktok-live-connector v2 */
function raw(kind, d) {
  const user = { uniqueId: d.user, nickname: d.user, userId: 'u-' + d.user };
  const common = { msgId: d.msgId || mid() };
  if (kind === 'comment') return normalizeChat({ common, user, comment: d.text });
  if (kind === 'gift') {
    return normalizeGift({
      common, user, giftId: d.giftId, repeatCount: d.repeatCount || 1, repeatEnd: d.repeatEnd ?? true, groupId: d.groupId || '',
      giftDetails: { giftName: d.giftName, giftType: d.giftType ?? 0, diamondCount: d.diamondCount ?? null },
    });
  }
  if (kind === 'like') return normalizeLike({ common, user, likeCount: d.likeCount || 1, totalLikeCount: d.totalLikeCount });
  if (kind === 'join') return normalizeMember({ common, user });
  if (kind === 'viewers') return normalizeRoomUser({ viewerCount: d.viewerCount });
  return null;
}

/* ================= Backend (TikTok sebenar) ================= */
export class BackendSource extends Emitter {
  constructor(base = 'api') {
    super();
    this.kind = 'backend';
    this.base = base;
    this.es = null;
    this.status = { state: 'idle', message: 'Belum bersambung' };
  }

  open() {
    if (this.es || typeof EventSource === 'undefined') return;
    const es = new EventSource(`${this.base}/live/events`);
    this.es = es;
    es.addEventListener('status', (e) => {
      const st = JSON.parse(e.data);
      // Fasa 8: backend dimulakan semula (status kosong) semasa kita masih mahu bersambung →
      // sambung semula ke LIVE secara automatik, tanpa menutup sesi mahkamah.
      if (this.lost && this.want && st.state === 'idle') {
        this.lost = false;
        this.status = { ...st, state: 'reconnecting', username: this.want, message: 'Backend dimulakan semula. Menyambung semula ke LIVE…' };
        this.emit('status', this.status);
        this.reconnectAfterRestart();
        return;
      }
      if (st.state !== 'idle') this.lost = false;
      if (st.state === 'ended') this.want = null; // LIVE tamat: jangan sambung semula sendiri
      this.status = st;
      this.emit('status', this.status);
    });
    es.addEventListener('live', (e) => this.emit('event', JSON.parse(e.data)));
    es.addEventListener('log', (e) => this.emit('log', JSON.parse(e.data).message));
    es.onerror = () => {
      this.lost = true;
      this.emit('status', { ...this.status, state: 'backend-lost', message: 'Backend tidak dapat dihubungi. Pelayar akan cuba semula secara automatik.' });
    };
  }

  close() {
    if (this.es) this.es.close();
    this.es = null;
  }

  async post(path, body) {
    let r;
    try {
      r = await fetch(`${this.base}/live/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    } catch {
      throw new Error('Backend tidak dijumpai. Jalankan "node server/server.js" dan buka aplikasi melalui alamat pelayan itu.');
    }
    const j = await r.json().catch(() => null);
    if (!j) throw new Error('Backend tidak dijumpai di alamat ini (halaman ini tiada pelayan Node.js).');
    if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
    return j;
  }

  reconnectAfterRestart(tries = 0) {
    clearTimeout(this.rtimer);
    if (!this.want) return;
    this.post('connect', { username: this.want }).catch((e) => {
      this.emit('log', 'Sambung semula selepas backend dimulakan semula gagal: ' + e.message);
      if (tries < 30) this.rtimer = setTimeout(() => this.reconnectAfterRestart(tries + 1), 5000);
    });
  }

  async connect(username) {
    this.want = String(username || '').trim() || null;
    this.lost = false;
    this.open();
    const st = await this.post('connect', { username });
    this.status = st;
    this.emit('status', st);
    return st;
  }

  async disconnect() {
    this.want = null;
    clearTimeout(this.rtimer);
    const st = await this.post('disconnect');
    this.status = st;
    this.emit('status', st);
    return st;
  }

  async simulate(kind, data) {
    return this.post('simulate', { kind, ...data });
  }
}

/* ================= Simulasi pelayar ================= */
const SIM_USERS = ['aiman_99', 'siti.official', 'adam_kl', 'farah23', 'hafiz.tv', 'nurul_jb', 'kopi_o_ais', 'danish_my', 'qistina07', 'kumar_88', 'meiling.zz', 'abg.grab', 'cikgu.fizik', 'anak_kampung', 'liyana_putra', 'irfan.kelate'];
const SIM_COMMENTS = [
  'Assalamualaikum hakim.', 'Hari ini kita bicara kes apa?', 'Saya nak cadangkan satu kes.', 'Kenapa penjenayah sanggup buat perkara macam ni?',
  'kes: Misteri Kunci Rumah Hilang', 'kes: Siapa Ambil Ayam Goreng Mak', '1', '2', 'Mantap hakim!', 'Hello dari Kedah', 'Saya rasa dia bersalah',
  'Bila nak mula?', 'Terima kasih hakim', 'Siapa hakim ni sebenarnya?', 'lawak betul kes ni', 'Tengok link aku www.contoh.com', 'hakim bodoh',
];

export class BrowserSimSource extends Emitter {
  constructor() {
    super();
    this.kind = 'sim';
    this.status = { state: 'idle', message: 'Belum bersambung', simulated: true };
    this.timer = null;
    this.flow = null;
    this.attempt = 0;
    this.totalLikes = 0;
    this.viewers = 0;
  }

  setStatus(p) {
    this.status = { ...this.status, ...p, simulated: true };
    this.emit('status', this.status);
  }

  async connect(username) {
    const u = String(username || 'simulasi').replace(/^@/, '').trim() || 'simulasi';
    clearTimeout(this.timer);
    this.setStatus({ state: 'connecting', username: u, attempt: 0, message: `Menyambung ke @${u} (simulasi pelayar)…` });
    await new Promise((r) => { this.timer = setTimeout(r, 400); });
    this.attempt = 0;
    this.viewers = 40 + Math.floor(Math.random() * 60);
    this.setStatus({ state: 'connected', roomId: 'SIM-PELAYAR', since: Date.now(), message: `Bersambung ke @${u} (SIMULASI, bukan LIVE sebenar)` });
    this.emit('event', raw('viewers', { viewerCount: this.viewers }));
    return this.status;
  }

  async disconnect() {
    clearTimeout(this.timer);
    this.stopFlow();
    this.setStatus({ state: 'idle', attempt: 0, message: 'Sambungan diputuskan' });
    return this.status;
  }

  connected() {
    return this.status.state === 'connected';
  }

  async simulate(kind, data = {}) {
    if (kind === 'drop') return this.drop();
    if (kind === 'end') { this.stopFlow(); this.setStatus({ state: 'ended', message: 'LIVE telah tamat (simulasi)' }); return null; }
    if (!this.connected()) { this.emit('log', 'Acara diabaikan: tidak bersambung'); return null; }
    if (kind === 'duplicate') {
      const ev = raw('comment', { user: data.user || 'aiman_99', text: data.text || 'Komen pendua (ujian)', msgId: 'pendua-' + Date.now() });
      this.emit('event', ev);
      this.emit('event', { ...ev });
      return null;
    }
    if (kind === 'streak') return this.streak(data);
    const ev = raw(kind, data);
    if (ev) this.emit('event', ev);
    return ev;
  }

  /* Hadiah streak: beberapa acara repeatEnd=false, kemudian satu repeatEnd=true */
  async streak({ user, gift, count = 8 }) {
    const g = gift || SIM_GIFTS[0];
    const groupId = 'grp-' + Date.now();
    for (let i = 1; i <= count; i++) {
      if (!this.connected()) return;
      this.emit('event', raw('gift', { user, giftId: g.id, giftName: g.name, giftType: 1, diamondCount: g.coins, repeatCount: i, repeatEnd: false, groupId }));
      await new Promise((r) => setTimeout(r, 260));
    }
    this.emit('event', raw('gift', { user, giftId: g.id, giftName: g.name, giftType: 1, diamondCount: g.coins, repeatCount: count, repeatEnd: true, groupId }));
  }

  /* Sambungan terputus → auto sambung semula dengan backoff */
  drop() {
    if (this.status.state !== 'connected') return;
    const backoff = [3000, 6000, 12000];
    const wait = backoff[Math.min(this.attempt, backoff.length - 1)];
    this.attempt++;
    this.setStatus({ state: 'reconnecting', attempt: this.attempt, nextInMs: wait, message: `Sambungan terputus (simulasi). Cuba semula dalam ${wait / 1000} s` });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.setStatus({ state: 'reconnecting', message: `Menyambung semula (cubaan ${this.attempt})…` });
      this.timer = setTimeout(() => {
        this.attempt = 0;
        this.setStatus({ state: 'connected', attempt: 0, since: Date.now(), message: `Bersambung semula ke @${this.status.username} (SIMULASI)` });
      }, 500);
    }, wait);
  }

  /* Aliran rawak: komen, penonton masuk, like, jumlah penonton & hadiah */
  startFlow() {
    if (this.flow) return;
    const tick = () => {
      if (this.connected()) {
        const r = Math.random();
        const user = SIM_USERS[Math.floor(Math.random() * SIM_USERS.length)];
        if (r < 0.42) this.simulate('comment', { user, text: SIM_COMMENTS[Math.floor(Math.random() * SIM_COMMENTS.length)] });
        else if (r < 0.62) this.simulate('join', { user: user + (Math.random() < 0.5 ? '' : '_' + Math.floor(Math.random() * 90 + 10)) });
        else if (r < 0.8) { this.totalLikes += 5 + Math.floor(Math.random() * 30); this.simulate('like', { user, likeCount: 15, totalLikeCount: this.totalLikes }); }
        else if (r < 0.88) { this.viewers = Math.max(5, this.viewers + Math.floor(Math.random() * 11) - 4); this.simulate('viewers', { viewerCount: this.viewers }); }
        else {
          const g = SIM_GIFTS[Math.floor(Math.random() * (Math.random() < 0.8 ? 2 : SIM_GIFTS.length))];
          if (g.streak) this.streak({ user, gift: g, count: 2 + Math.floor(Math.random() * 8) });
          else this.simulate('gift', { user, giftId: g.id, giftName: g.name, giftType: 2, diamondCount: g.coins, repeatCount: 1, repeatEnd: true });
        }
      }
      this.flow = setTimeout(tick, 900 + Math.random() * 1800);
    };
    this.flow = setTimeout(tick, 300);
  }

  stopFlow() {
    clearTimeout(this.flow);
    this.flow = null;
  }
}
