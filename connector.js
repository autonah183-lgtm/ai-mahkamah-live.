/*
 * Penyambung TikTok LIVE (READ-ONLY) di backend.
 * - Menggunakan tiktok-live-connector (tidak rasmi) jika dipasang: `npm install`.
 * - HANYA mendengar acara: komen, hadiah, like, penonton masuk, jumlah penonton,
 *   follow, share. Tiada fungsi menghantar komen atau bertindak bagi pihak akaun.
 * - Tiada login/kata laluan TikTok. Hanya username pemilik LIVE.
 * - Auto sambung semula dengan "backoff" apabila terputus; berhenti jika LIVE tamat.
 * - Penapis pendua berdasarkan ID mesej.
 * - Username "simulasi" menggunakan sambungan tiruan untuk ujian tanpa LIVE sebenar.
 */
import { EventEmitter } from 'node:events';
import {
  normalizeChat, normalizeGift, normalizeLike, normalizeMember, normalizeRoomUser, normalizeSocial, Deduper,
} from '../../js/live/normalize.js';
import { SimConnection } from './simconnection.js';

const EV = {
  CHAT: 'chat', GIFT: 'gift', LIKE: 'like', MEMBER: 'member', ROOM_USER: 'roomUser',
  FOLLOW: 'follow', SHARE: 'share', STREAM_END: 'streamEnd', DISCONNECTED: 'disconnected', ERROR: 'error',
};

async function loadLibrary() {
  try {
    const mod = await import('tiktok-live-connector');
    const Conn = mod.TikTokLiveConnection || mod.WebcastPushConnection || (mod.default && (mod.default.TikTokLiveConnection || mod.default.WebcastPushConnection));
    if (!Conn) throw new Error('kelas sambungan tidak dijumpai dalam pustaka');
    const W = mod.WebcastEvent || {};
    const C = mod.ControlEvent || {};
    return {
      Conn,
      names: {
        CHAT: W.CHAT || EV.CHAT, GIFT: W.GIFT || EV.GIFT, LIKE: W.LIKE || EV.LIKE, MEMBER: W.MEMBER || EV.MEMBER,
        ROOM_USER: W.ROOM_USER || EV.ROOM_USER, FOLLOW: W.FOLLOW || EV.FOLLOW, SHARE: W.SHARE || EV.SHARE,
        STREAM_END: W.STREAM_END || EV.STREAM_END, DISCONNECTED: C.DISCONNECTED || EV.DISCONNECTED, ERROR: C.ERROR || EV.ERROR,
      },
    };
  } catch (e) {
    const err = new Error('Pustaka tiktok-live-connector belum dipasang. Jalankan "npm install" dalam folder projek. (' + e.message + ')');
    err.code = 'NO_LIBRARY';
    throw err;
  }
}

export class LiveConnector extends EventEmitter {
  constructor({ signApiKey = '', loader = loadLibrary, backoff = [5000, 10000, 20000, 40000, 60000] } = {}) {
    super();
    this.signApiKey = signApiKey;
    this.loader = loader;
    this.backoff = backoff;
    this.dedup = new Deduper();
    this.conn = null;
    this.wanted = false;
    this.attempt = 0;
    this.timer = null;
    this.status = { state: 'idle', username: '', roomId: null, attempt: 0, nextInMs: 0, message: 'Belum bersambung', simulated: false, since: null };
    this.counters = { comments: 0, gifts: 0, likes: 0, joins: 0, duplicates: 0 };
  }

  setStatus(patch) {
    this.status = { ...this.status, ...patch };
    this.emit('status', this.status);
  }

