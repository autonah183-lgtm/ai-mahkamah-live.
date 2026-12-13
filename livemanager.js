/*
 * Pengurus LIVE automatik (Fasa 7): mesin keadaan yang mengawal keseluruhan operasi.
 *
 * Aplikasi TIDAK memulakan atau menamatkan TikTok LIVE (tiada sokongan rasmi).
 * Ia hanya bertindak balas kepada status sambungan:
 *   bersambung → mod mahkamah aktif · "reconnecting" → terputus SEMENTARA (perbicaraan dijeda)
 *   "ended" (streamEnd) → LIVE benar-benar tamat → penutupan · DISCONNECT admin → penutupan
 *
 * Keadaan & syarat:
 *  mati ─AUTO ON→ menunggu_sambungan ─bersambung→ menunggu_penonton
 *  menunggu_penonton ─(penonton ≥ minimum ATAU masa tunggu maksimum)→ pembukaan
 *  pembukaan ─(Ketua Hakim di tempat, ucapan pembukaan & sambutan selesai)→ pemilihan_kes
 *  pemilihan_kes ─(enjin mula sesi 1)→ perbicaraan ─(sesi 7)→ undian_juri ─(sesi 8)→ keputusan
 *  keputusan ─(enjin selesai)→ sesi_komen ─(masa tamat)→ pertukaran_kes → pemilihan_kes
 *                                          └(had kes per sesi dicapai)→ penutupan
 *  mana-mana keadaan aktif ─terputus→ terputus_sementara ─bersambung→ keadaan sebelumnya
 *                                                          ├LIVE tamat→ penutupan
 *                                                          └masa pemulihan tamat→ penutupan
 *  penutupan ─(ucapan penutup, laporan disimpan, sesi dikosongkan)→ tamat ─LIVE baharu→ menunggu_penonton
 */
import { STAGES } from '../trial/writer.js';

export const MS = {
  OFF: 'mati', WAIT_CONN: 'menunggu_sambungan', WAIT_AUD: 'menunggu_penonton', OPEN: 'pembukaan',
  SELECT: 'pemilihan_kes', TRIAL: 'perbicaraan', VOTE: 'undian_juri', VERDICT: 'keputusan',
  COMMENTS: 'sesi_komen', SWITCH: 'pertukaran_kes', CLOSE: 'penutupan', DOWN: 'terputus_sementara', ENDED: 'tamat',
};
export const MS_LABEL = {
  mati: 'Mod auto mati', menunggu_sambungan: 'Menunggu sambungan LIVE', menunggu_penonton: 'Menunggu penonton',
  pembukaan: 'Pembukaan mahkamah', pemilihan_kes: 'Pemilihan kes', perbicaraan: 'Perbicaraan', undian_juri: 'Undian juri',
  keputusan: 'Keputusan & rumusan', sesi_komen: 'Sesi komen penonton', pertukaran_kes: 'Pertukaran kes',
  penutupan: 'Penutupan mahkamah', terputus_sementara: 'Terputus sementara', tamat: 'Sesi tamat',
};
const TRIAL_FAMILY = [MS.SELECT, MS.TRIAL, MS.VOTE, MS.VERDICT];
const ACTIVE = [MS.WAIT_AUD, MS.OPEN, ...TRIAL_FAMILY, MS.COMMENTS, MS.SWITCH];
const STORE = 'ai-mahkamah-live:pengurus';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const DEFAULT_MANAGER_CONFIG = {
  minAudience: 1, // penonton unik (atau jumlah penonton TikTok) sebelum pembukaan
  waitMaxSec: 60, // buka juga selepas tempoh ini walaupun penonton belum cukup
  commentSec: 90, // sesi komen antara kes
  casesPerSession: 0, // 0 = tiada had
  collectSec: 20, // kutip cadangan jika tiada cadangan penonton
  voteSec: 30,
  recoveryTimeoutSec: 180, // tamatkan jika sambungan tidak pulih dalam tempoh ini
  dummyVotes: true,
  fast: false, // ujian pantas
};

