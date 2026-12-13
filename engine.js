/*
 * Enjin perbicaraan automatik (Fasa 6).
 * Urutan: pemilihan kes → 1 pembukaan → 2 latar belakang → 3 hujah pendakwaan → 4 hujah pembelaan
 *         → 5 soal jawab → 6 pandangan hakim jemputan → 7 undian juri → 8 rumusan.
 *
 * - Satu penutur pada satu masa (SpeechDirector). Otak Fasa 3B DIJEDA semasa perbicaraan:
 *   komen & hadiah disimpan, dan hanya yang relevan dijawab pada jeda antara sesi.
 * - Jika tiada komen, perbicaraan tetap berjalan.
 * - Undian: komen "1"/"bersalah" atau "2"/"tidak bersalah". Undian juri rakyat (peranan Fasa 5)
 *   dikira; juri dummy boleh turut mengundi (ditanda SIMULASI). Undian galeri dipapar berasingan.
 * - Label SIMULASI pada semua hujah watak; FAKTA hanya untuk fakta admin yang ada sumbernya.
 * Modul ini tidak bergantung pada Three.js (boleh diuji dalam Node.js).
 */
import { TrialWriter, STAGES, looksReal } from './writer.js';
import { DEFAULT_CASES } from '../brain/simulator.js';
import { genderOf } from '../speech/director.js';

class Abort extends Error {}
class Skip extends Error {}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const HEAD = {
  chief: { badge: 'KETUA HAKIM', cls: 'chief' },
  pros: { badge: 'PENDAKWA RAYA', name: 'AI', cls: 'pendakwa' },
  def: { badge: 'PEGUAM BELA', name: 'AI', cls: 'pembela' },
  guest: { badge: 'HAKIM JEMPUTAN', name: 'AI', cls: 'guest' },
  juror: { badge: 'JURI RAKYAT', name: 'AI', cls: 'juror' },
};
const VOICE = { pros: { rate: 1.0, pitch: 1.0 }, def: { rate: 0.92, pitch: 0.95 }, guest: { rate: 0.9, pitch: 0.9 }, juror: { rate: 1.05, pitch: 1.1 } };
const VOTE_G = /^\s*(1|bersalah)\s*[.!]*\s*$/i;
const VOTE_N = /^\s*(2|tidak bersalah|tak bersalah|x bersalah)\s*[.!]*\s*$/i;

export const DEFAULT_TRIAL_OPTIONS = {
  title: '', // kosong = pilih daripada cadangan penonton
  realCase: false, // admin menandakan tajuk merujuk perkara sebenar
  facts: [], // [{ text, source }] fakta disahkan (kes sebenar sahaja)
  collectSeconds: 30, // tempoh kutip cadangan jika belum ada
  voteSeconds: 30,
  dummyVotes: true, // juri dummy turut mengundi (SIMULASI)
  autoLoop: false, // kes seterusnya secara automatik
  loopDelaySeconds: 20,
  pauseMs: 2200, // jeda antara sesi
  lineGapMs: 500,
  fast: false, // ujian pantas: teks sahaja, tanpa suara
};

export class TrialEngine {
  constructor({ mgr, brain, director, voice, hud, court = null, roleOf = () => null }) {
    this.mgr = mgr;
    this.brain = brain;
    this.director = director;
    this.voice = voice;
    this.hud = hud;
    this.court = court;
    this.roleOf = roleOf;
    this.writer = new TrialWriter();
    this.opt = { ...DEFAULT_TRIAL_OPTIONS };
    this.state = 'idle'; // idle | running | paused | stopping
    this.stage = -1;
    this.caseInfo = null;
    this.votes = new Map();
    this.voting = false;
    this.h = { state: [], line: [], log: [] };
    this.transcript = [];

    // Undian melalui komen (cangkuk otak): diambil supaya tidak dijawab satu persatu
    brain.onComment((name, raw) => {
      if (!this.voting) return false;
      const v = VOTE_G.test(raw) ? 'g' : VOTE_N.test(raw) ? 'n' : null;
      if (!v) return false;
      this.castVote(name, v, this.roleOf(name) === 'juri' ? 'juri' : 'galeri');
      return true;
    });
  }

  on(ev, fn) { this.h[ev].push(fn); }
  emit(ev, d) { this.h[ev].forEach((f) => f(d)); }
  log(msg) { this.emit('log', msg); }
  setState(s) { this.state = s; this.emit('state', this.status()); }