  async connect(username) {
    const u = String(username || '').trim().replace(/^https?:\/\/(www\.)?tiktok\.com\//i, '').replace(/^@/, '').replace(/\/live.*$/i, '').trim();
    if (!/^[a-zA-Z0-9._]{2,24}$/.test(u)) throw new Error('Username TikTok tidak sah');
    await this.disconnect(false);
    this.wanted = true;
    this.attempt = 0;
    this.dedup.clear();
    this.status = { ...this.status, username: u, simulated: u.toLowerCase() === 'simulasi', roomId: null, since: null };
    return this.open();
  }

  async open() {
    clearTimeout(this.timer);
    if (!this.wanted) return this.status;
    const u = this.status.username;
    this.setStatus({ state: this.attempt ? 'reconnecting' : 'connecting', attempt: this.attempt, nextInMs: 0, message: this.attempt ? `Menyambung semula (cubaan ${this.attempt})…` : `Menyambung ke @${u}…` });
    try {
      let Conn, names;
      if (this.status.simulated) {
        Conn = SimConnection;
        names = EV;
      } else {
        ({ Conn, names } = await this.loader());
      }
      const opts = { processInitialData: false, enableExtendedGiftInfo: true };
      if (this.signApiKey) opts.signApiKey = this.signApiKey;
      const conn = new Conn(u, opts);
      this.conn = conn;
      this.bind(conn, names);
      const state = await conn.connect();
      if (this.conn !== conn) return this.status;
      this.attempt = 0;
      this.setStatus({ state: 'connected', attempt: 0, roomId: (state && (state.roomId || state.room_id)) || null, since: Date.now(), message: `Bersambung ke LIVE @${u}` });
    } catch (e) {
      const offline = /offline|not.*live|UserOffline/i.test(String(e && (e.name + ' ' + e.message)));
      if (e && e.code === 'NO_LIBRARY') {
        this.wanted = false;
        this.setStatus({ state: 'error', message: e.message });
        return this.status;
      }
      this.scheduleReconnect(offline ? `@${u} tidak sedang LIVE` : `Gagal menyambung: ${e && e.message ? e.message : e}`);
    }
    return this.status;
  }

  bind(conn, N) {
    const guard = (fn) => (d) => {
      if (this.conn !== conn) return; // acara daripada sambungan lama diabaikan
      try { fn(d || {}); } catch (e) { this.emit('log', 'Ralat memproses acara: ' + e.message); }
    };
    const out = (ev, counter) => {
      if (this.dedup.seen(ev.id)) { this.counters.duplicates++; return; }
      if (counter) this.counters[counter]++;
      this.emit('event', ev);
    };
    conn.on(N.CHAT, guard((d) => out(normalizeChat(d), 'comments')));
    conn.on(N.GIFT, guard((d) => out(normalizeGift(d), 'gifts')));
    conn.on(N.LIKE, guard((d) => out(normalizeLike(d), 'likes')));
    conn.on(N.MEMBER, guard((d) => out(normalizeMember(d), 'joins')));
    conn.on(N.ROOM_USER, guard((d) => out(normalizeRoomUser(d))));
    conn.on(N.FOLLOW, guard((d) => out(normalizeSocial(d, 'follow'))));
    conn.on(N.SHARE, guard((d) => out(normalizeSocial(d, 'share'))));
    conn.on(N.STREAM_END, guard(() => {
      this.wanted = false;
      this.setStatus({ state: 'ended', message: 'LIVE telah tamat' });
    }));
    conn.on(N.DISCONNECTED, guard((d) => {
      if (!this.wanted) return;
      this.scheduleReconnect('Sambungan terputus' + (d && d.reason ? ` (${d.reason})` : ''));
    }));
    conn.on(N.ERROR, guard((e) => this.emit('log', 'Ralat sambungan: ' + (e && (e.message || e.info) ? (e.message || e.info) : 'tidak diketahui'))));
  }

  scheduleReconnect(reason) {
    if (!this.wanted) return;
    const wait = this.backoff[Math.min(this.attempt, this.backoff.length - 1)];
    this.attempt++;
    const old = this.conn;
    this.conn = null;
    try { old && old.disconnect && old.disconnect(); } catch { /* abaikan */ }
    this.setStatus({ state: 'reconnecting', attempt: this.attempt, nextInMs: wait, message: `${reason}. Cuba semula dalam ${Math.round(wait / 1000)} s` });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.open(), wait);
  }

  async disconnect(report = true) {
    this.wanted = false;
    clearTimeout(this.timer);
    const c = this.conn;
    this.conn = null;
    if (c && c.disconnect) {
      try { await c.disconnect(); } catch { /* abaikan */ }
    }
    if (report) this.setStatus({ state: 'idle', attempt: 0, nextInMs: 0, roomId: null, message: 'Sambungan diputuskan' });
    return this.status;
  }

  /* Suntik acara ujian (hanya untuk sambungan "simulasi") */
  simulate(kind, data) {
    if (!this.status.simulated || !(this.conn instanceof SimConnection)) throw new Error('Simulasi backend hanya untuk username "simulasi"');
    this.conn.inject(kind, data || {});
  }
}