export class LiveManager {
  constructor({ mgr, brain, director, voice, engine, pipeline, report, rotation, hud, storage = (typeof localStorage !== 'undefined' ? localStorage : null) }) {
    Object.assign(this, { mgr, brain, director, voice, engine, pipeline, report, rotation, hud, storage });
    this.cfg = { ...DEFAULT_MANAGER_CONFIG };
    this.auto = false;
    this.paused = false;
    this.state = MS.OFF;
    this.enteredAt = Date.now();
    this.token = 0;
    this.conn = { state: 'idle' };
    this.feed = null;
    this.h = { state: [], log: [] };
    this.casesThisSession = 0;
    this.loadCfg();

    engine.on('state', (st) => this.onEngine(st));
    engine.on('log', (m) => this.report.log(m));
    pipeline.on('stats', (s) => this.report.stats(s));
    pipeline.on('log', (e) => { if (/Gagal|Ralat/.test(e.msg)) this.report.log(e.msg, true); });
    this.tick = setInterval(() => this.onTick(), 1000);
    if (this.tick.unref) this.tick.unref();
  }

  on(ev, fn) { this.h[ev].push(fn); }
  emit() { const s = this.snapshot(); this.h.state.forEach((f) => f(s)); this.hud && this.hud.update(s); }
  log(msg, err = false) { this.report.log(msg, err); this.h.log.forEach((f) => f(msg)); }

  snapshot() {
    return {
      state: this.state, label: MS_LABEL[this.state], auto: this.auto, paused: this.paused, conn: this.conn,
      since: this.enteredAt, deadline: this.deadline || null, caseTitle: this.engine.caseInfo && TRIAL_FAMILY.includes(this.state) ? this.engine.caseInfo.title : (this.lastCase || null),
      stage: this.engine.stage, cases: this.casesThisSession, prev: this.prevState || null,
    };
  }

  /* ---------- Konfigurasi & simpanan ---------- */
  loadCfg() {
    try { Object.assign(this.cfg, JSON.parse(this.storage?.getItem(STORE + ':cfg') || '{}')); } catch { /* abaikan */ }
  }

  saveCfg(patch) {
    Object.assign(this.cfg, patch);
    try { this.storage?.setItem(STORE + ':cfg', JSON.stringify(this.cfg)); } catch { /* abaikan */ }
  }

  persist() {
    if (!this.storage) return;
    try {
      this.storage.setItem(STORE, JSON.stringify({
        auto: this.auto, state: this.state, key: this.sessionKey || '', at: Date.now(), reportId: this.report.current?.id || null,
        trial: this.engine.caseInfo && TRIAL_FAMILY.includes(this.state) ? { title: this.engine.caseInfo.title, by: this.engine.caseInfo.by, stage: this.engine.stage } : null,
        cases: this.casesThisSession,
      }));
    } catch { /* abaikan */ }
  }

  saved() {
    try { return JSON.parse(this.storage?.getItem(STORE) || 'null'); } catch { return null; }
  }

  /* ---------- Suapan status sambungan (panel LIVE atau sumber ujian) ---------- */
  setFeed(feed) {
    this.feed = feed;
    feed.onStatus((st) => { if (this.feed === feed) this.onConn(st); });
    if (feed.status) this.onConn(feed.status);
  }

  /* ---------- Kawalan admin ---------- */
  setAuto(on) {
    if (on === this.auto) return;
    this.auto = on;
    this.log(`AUTO MODE ${on ? 'ON' : 'OFF'}`);
    if (on) {
      const sv = this.saved();
      this.recovery = sv && sv.auto && Date.now() - sv.at < 2 * 3600 * 1000 ? sv : null;
      this.go(this.conn.state === 'connected' ? MS.WAIT_AUD : MS.WAIT_CONN);
    } else {
      this.token++;
      this.brain.holdJoins = false;
      this.deadline = null;
      this.state = MS.OFF;
      this.emit();
    }
    this.persist();
  }