  status() {
    return { state: this.state, stage: this.stage, stageName: STAGES[this.stage]?.name || (this.stage === -1 && this.state !== 'idle' ? 'Pemilihan kes' : ''), case: this.caseInfo, votes: this.tally() };
  }

  /* ================= Kawalan ================= */
  async start(options = {}) {
    if (this.state !== 'idle') return false;
    this.opt = { ...DEFAULT_TRIAL_OPTIONS, ...options };
    this.stopFlag = false;
    this.skipFlag = false;
    this.run().catch((e) => this.log('Ralat perbicaraan: ' + e.message));
    return true;
  }

  pause() { if (this.state === 'running') { this.pauseFlag = true; this.setState('paused'); } }

  resume() {
    if (this.state !== 'paused') return;
    this.pauseFlag = false;
    this.setState('running');
    if (this.resumeFn) this.resumeFn();
  }

  skip() {
    if (this.state !== 'running' && this.state !== 'paused') return;
    this.skipFlag = true;
    this.director.stopAll();
    if (this.state === 'paused') this.resume();
  }

  stop() {
    if (this.state === 'idle') return;
    this.stopFlag = true;
    this.setState('stopping');
    this.director.stopAll();
    if (this.resumeFn) this.resumeFn();
  }

  async gate() {
    if (this.stopFlag) throw new Abort();
    if (this.skipFlag) { this.skipFlag = false; throw new Skip(); }
    while (this.pauseFlag && !this.stopFlag) await new Promise((r) => { this.resumeFn = r; });
    if (this.stopFlag) throw new Abort();
  }

