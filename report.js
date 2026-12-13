/*
 * Laporan sesi LIVE (Fasa 7). HANYA data yang benar-benar diterima direkod:
 *  - tempoh yang diketahui (masa mula/tamat sesi dalam aplikasi, masa bersambung & terputus)
 *  - kiraan komen, hadiah, coin (jika data/admin memberi nilai), like, penonton masuk
 *  - puncak jumlah penonton HANYA jika TikTok menghantar data itu
 *  - kes yang dibicarakan, undian, aktiviti & ralat
 * Tiada pendapatan atau anggaran dikira.
 */

const STORE = 'ai-mahkamah-live:laporan';

export class SessionReport {
  constructor(storage = (typeof localStorage !== 'undefined' ? localStorage : null)) {
    this.storage = storage;
    this.current = null;
  }

  start({ username = '', simulated = false } = {}) {
    this.current = {
      id: 'sesi-' + Date.now(),
      username, simulated,
      startedAt: Date.now(), endedAt: null, endReason: null,
      connectedMs: 0, disconnectedMs: 0, disconnects: 0,
      lastConn: Date.now(), connState: 'connected',
      base: null, // kiraan saluran LIVE ketika sesi bermula
      counts: { comments: 0, gifts: 0, coins: 0, coinsComplete: true, likes: 0, joins: 0, duplicates: 0, roleChanges: 0 },
      peakViewers: null,
      cases: [], // { title, by, source, startedAt, endedAt, verdict, jury:{g,n}, gallery:{g,n}, liveJury, dummyJury, completed }
      votes: { jury: 0, gallery: 0, dummy: 0 },
      activity: [], errors: [],
    };
    this.log('Sesi bermula' + (simulated ? ' (SIMULASI)' : ''));
    return this.current;
  }

  get active() { return !!(this.current && !this.current.endedAt); }

  log(msg, isError = false) {
    if (!this.current) return;
    const e = { t: Date.now(), msg: String(msg).slice(0, 200) };
    (isError ? this.current.errors : this.current.activity).push(e);
    if (this.current.activity.length > 300) this.current.activity.shift();
    if (this.current.errors.length > 100) this.current.errors.shift();
    this.persistSoon();
  }

  connection(state) {
    const c = this.current;
    if (!c || c.endedAt) return;
    const now = Date.now();
    const up = c.connState === 'connected';
    if (up) c.connectedMs += now - c.lastConn; else c.disconnectedMs += now - c.lastConn;
    c.lastConn = now;
    const nowUp = state === 'connected';
    if (up && !nowUp && ['reconnecting', 'backend-lost', 'connecting'].includes(state)) c.disconnects++; // terputus sementara sahaja
    c.connState = nowUp ? 'connected' : 'disconnected';
  }

  /* Kiraan saluran LIVE: simpan asas pada mula, laporan = perbezaan */
  stats(s) {
    const c = this.current;
    if (!c || c.endedAt) return;
    if (!c.base) c.base = { ...s };
    for (const k of ['comments', 'gifts', 'coins', 'likes', 'joins', 'duplicates', 'roleChanges']) {
      c.counts[k] = Math.max(c.counts[k], (s[k] || 0) - (c.base[k] || 0));
    }
    if (!s.coinsKnown) c.counts.coinsComplete = false;
    if (typeof s.viewers === 'number') c.peakViewers = Math.max(c.peakViewers || 0, s.viewers);
  }

  caseStarted(info) {
    if (!this.current) return;
    this.current.cases.push({ title: info.title, by: info.by || null, source: info.source || '', startedAt: Date.now(), endedAt: null, verdict: null, completed: false });
    this.log(`Kes bermula: ${info.title}`);
  }