  pause() {
    if (this.paused || this.state === MS.OFF) return;
    this.paused = true;
    if (this.engine.state === 'running') this.engine.pause();
    this.brain.paused = true;
    this.pausedLeft = this.deadline ? this.deadline - Date.now() : null;
    this.log('PAUSE oleh admin');
    this.emit();
  }

  resume() {
    if (!this.paused) return;
    this.paused = false;
    if (this.pausedLeft !== null && this.pausedLeft !== undefined) this.deadline = Date.now() + this.pausedLeft;
    if (this.engine.state === 'paused') this.engine.resume();
    this.brain.paused = this.engine.state !== 'idle';
    if (!this.brain.paused) this.brain.pump();
    this.log('RESUME oleh admin');
    this.emit();
  }

  /* END SESSION: tutup sesi mahkamah aplikasi (TIDAK menamatkan TikTok LIVE) */
  endSession(reason = 'END SESSION oleh admin') {
    if ([MS.OFF, MS.ENDED, MS.CLOSE].includes(this.state) && !this.report.active) return;
    if (this.paused) this.resume();
    this.go(MS.CLOSE, reason);
  }

  /* ---------- Peralihan ---------- */
  go(state, reason = '') {
    const tok = ++this.token;
    const from = this.state;
    this.state = state;
    this.enteredAt = Date.now();
    this.deadline = null;
    this.log(`Keadaan: ${MS_LABEL[from]} → ${MS_LABEL[state]}${reason ? ' (' + reason + ')' : ''}`);
    this.emit();
    this.persist();
    const fn = this[`enter_${state}`];
    if (fn) fn.call(this, tok, reason).catch((e) => this.log('Ralat pengurus: ' + e.message, true));
  }

  alive(tok) { return tok === this.token && this.auto; }

  async waitWhilePaused(tok) {
    while (this.paused && this.alive(tok)) await sleep(250);
  }

  async say(text, { gesture = null } = {}) {
    const chief = this.mgr.chief || this.mgr.spawnChief({ walk: false });
    if (gesture === 'gavel') { this.mgr.gavel(); await sleep(this.cfg.fast ? 50 : 2600); }
    const p = this.voice.chiefProfile();
    let opts = { voice: p.voice, pitch: p.pitch, rate: p.rate, textOnly: !p.malay, gender: 'm', header: { badge: 'KETUA HAKIM', cls: 'chief' } };
    if (this.cfg.fast) opts = { ...opts, textOnly: true, rate: 6 };
    await this.director.say(chief, text, opts);
  }

  async brainIdle(tok, maxMs = 20000) {
    const end = Date.now() + maxMs;
    while (this.alive(tok) && Date.now() < end && (this.brain.running || this.brain.inbox.length)) await sleep(200);
  }

  /* ---------- Sambungan ---------- */
  onConn(st) {
    const prev = this.conn.state;
    this.conn = { state: st.state, simulated: !!st.simulated, username: st.username || '', roomId: st.roomId || null, message: st.message || '' };
    if (this.report.active) this.report.connection(st.state);
    this.emit();
    if (!this.auto || st.state === prev) return;
    const s = st.state;
    if (s === 'connected') {
      const key = `${st.username || ''}|${st.roomId || ''}`;
      if (this.state === MS.DOWN) return this.recover();
      if ([MS.WAIT_CONN, MS.ENDED].includes(this.state)) {
        this.sessionKey = key;
        return this.go(MS.WAIT_AUD, 'sambungan LIVE disahkan');
      }
      return;
    }
    if (s === 'ended') {
      if (ACTIVE.includes(this.state) || this.state === MS.DOWN) return this.go(MS.CLOSE, 'LIVE telah tamat');
      return;
    }
    if (s === 'reconnecting' || s === 'backend-lost' || (s === 'connecting' && prev === 'connected')) {
      if (ACTIVE.includes(this.state)) return this.goDown(st.message || 'sambungan terputus');
      return;
    }
    if (s === 'idle' && prev && prev !== 'idle') {
      if (ACTIVE.includes(this.state) || this.state === MS.DOWN) return this.go(MS.CLOSE, 'sambungan diputuskan (DISCONNECT)');
      if (this.state !== MS.OFF) this.go(MS.WAIT_CONN);
    }
    if (s === 'error') this.log('Ralat sambungan: ' + (st.message || ''), true);
  }