  async wait(ms) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      await this.gate();
      await sleep(Math.min(200, end - Date.now()));
    }
  }

  /* ================= Watak & ucapan ================= */
  speaker(who) {
    const m = this.mgr;
    if (who === 'chief') return m.chief || m.spawnChief({ walk: false });
    if (who === 'pros' || who === 'def') {
      const side = who === 'pros' ? 'pendakwa' : 'pembela';
      return m.lawyers.find((l) => l.home && l.home.side === side && !l.leaving) || m.lawyers.find((l) => !l.leaving) || m.chief;
    }
    if (who === 'guest') return m.guests.find((g) => !g.leaving) || m.spawnGuest({ walk: false, multi: true });
    if (who === 'juror') {
      const j = m.crowd.filter((a) => a.role === 'juror' && !a.leaving);
      return j[Math.floor(Math.random() * j.length)] || m.chief;
    }
    return m.chief;
  }

  /* Pastikan peguam di kedua-dua meja (guna peguam sedia ada; jika tiada, tambah peguam dummy) */
  ensureCast() {
    const m = this.mgr;
    for (const side of ['pendakwa', 'pembela']) {
      if (!m.lawyers.some((l) => l.home && l.home.side === side && !l.leaving) && m.lawyers.length < 4) m.spawnLawyer({ walk: false, female: side === 'pembela' });
    }
    if (!m.guests.length) m.spawnGuest({ walk: false, multi: true });
  }

  async line(who, text, { tag = who === 'chief' ? '' : 'SIMULASI', gesture = null } = {}) {
    await this.gate();
    const av = this.speaker(who);
    const header = { ...HEAD[who], tag };
    let opts;
    if (who === 'chief') {
      const p = this.voice.chiefProfile();
      opts = { voice: p.voice, pitch: p.pitch, rate: p.rate, textOnly: !p.malay, gender: 'm' };
    } else {
      const base = this.voice.settings?.rate || 1;
      const v = VOICE[who];
      const g = genderOf(av);
      opts = { gender: g, pitch: v.pitch * (g === 'f' ? 1.08 : 1), rate: v.rate * base };
    }
    if (this.opt.fast) opts = { ...opts, textOnly: true, rate: 6 };
    if (gesture) this.gesture(av, gesture);
    const spoken = text.replace(/@/g, '').replace(/([a-z0-9])[_.]+(?=[a-z0-9])/gi, '$1 ');
    const entry = { who, text, tag, stage: STAGES[this.stage]?.name || 'Pemilihan kes', t: Date.now() };
    this.transcript.push(entry);
    this.emit('line', entry);
    this.brain.memory.push({ role: 'hakim', text: `[${HEAD[who].badge}] ${text}` });
    await this.director.say(av, text, { ...opts, header, spoken });
    await this.gate();
    if (this.opt.lineGapMs) await this.wait(this.opt.fast ? 50 : this.opt.lineGapMs);
  }

  /* Kandungan hujah: AI sebenar (backend) jika aktif, jika tidak templat simulasi */
  async compose(who, kind, fallback) {
    if (this.brain.mode !== 'ai' || this.opt.fast) return fallback;
    try {
      const c = this.caseInfo;
      return await this.brain.remote.trialLine({
        who, kind, stage: STAGES[this.stage]?.name, case: c.title, real: c.real, facts: c.facts,
        recent: this.transcript.slice(-8).map((l) => ({ who: l.who, text: l.text })),
      });
    } catch (e) {
      this.log(`AI gagal (${e.message}); guna templat simulasi`);
      return fallback;
    }
  }

  gesture(av, g) {
    try {
      if (g === 'gavel') this.mgr.gavel();
      else if (g === 'stand') this.mgr.play(av, 'stand');
      else if (g === 'sit') this.mgr.play(av, 'sit');
      else if (g === 'nod') this.mgr.play(av, 'react', { type: 'nod' });
      else this.mgr.play(av, 'gesture', { type: g });
    } catch { /* gerak isyarat pilihan */ }
  }

  screen(title, sub) {
    if (this.court && this.court.screen) this.court.screen.draw(title, sub);
  }

  /* ================= Aliran utama ================= */
  async run() {
    const B = this.brain;
    while (B.running) await sleep(200); // tunggu jawapan otak semasa selesai
    B.paused = true;
    B.trialActive = true;
    this.writer.reset();
    this.transcript = [];
    this.votes.clear();
    this.verdict = null;
    this.lastResult = null;
    this.stage = -1;
    this.setState('running');
    this.hud.show(true);
    let completed = false;
    try {
      do {
        const startAt = Math.max(0, Math.min(STAGES.length - 1, this.opt.startStage | 0));
        if (startAt && this.opt.title) {
          // Fasa 7: sambung semula perbicaraan selepas pemulihan
          this.caseInfo = { title: this.opt.title, by: this.opt.by || null, real: !!this.opt.realCase, facts: this.opt.realCase ? (this.opt.facts || []) : [], warn: false };
          this.brain.memory.caseTitle = this.opt.title;
          this.hud.caseInfo(this.caseInfo);
          await this.line('chief', `Mahkamah menyambung semula perbicaraan kes ${this.opt.title}, bermula dengan ${STAGES[startAt].name.toLowerCase()}.`);
        } else await this.selectCase();
        for (let i = startAt && this.opt.title ? startAt : 0; i < STAGES.length; i++) {
          this.stage = i;
          this.emit('state', this.status());
          this.hud.stage(i, STAGES);
          this.screen('KES: ' + this.caseInfo.title.toUpperCase(), `${i + 1}/8 · ${STAGES[i].name} · SIMULASI`);
          try {
            await this[`stage_${STAGES[i].id}`]();
          } catch (e) {
            if (e instanceof Skip) { this.log(`Sesi "${STAGES[i].name}" dilangkau`); continue; }
            throw e;
          }
          if (i < STAGES.length - 1) await this.between(i);
        }
        B.memory.casesHeard.push(this.caseInfo.title);
        B.memory.phase = 'ditangguh';
        completed = true;
        this.lastResult = { title: this.caseInfo.title, completed: true, verdict: this.verdict || 'none', tally: this.tally() };
        this.log(`Perbicaraan "${this.caseInfo.title}" selesai`);
        if (this.opt.autoLoop && !this.stopFlag) {
          this.hud.banner(`Kes seterusnya dalam ${this.opt.loopDelaySeconds} saat`);
          await this.wait(this.opt.loopDelaySeconds * 1000);
          this.opt.title = '';
          this.opt.realCase = false;
          this.opt.facts = [];
          this.writer.reset();
          this.votes.clear();
          completed = false;
        }
      } while (this.opt.autoLoop && !this.stopFlag);
    } catch (e) {
      this.lastResult = { title: this.caseInfo && this.caseInfo.title, completed: false, verdict: null, tally: this.tally(), stage: this.stage };
      if (!(e instanceof Abort) && !(e instanceof Skip)) throw e;
      this.log('Perbicaraan dihentikan');
    } finally {
      this.voting = false;
      B.voteOpen = false;
      B.trialActive = false;
      B.paused = false;
      this.stage = -1;
      this.pauseFlag = false;
      this.hud.vote(null);
      this.hud.show(false);
      this.setState('idle');
      // Buang komen lapuk (undi, cadangan, salam) supaya tidak dijawab lewat; simpan hadiah & soalan relevan
      const keep = B.inbox.filter((e) => e.type !== 'comment').concat(
        B.inbox.filter((e) => e.type === 'comment' && this.relevance(e) >= 2).slice(-2));
      B.inbox = B.inbox.filter((e) => keep.includes(e));
      B.emitState();
      B.pump(); // jawab baki hadiah/soalan yang tertunda
      this.emit('log', completed ? 'Kembali ke mod biasa' : 'Kembali ke mod biasa (perbicaraan tidak lengkap)');
    }
  }

  /* ---------- Pemilihan kes ---------- */
  async selectCase() {
    const M = this.brain.memory;
    const heard = new Set(M.casesHeard.map(norm));
    let title = (this.opt.title || '').trim();
    let by = title ? (this.opt.by || null) : undefined;
    for (const t of this.opt.avoidTitles || []) heard.add(norm(t));
    if (!title) {
      const usable = () => M.suggestions.filter((s) => !heard.has(norm(s.title)));
      if (!usable().length && this.opt.collectSeconds > 0) {
        M.phase = 'cadangan';
        this.hud.collect(true, () => usable(), this.opt.collectSeconds);
        this.screen('CADANGAN KES DIBUKA', 'Taip  kes: tajuk  ·  undi dengan nombor');
        await this.line('chief', this.writer.chief('open'), { gesture: 'gavel' });
        await this.line('chief', 'Sebelum bermula, cadangkan tajuk kes. Taip kes, titik dua, dan tajuknya. Undi cadangan dengan menaip nombornya.');
        const end = Date.now() + this.opt.collectSeconds * 1000;
        while (Date.now() < end) { await this.wait(500); this.hud.collect(true, () => usable(), Math.ceil((end - Date.now()) / 1000)); }
        this.hud.collect(false);
      }
      const pool = usable().sort((a, b) => b.votes - a.votes || a.t - b.t);
      if (pool.length) {
        const top = pool[0];
        title = top.title;
        by = top.user;
        M.suggestions = M.suggestions.filter((s) => s !== top);
        this.log(`Kes dipilih: "${title}" oleh @${by} (${top.votes} sokongan)`);
      } else {
        const unused = DEFAULT_CASES.filter((c) => !heard.has(norm(c)));
        title = this.opt.fallbackTitle || (unused.length ? unused : DEFAULT_CASES)[Math.floor(Math.random() * (unused.length || DEFAULT_CASES.length))];
        by = null;
        this.log(`Tiada cadangan baharu: mahkamah memilih "${title}"`);
      }
    }
    const real = !!this.opt.realCase;
    const warn = !real && looksReal(title);
    this.caseInfo = { title, by, real, facts: real ? (this.opt.facts || []) : [], warn };
    M.caseTitle = title;
    M.phase = 'perbicaraan';
    this.hud.caseInfo(this.caseInfo);
    if (warn) this.log('Amaran: tajuk mungkin merujuk perkara sebenar. Perbicaraan dijalankan sebagai rekaan sepenuhnya.');
    this.emit('state', this.status());
  }

  /* ---------- Sesi 1–8 ---------- */
  async stage_buka() {
    const { title, by, real, warn } = this.caseInfo;
    this.ensureCast();
    await this.line('chief', this.writer.chief('open'), { gesture: 'gavel' });
    await this.wait(this.opt.fast ? 100 : 2600);
    await this.line('chief', this.writer.chief('title', { kes: title }) + (by ? this.writer.chief('by', { by: '@' + by }) : ''));
    await this.line('chief', this.writer.chief(real || warn ? 'disclaimerReal' : 'disclaimerSim'));
    await this.line('chief', this.writer.chief('intro'));
    await this.line('chief', this.writer.chief('places'), { gesture: 'silence' });
  }

  async stage_latar() {
    const { title, real, facts } = this.caseInfo;
    if (real) {
      await this.line('chief', this.writer.chief(facts.length ? 'bgFactLead' : 'bgNoFacts'));
      for (const f of facts.slice(0, 4)) await this.line('chief', f.text, { tag: `FAKTA · ${f.source}` });
      await this.line('chief', 'Selebihnya ialah simulasi. Hujah selepas ini bukan fakta.', { tag: 'SIMULASI' });
    } else {
      await this.line('chief', this.writer.chief('bgLead'));
      await this.line('chief', await this.compose('chief', 'premis', this.writer.premise(title)), { tag: 'SIMULASI' });
    }
  }

  async stage_dakwa() {
    await this.line('chief', this.writer.chief('callPros'));
    const av = this.speaker('pros');
    this.gesture(av, 'stand');
    await this.wait(this.opt.fast ? 100 : 1600);
    const args = this.writer.args('pros', 3);
    for (let i = 0; i < args.length; i++) await this.line('pros', await this.compose('pros', 'hujah', args[i]), { gesture: i === args.length - 1 ? 'point' : null });
    this.gesture(av, 'sit');
  }

  async stage_bela() {
    await this.line('chief', this.writer.chief('callDef'));
    const av = this.speaker('def');
    this.gesture(av, 'stand');
    await this.wait(this.opt.fast ? 100 : 1600);
    for (const a of this.writer.args('def', 3)) await this.line('def', await this.compose('def', 'hujah', a));
    this.gesture(av, 'sit');
  }

  async stage_soal() {
    await this.line('chief', this.writer.chief('qa'));
    await this.line('pros', await this.compose('pros', 'jawapan', this.writer.pros('answer')));
    await this.line('def', await this.compose('def', 'jawapan', this.writer.def('answer')));
    // Soalan relevan daripada galeri (jika ada)
    const q = this.takeViewerQuestion();
    if (q) {
      await this.line('chief', this.writer.chief('qaViewer', { u: '@' + q.user, q: q.text }));
      await this.line('def', await this.compose('def', `jawab soalan galeri: ${q.text}`, this.writer.def('viewer')));
    }
  }

  async stage_jemputan() {
    await this.line('chief', this.writer.chief('callGuest'));
    await this.line('guest', await this.compose('guest', 'pandangan', this.writer.guest()), { gesture: 'nod' });
    await this.line('guest', await this.compose('guest', 'pandangan', this.writer.guest()));
  }

  async stage_undi() {
    await this.line('chief', this.writer.chief('vote'), { gesture: 'raise' });
    this.votes.clear();
    this.voting = true;
    this.brain.voteOpen = true;
    const total = this.opt.voteSeconds * 1000;
    const end = Date.now() + total;
    this.hud.vote({ open: true, ...this.tally(), left: this.opt.voteSeconds, dummy: this.opt.dummyVotes });
    this.screen('UNDIAN JURI RAKYAT', 'Taip 1 = bersalah · 2 = tidak bersalah');
    // Juri dummy mengundi pada masa rawak (SIMULASI)
    const timers = [];
    if (this.opt.dummyVotes) {
      const dummies = this.mgr.crowd.filter((a) => a.role === 'juror' && !a.live && !a.leaving);
      const lean = 0.5 + (Math.random() - 0.5) * 0.4;
      for (const d of dummies) {
        timers.push(setTimeout(() => {
          if (!this.voting) return;
          this.castVote('dummy:' + d.id, Math.random() < lean ? 'g' : 'n', 'dummy');
          try { d.overlay('raise', { timeScale: 1.2, weight: 0.8 }); } catch { /* pilihan */ }
        }, total * (0.1 + Math.random() * 0.75)));
      }
    }
    try {
      let reminded = false;
      while (Date.now() < end) {
        await this.wait(400);
        const left = Math.ceil((end - Date.now()) / 1000);
        this.hud.vote({ open: true, ...this.tally(), left, dummy: this.opt.dummyVotes });
        if (!reminded && left <= this.opt.voteSeconds / 2 && this.tally().jury.total === 0 && !this.opt.fast) {
          reminded = true;
          await this.line('chief', 'Masih ada masa. Juri, taip 1 atau 2 sekarang.');
        }
      }
    } finally {
      timers.forEach(clearTimeout);
      this.voting = false;
      this.brain.voteOpen = false;
    }
    const t = this.tally();
    this.hud.vote({ open: false, ...t, left: 0, dummy: this.opt.dummyVotes });
    await this.line('chief', this.writer.chief('voteClose'), { gesture: 'gavel' });
    await this.wait(this.opt.fast ? 100 : 2600);
    if (t.jury.total) await this.line('chief', this.writer.chief('result', { g: t.jury.g, n: t.jury.n }));
    if (t.gallery.total) await this.line('chief', `Galeri pula: ${t.gallery.g} bersalah, ${t.gallery.n} tidak bersalah. Undian galeri tidak dikira dalam keputusan.`);
    this.verdict = !t.jury.total ? 'none' : t.jury.g > t.jury.n ? 'g' : t.jury.n > t.jury.g ? 'n' : 'tie';
    this.log(`Undian juri: ${t.jury.g} bersalah / ${t.jury.n} tidak bersalah (LIVE ${t.liveJury}, simulasi ${t.dummyJury}); galeri ${t.gallery.g}/${t.gallery.n}`);
  }

  async stage_rumusan() {
    await this.line('chief', await this.compose('chief', 'rumusan', this.writer.chief('summary')), { tag: 'SIMULASI' });
    const key = { g: 'verdictG', n: 'verdictN', tie: 'verdictTie', none: 'verdictNone' }[this.verdict || 'none'];
    this.hud.result(this.verdict || 'none', this.tally());
    this.screen('KEPUTUSAN (SIMULASI)', { g: 'Bersalah', n: 'Tidak bersalah', tie: 'Seri: tidak bersalah', none: 'Tiada undian' }[this.verdict || 'none']);
    await this.line('chief', this.writer.chief(key), { gesture: 'gavel' });
    await this.wait(this.opt.fast ? 100 : 2400);
    await this.line('chief', this.writer.chief('close'));
    this.mgr.crowdAct && this.mgr.crowdAct('all', 'react');
  }

  /* ---------- Jeda antara sesi: pengumuman + komen/hadiah relevan ---------- */
  async between(i) {
    const next = STAGES[i + 1];
    this.hud.banner(`Sesi seterusnya: ${next.name}`);
    if (Math.random() < 0.4 && !this.opt.fast) await this.line('chief', this.writer.chief('next', { stage: next.name.toLowerCase() }));
    await this.wait(this.opt.fast ? 50 : this.opt.pauseMs);
    await this.gate();
    // Sebelum sesi soal jawab, soalan galeri disimpan untuk sesi itu
    const saveQuestions = i + 1 <= STAGES.findIndex((st) => st.id === 'soal');
    const isQ = (e) => e.type === 'comment' && (e.intent.kind === 'question' || e.intent.kind === 'whyCrime' || /\?\s*$/.test(e.text));
    const handled = await this.brain.processBreak({ maxComments: 1, maxOther: 2, score: (e) => (saveQuestions && isQ(e) ? 0 : this.relevance(e)) });
    if (handled) this.log(`Jeda: ${handled} komen/hadiah dijawab`);
  }

  relevance(ev) {
    if (ev.type !== 'comment') return 1;
    const k = ev.intent.kind;
    if (['suggestion', 'vote'].includes(k)) return 0; // sudah direkod
    if (k === 'abuse') return 3; // amaran perlu diberi
    const t = norm(ev.text);
    let s = 0;
    if (/\?$/.test(ev.text.trim()) || k === 'question' || k === 'whyCrime') s += 2;
    if (/(bersalah|bukti|saksi|hakim|peguam|juri|tertuduh|motif|adil)/.test(t)) s += 1;
    const words = norm(this.caseInfo?.title).split(' ').filter((w) => w.length > 3);
    if (words.some((w) => t.includes(w))) s += 2;
    if (k === 'salam' || k === 'greet') s += 0.5;
    return s;
  }

  takeViewerQuestion() {
    const B = this.brain;
    const qs = B.inbox.filter((e) => e.type === 'comment' && (e.intent.kind === 'question' || e.intent.kind === 'whyCrime' || /\?\s*$/.test(e.text)))
      .sort((a, b) => this.relevance(b) - this.relevance(a));
    const q = qs[0];
    if (!q) return null;
    B.inbox = B.inbox.filter((e) => e !== q);
    return { user: q.user, text: q.text.slice(0, 120) };
  }

  /* ---------- Undian ---------- */
  castVote(id, v, kind) {
    const prev = this.votes.get(id);
    this.votes.set(id, { v, kind });
    if (!prev) this.log(`Undi ${kind === 'galeri' ? 'galeri' : kind === 'dummy' ? 'juri simulasi' : 'juri'}: ${id.startsWith('dummy:') ? 'juri dummy' : '@' + id} → ${v === 'g' ? 'bersalah' : 'tidak bersalah'}`);
    if (this.voting) this.hud.vote({ open: true, ...this.tally(), left: null, dummy: this.opt.dummyVotes });
  }

  tally() {
    const jury = { g: 0, n: 0, total: 0 };
    const gallery = { g: 0, n: 0, total: 0 };
    let liveJury = 0, dummyJury = 0;
    for (const { v, kind } of this.votes.values()) {
      const t = kind === 'galeri' ? gallery : jury;
      t[v]++;
      t.total++;
      if (kind === 'juri') liveJury++;
      if (kind === 'dummy') dummyJury++;
    }
    return { jury, gallery, liveJury, dummyJury };
  }
}