  caseEnded({ verdict, tally, completed }) {
    const k = this.current && this.current.cases[this.current.cases.length - 1];
    if (!k || k.endedAt) return;
    k.endedAt = Date.now();
    k.completed = !!completed;
    k.verdict = completed ? verdict || 'none' : null;
    if (tally) {
      k.jury = { ...tally.jury };
      k.gallery = { ...tally.gallery };
      k.liveJury = tally.liveJury;
      k.dummyJury = tally.dummyJury;
      this.current.votes.jury += tally.liveJury;
      this.current.votes.dummy += tally.dummyJury;
      this.current.votes.gallery += tally.gallery.total;
    }
    this.log(`Kes ${completed ? 'selesai' : 'tidak lengkap'}: ${k.title}`);
  }

  end(reason) {
    const c = this.current;
    if (!c || c.endedAt) return c;
    const now = Date.now();
    if (c.connState === 'connected') c.connectedMs += now - c.lastConn; else c.disconnectedMs += now - c.lastConn;
    c.lastConn = now;
    c.endedAt = now;
    c.endReason = reason;
    this.log('Sesi tamat: ' + reason);
    this.persist(true);
    return c;
  }

  persistSoon() {
    if (this.t || !this.storage) return;
    this.t = setTimeout(() => { this.t = null; this.persist(false); }, 2000);
    if (this.t.unref) this.t.unref();
  }

  persist(final) {
    if (!this.storage || !this.current) return;
    try {
      const all = JSON.parse(this.storage.getItem(STORE) || '[]').filter((r) => r.id !== this.current.id);
      all.push({ ...this.current, final });
      this.storage.setItem(STORE, JSON.stringify(all.slice(-5)));
    } catch { /* penuh */ }
  }

  history() {
    try { return JSON.parse((this.storage && this.storage.getItem(STORE)) || '[]'); } catch { return []; }
  }

  /* Teks laporan yang boleh disalin */
  text(r = this.current) {
    if (!r) return 'Tiada sesi.';
    const t = (ms) => new Date(ms).toLocaleString('ms-MY');
    const dur = (ms) => `${Math.floor(ms / 60000)} min ${Math.round((ms % 60000) / 1000)} s`;
    const total = (r.endedAt || Date.now()) - r.startedAt;
    const verdict = { g: 'bersalah', n: 'tidak bersalah', tie: 'seri (tidak bersalah)', none: 'tiada undian' };
    const lines = [
      `LAPORAN SESI AI MAHKAMAH LIVE${r.simulated ? ' (SIMULASI)' : ''}`,
      `Akaun LIVE: ${r.username ? '@' + r.username : 'tidak diketahui'}`,
      `Mula: ${t(r.startedAt)}${r.endedAt ? ` · Tamat: ${t(r.endedAt)} (${r.endReason})` : ' · masih berjalan'}`,
      `Tempoh sesi aplikasi: ${dur(total)} · bersambung ${dur(r.connectedMs)} · terputus ${dur(r.disconnectedMs)} (${r.disconnects} kali)`,
      `Komen diterima: ${r.counts.comments} · Hadiah: ${r.counts.gifts} · Coin: ${r.counts.coins}${r.counts.coinsComplete ? '' : ' (sebahagian hadiah tiada nilai)'} · Like: ${r.counts.likes} · Penonton masuk (acara): ${r.counts.joins}`,
      `Puncak jumlah penonton: ${r.peakViewers === null ? 'tiada data daripada TikTok' : r.peakViewers + ' (dilaporkan TikTok)'}`,
      `Undian: juri LIVE ${r.votes.jury}, juri simulasi ${r.votes.dummy}, galeri ${r.votes.gallery}`,
      `Kes (${r.cases.length}):`,
      ...r.cases.map((k, i) => `  ${i + 1}. ${k.title}${k.by ? ` (cadangan @${k.by})` : ''} · ${k.completed ? `keputusan simulasi: ${verdict[k.verdict] || '-'}${k.jury ? ` [juri ${k.jury.g}/${k.jury.n}]` : ''}` : 'tidak lengkap'}`),
      `Ralat (${r.errors.length}):`,
      ...r.errors.slice(-10).map((e) => `  ${new Date(e.t).toLocaleTimeString('ms-MY')} ${e.msg}`),
      'Pendapatan tidak dikira: aplikasi tidak menerima data kewangan.',
    ];
    return lines.join('\n');
  }
}