  goDown(reason) {
    this.prevState = this.state;
    this.prevDeadlineLeft = this.deadline ? Math.max(0, this.deadline - Date.now()) : null;
    if (this.engine.state === 'running') this.engine.pause();
    this.brain.paused = true;
    this.log('Sambungan terputus sementara: ' + reason, true);
    this.token++;
    this.state = MS.DOWN;
    this.enteredAt = Date.now();
    this.deadline = Date.now() + this.cfg.recoveryTimeoutSec * 1000;
    this.emit();
    this.persist();
  }

  recover() {
    const back = this.prevState || MS.WAIT_AUD;
    this.log(`Sambungan pulih: kembali ke ${MS_LABEL[back]}`);
    this.prevState = null;
    if (TRIAL_FAMILY.includes(back) && this.engine.state !== 'idle') {
      // Perbicaraan disambung dari titik ia dijeda (tiada dialog diulang)
      this.token++;
      this.state = back;
      this.enteredAt = Date.now();
      this.deadline = null;
      if (!this.paused) this.engine.resume();
      this.emit();
      this.persist();
      return;
    }
    if (!this.paused) { this.brain.paused = false; this.brain.pump(); }
    if (back === MS.COMMENTS && this.prevDeadlineLeft) {
      this.go(MS.COMMENTS, 'disambung');
      this.deadline = Date.now() + this.prevDeadlineLeft;
      return;
    }
    this.go(TRIAL_FAMILY.includes(back) ? MS.COMMENTS : back, 'sambungan pulih');
  }

  /* ---------- Enjin perbicaraan → keadaan ---------- */
  onEngine(st) {
    if (!this.auto) return;
    if (this.state === MS.DOWN || this.state === MS.CLOSE || this.state === MS.ENDED) return;
    if (st.state === 'idle') {
      if (TRIAL_FAMILY.includes(this.state)) this.trialFinished();
      return;
    }
    let target = null;
    if (st.stage === -1) target = MS.SELECT;
    else if (st.stage === STAGES.findIndex((s) => s.id === 'undi')) target = MS.VOTE;
    else if (st.stage === STAGES.findIndex((s) => s.id === 'rumusan')) target = MS.VERDICT;
    else if (st.stage >= 0) target = MS.TRIAL;
    if (target && target !== this.state && TRIAL_FAMILY.includes(this.state)) {
      if (target === MS.TRIAL && this.state === MS.SELECT && this.engine.caseInfo) {
        this.report.caseStarted({ ...this.engine.caseInfo, source: this.caseSource || '' });
        this.rotation.record(this.engine.caseInfo.title);
        this.lastCase = this.engine.caseInfo.title;
      }
      this.state = target;
      this.enteredAt = Date.now();
      this.log(`Keadaan: ${MS_LABEL[target]}${st.stageName ? ' · ' + st.stageName : ''}`);
      this.emit();
      this.persist();
    }
  }

  trialFinished() {
    const r = this.engine.lastResult || { completed: false };
    this.report.caseEnded({ verdict: r.verdict, tally: r.tally, completed: r.completed });
    if (r.completed) this.casesThisSession++;
    const limit = this.cfg.casesPerSession;
    if (limit && this.casesThisSession >= limit) return this.go(MS.CLOSE, `had ${limit} kes dicapai`);
    this.go(MS.COMMENTS, r.completed ? 'perbicaraan selesai' : 'perbicaraan tidak lengkap');
  }

  /* ---------- Tindakan setiap keadaan ---------- */
  async enter_menunggu_sambungan() {
    this.brain.holdJoins = true;
  }

  async enter_menunggu_penonton(tok) {
    this.brain.holdJoins = true;
    if (!this.report.active) {
      const sv = this.recovery;
      const old = sv && sv.key === this.sessionKey && sv.reportId ? this.report.history().find((r) => r.id === sv.reportId && !r.final) : null;
      if (old) {
        this.report.current = old;
        this.report.current.lastConn = Date.now();
        this.report.current.connState = 'connected';
        this.casesThisSession = sv.cases || 0;
        this.log('Laporan sesi terdahulu dipulihkan');
      } else {
        this.report.start({ username: this.conn.username, simulated: this.conn.simulated });
        this.report.stats(this.pipeline.stats); // asas kiraan: hanya aktiviti selepas sesi bermula dikira
        this.casesThisSession = 0;
      }
      this.audienceBase = this.pipeline.users.size;
    }
    // Pemulihan selepas muat semula halaman: sambung perbicaraan pada sesi terakhir
    const sv = this.recovery;
    this.recovery = null;
    if (sv && sv.key === this.sessionKey && sv.trial && sv.trial.title) {
      this.log(`Memulihkan perbicaraan "${sv.trial.title}" pada sesi ${sv.trial.stage + 1}`);
      return this.startTrial(tok, { title: sv.trial.title, by: sv.trial.by, startStage: Math.max(0, sv.trial.stage) }, 'pemulihan');
    }
    this.deadline = Date.now() + this.cfg.waitMaxSec * 1000;
    this.emit();
  }

  audience() {
    const unique = Math.max(0, this.pipeline.users.size - (this.audienceBase || 0));
    const v = this.pipeline.stats.viewers;
    return Math.max(unique, typeof v === 'number' ? v : 0);
  }

  async enter_pembukaan(tok) {
    this.brain.holdJoins = true;
    // Ketua Hakim masuk ke kedudukan
    if (!this.mgr.chief) {
      const c = this.mgr.spawnChief({ walk: !this.cfg.fast });
      if (!this.cfg.fast) await Promise.race([c.queue, sleep(30000)]);
    }
    if (!this.alive(tok)) return;
    await this.waitWhilePaused(tok);
    await this.say('Selamat datang ke AI Mahkamah Live. Mahkamah kini bersidang.', { gesture: 'gavel' });
    if (!this.alive(tok)) return;
    this.hud && this.hud.screen('AI MAHKAMAH LIVE', this.lastCase ? 'Kes terakhir: ' + this.lastCase : 'Kes akan dipilih sebentar lagi');
    // Sambut penonton baharu sekali gus (bukan satu persatu); tunggu avatar mereka selesai didudukkan
    const spawnEnd = Date.now() + 4000;
    while (this.alive(tok) && Date.now() < spawnEnd && (this.pipeline.spawnQ.length || this.pipeline.spawnBusy)) await sleep(150);
    this.brain.holdJoins = false;
    this.brain.flushJoins();
    await this.brainIdle(tok);
    if (!this.alive(tok)) return;
    await this.say(this.lastCase ? `Kes terakhir kita ialah ${this.lastCase}. Sekarang kita pilih kes seterusnya.` : 'Malam ini penonton boleh mencadangkan kes. Taip kes, titik dua, dan tajuknya.');
    if (!this.alive(tok)) return;
    this.go(MS.SELECT, 'pembukaan selesai');
  }

  async enter_pemilihan_kes(tok) {
    this.brain.holdJoins = true;
    await this.waitWhilePaused(tok);
    if (!this.alive(tok)) return;
    const M = this.brain.memory;
    const choice = this.rotation.next(M.suggestions);
    if (choice.suggestion) {
      M.suggestions = M.suggestions.filter((s) => s !== choice.suggestion);
      return this.startTrial(tok, { title: choice.title, by: choice.by }, choice.source);
    }
    // Tiada cadangan layak: enjin membuka tempoh cadangan; jika masih tiada → kes daripada senarai admin
    return this.startTrial(tok, { title: '', fallbackTitle: choice.title, avoidTitles: this.rotation.cooling() }, 'cadangan penonton / ' + choice.source);
  }

  async startTrial(tok, opts, source) {
    while (this.engine.state !== 'idle' && this.alive(tok)) await sleep(200);
    if (!this.alive(tok)) return;
    this.caseSource = source;
    if (this.state !== MS.SELECT) { this.state = MS.SELECT; this.emit(); }
    await this.engine.start({
      collectSeconds: opts.title ? 0 : this.cfg.collectSec,
      voteSeconds: this.cfg.voteSec,
      dummyVotes: this.cfg.dummyVotes,
      autoLoop: false,
      fast: this.cfg.fast,
      pauseMs: this.cfg.fast ? 0 : 2200,
      lineGapMs: this.cfg.fast ? 0 : 500,
      ...opts,
    });
  }

  async enter_sesi_komen(tok) {
    this.brain.holdJoins = false;
    this.brain.paused = this.paused;
    this.brain.flushJoins();
    this.deadline = Date.now() + this.cfg.commentSec * 1000;
    this.emit();
    await this.brainIdle(tok, 15000);
    if (!this.alive(tok)) return;
    await this.say(`Sesi komen dibuka selama ${Math.round(this.cfg.commentSec)} saat. Tanya apa sahaja, atau cadangkan kes seterusnya.`);
  }

  async enter_pertukaran_kes(tok) {
    this.brain.holdJoins = true;
    await this.brainIdle(tok, 15000);
    if (!this.alive(tok)) return;
    await this.say('Masa untuk kes seterusnya. Mahkamah akan memilih tajuk baharu.');
    if (!this.alive(tok)) return;
    this.go(MS.SELECT, 'pertukaran kes');
  }

  async enter_penutupan(tok, reason) {
    this.brain.holdJoins = false;
    if (this.engine.state !== 'idle') {
      this.engine.stop();
      const end = Date.now() + 8000;
      while (this.engine.state !== 'idle' && Date.now() < end) await sleep(150);
      const r = this.engine.lastResult;
      if (r && this.report.active) this.report.caseEnded({ verdict: r.verdict, tally: r.tally, completed: r.completed });
    }
    const liveEnded = /tamat|gagal dipulihkan/.test(reason);
    if (!/DISCONNECT/.test(reason)) {
      try {
        await this.say(liveEnded ? 'LIVE telah tamat. Terima kasih kerana bersama AI Mahkamah Live. Mahkamah ditangguhkan.' : 'Sesi mahkamah hari ini ditutup. Terima kasih semua. Mahkamah ditangguhkan.', { gesture: 'gavel' });
      } catch { /* abaikan */ }
    }
    const rep = this.report.end(reason);
    this.lastReport = rep;
    this.pipeline.endSession(reason); // kosongkan peranan, avatar LIVE & memori untuk LIVE seterusnya
    this.casesThisSession = 0;
    this.lastCase = null;
    if (tok !== this.token) return;
    this.state = MS.ENDED;
    this.enteredAt = Date.now();
    this.log('Laporan sesi disimpan');
    this.emit();
    this.persist();
  }

  /* ---------- Pemasa ---------- */
  onTick() {
    if (!this.auto || this.paused) return;
    const now = Date.now();
    if (this.state === MS.WAIT_AUD) {
      const enough = this.audience() >= this.cfg.minAudience;
      if (enough) this.go(MS.OPEN, `${this.audience()} penonton`);
      else if (this.deadline && now >= this.deadline) this.go(MS.OPEN, 'masa menunggu tamat');
      else this.emit();
    } else if (this.state === MS.COMMENTS) {
      if (this.deadline && now >= this.deadline) this.go(MS.SWITCH, 'sesi komen tamat');
      else this.emit();
    } else if (this.state === MS.DOWN) {
      if (this.deadline && now >= this.deadline) {
        this.log('Sambungan gagal dipulihkan dalam masa yang ditetapkan', true);
        this.go(MS.CLOSE, 'sambungan gagal dipulihkan');
      } else this.emit();
    }
  }
}
