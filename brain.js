/*
 * ChiefBrain: otak Ketua Hakim AI. Modul ini TIDAK bergantung pada sistem 3D.
 * Ia menerima acara LIVE (komen, viewer masuk, arahan sidang), mengurus memori sesi,
 * menjana ayat (AI sebenar melalui backend jika dikonfigurasi, jika tidak: simulasi),
 * kemudian menghantar ayat kepada "speaker" luaran satu demi satu (tiada pertindihan).
 *
 * Antara muka luaran (diberi oleh bridge.js):
 *   speak(text, action) → Promise   (belon teks + suara + gerak isyarat)
 *   onState(state)                  (untuk skrin mahkamah & panel)
 *   onLog(entry)                    (log perbualan)
 */
import { SessionMemory } from './memory.js';
import { Simulator, intentOf, isAbusive, maskAbuse, DEFAULT_CASES } from './simulator.js';
import { RemoteBrain } from './remote.js';

const MAX_PENDING_COMMENTS = 4;
const JOIN_BATCH_MS = 5000;

export class ChiefBrain {
  constructor({ speak, onState, onLog, apiBase = 'api' } = {}) {
    this.memory = new SessionMemory();
    this.sim = new Simulator(this.memory);
    this.remote = new RemoteBrain(apiBase);
    this.speak = speak || (async () => {});
    this.onState = onState || (() => {});
    this.onLog = onLog || (() => {});
    this.mode = 'simulasi';
    this.preferAI = true;
    this.inbox = [];
    this.running = false;
    this.paused = false;
    this.announceJoins = true;
    this.pendingJoins = [];
    this.joinTimer = null;
    // Fasa 6: perbicaraan automatik
    this.commentHooks = [];
    this.voteOpen = false;
    this.trialActive = false;
  }

  /* Cangkuk komen (cth. undian juri). Fungsi yang memulangkan true "mengambil" komen itu. */
  onComment(fn) {
    this.commentHooks.push(fn);
  }

  /*
   * Fasa 6: semasa perbicaraan, otak dijeda (komen & hadiah disimpan).
   * Pada jeda antara sesi, proses beberapa acara paling relevan sahaja.
   */
  async processBreak({ maxComments = 1, maxOther = 2, score = null } = {}) {
    if (this.running) return 0;
    const others = this.inbox.filter((e) => e.type !== 'comment' && e.type !== 'command').slice(0, maxOther);
    const comments = this.inbox.filter((e) => e.type === 'comment');
    const ranked = [...comments].sort((a, b) => (score ? score(b) - score(a) : 0)).filter((e) => !score || score(e) > 0).slice(0, maxComments);
    const pick = [...others, ...ranked];
    this.inbox = this.inbox.filter((e) => !pick.includes(e));
    this.running = true;
    try {
      for (const ev of pick) {
        const out = await this.generate(ev);
        if (!out || !out.text) continue;
        this.memory.addHakimLine(out.text);
        this.onLog({ role: 'hakim', text: out.text, mode: out.mode, note: out.note });
        await this.speak(out.text, out.action);
      }
    } finally {
      this.running = false;
      this.emitState();
    }
    return pick.length;
  }

  async init() {
    await this.remote.check();
    this.mode = this.remote.available && this.preferAI ? 'ai' : 'simulasi';
    this.emitState();
    return this.mode;
  }

  setPreferAI(on) {
    this.preferAI = on;
    this.mode = this.remote.available && on ? 'ai' : 'simulasi';
    this.emitState();
  }

  /* ---------- Input daripada sistem LIVE (atau panel ujian) ---------- */
  comment(user, text) {
    const name = String(user || 'penonton').replace(/^@/, '').trim().slice(0, 24) || 'penonton';
    const raw = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!raw) return;
    const intent = intentOf(raw, this.memory);
    const safe = isAbusive(raw) ? maskAbuse(raw) : raw;
    this.memory.addViewerLine(name, safe);
    this.onLog({ role: 'viewer', user: name, text: safe });

    const ev = { type: 'comment', user: name, text: safe, intent };
    // Kemas kini keadaan sidang SEBELUM menjana jawapan
    if (intent.kind === 'suggestion') {
      if (isAbusive(intent.title)) {
        ev.intent = { kind: 'abuse' };
      } else {
        ev.suggestion = this.memory.addSuggestion(name, intent.title);
        this.emitState();
      }
    }
    if (intent.kind === 'vote') {
      ev.voted = this.memory.vote(intent.n);
      this.emitState();
    }
    for (const hook of this.commentHooks) {
      if (hook(name, raw, intent) === true) return; // diambil (cth. undi juri)
    }
    this.enqueue(ev);
  }

  viewerJoined(user) {
    if (!this.announceJoins || !user) return;
    const name = String(user).replace(/^@/, '');
    const v = this.memory.viewer(name);
    this.memory.stats.joins++;
    if (v.announced) return;
    v.announced = true;
    this.pendingJoins.push(name);
    if (this.holdJoins) return; // Fasa 7: disimpan, diumumkan sekali gus oleh pengurus LIVE
    if (!this.joinTimer) {
      this.joinTimer = setTimeout(() => {
        this.joinTimer = null;
        const users = this.pendingJoins.splice(0).filter((n) => !(this.memory.viewers.get(n) || {}).muted);
        if (users.length) this.enqueue({ type: 'joins', users });
      }, JOIN_BATCH_MS);
    }
  }

  /* Fasa 7: umumkan semua penonton baharu yang tertahan dalam satu ayat */
  flushJoins() {
    clearTimeout(this.joinTimer);
    this.joinTimer = null;
    const users = this.pendingJoins.splice(0).filter((n) => !(this.memory.viewers.get(n) || {}).muted);
    if (users.length) this.enqueue({ type: 'joins', users });
    return users.length;
  }

  /* Fasa 4: hadiah (sudah dimuktamadkan, selepas streak tamat). Hadiah berdekatan digabung. */
  gift({ user, gift, count = 1, coins = null, role = null, waiting = 0 }) {
    const name = String(user || '').replace(/^@/, '');
    if (!name) return;
    this.memory.stats.gifts = (this.memory.stats.gifts || 0) + 1;
    const v = this.memory.viewer(name);
    if (v) { v.gifts = (v.gifts || 0) + count; if (coins) v.coins = (v.coins || 0) + coins; if (role) v.role = role; }
    this.memory.push({ role: 'viewer', user: name, text: `[hadiah] ${gift} x${count}${role ? ` → peranan ${role}` : ''}` });
    this.onLog({ role: 'viewer', user: name, text: `menghantar ${gift} x${count}${coins !== null ? ` (${coins} coin)` : ''}` });
    const item = { user: name, gift, count, coins, role, waiting };
    // Gabung dengan hadiah lain yang masih menunggu (tanpa perubahan peranan)
    const pending = this.inbox.find((e) => e.type === 'gift' && !e.items.some((g) => g.role) && !role);
    if (pending && pending.items.length < 4) { pending.items.push(item); this.emitState(); return; }
    this.enqueue({ type: 'gift', items: [item] });
  }

  /* Fasa 5: senarai menunggu / didudukkan daripada senarai menunggu */
  roleNotice({ user, role, kind, position = 0 }) {
    const name = String(user || '').replace(/^@/, '');
    if (!name || !role) return;
    this.memory.push({ role: 'viewer', user: name, text: `[peranan] ${kind} ${role}${position ? ' #' + position : ''}` });
    this.enqueue({ type: 'role', user: name, role, kind, position });
  }

  likes(total) {
    const step = 1000;
    const m = Math.floor((total || 0) / step);
    if (m > (this.likeMilestone || 0)) {
      this.likeMilestone = m;
      this.enqueue({ type: 'likes', total: m * step });
    }
  }

  /* Arahan sidang: open | askCases | pickCase | hearing | adjourn | idle */
  command(name) {
    const M = this.memory;
    const ev = { type: 'command', name };
    if (name === 'open') M.phase = 'dibuka';
    if (name === 'askCases') M.phase = 'cadangan';
    if (name === 'pickCase') {
      const top = M.topSuggestion();
      if (M.caseTitle) M.casesHeard.push(M.caseTitle);
      if (top) {
        M.caseTitle = top.title;
        ev.picked = { title: top.title, user: top.user, votes: top.votes };
        M.suggestions = M.suggestions.filter((s) => s !== top);
      } else {
        const unused = DEFAULT_CASES.filter((c) => !M.casesHeard.includes(c));
        M.caseTitle = (unused.length ? unused : DEFAULT_CASES)[Math.floor(Math.random() * (unused.length || DEFAULT_CASES.length))];
      }
      ev.case = M.caseTitle;
      M.phase = 'perbicaraan';
    }
    if (name === 'hearing' && M.caseTitle) M.phase = 'perbicaraan';
    if (name === 'adjourn') M.phase = 'ditangguh';
    this.emitState();
    this.enqueue(ev, true);
  }

  /* ---------- Giliran: satu ayat pada satu masa ---------- */
  enqueue(ev, priority = false) {
    // Arahan sidang ikut urutan ditekan, didahulukan sebelum komen yang belum dijawab
    if (priority) {
      const i = this.inbox.findIndex((e) => e.type !== 'command');
      if (i < 0) this.inbox.push(ev);
      else this.inbox.splice(i, 0, ev);
    } else this.inbox.push(ev);
    // Komen terlalu banyak: simpan yang terbaru (soalan & cadangan diutamakan)
    const comments = this.inbox.filter((e) => e.type === 'comment');
    if (comments.length > MAX_PENDING_COMMENTS) {
      const keep = new Set(comments.filter((e) => ['suggestion', 'vote', 'askCase', 'whyCrime', 'question', 'abuse', 'legal'].includes(e.intent.kind)).slice(-MAX_PENDING_COMMENTS));
      for (const e of comments.slice(-MAX_PENDING_COMMENTS)) if (keep.size < MAX_PENDING_COMMENTS) keep.add(e);
      this.inbox = this.inbox.filter((e) => e.type !== 'comment' || keep.has(e));
    }
    this.emitState();
    this.pump();
  }

  async pump() {
    if (this.running || this.paused) return;
    this.running = true;
    try {
      while (this.inbox.length && !this.paused) {
        const ev = this.inbox.shift();
        this.emitState();
        const out = await this.generate(ev);
        if (!out || !out.text) continue;
        this.memory.addHakimLine(out.text);
        this.onLog({ role: 'hakim', text: out.text, mode: out.mode, note: out.note });
        await this.speak(out.text, out.action);
      }
    } finally {
      this.running = false;
      this.emitState();
    }
  }

  async generate(ev) {
    const simOut = this.sim.respond(ev); // juga memberi gerak isyarat (action)
    if (this.mode !== 'ai') return { ...simOut, mode: 'simulasi' };
    try {
      const payload = ev.type === 'comment'
        ? { type: 'comment', user: ev.user, text: ev.text, intent: ev.intent.kind, suggestion: ev.suggestion || null, voted: ev.voted || null }
        : ev.type === 'joins'
          ? { type: 'joins', users: ev.users }
          : ev.type === 'gift'
            ? { type: 'gift', items: ev.items }
            : ev.type === 'likes'
              ? { type: 'likes', total: ev.total }
              : ev.type === 'role'
                ? { type: 'role', user: ev.user, role: ev.role, kind: ev.kind, position: ev.position }
          : { type: 'command', name: ev.name, picked: ev.picked || null, case: ev.case || this.memory.caseTitle || null };
      const text = await this.remote.reply(payload, this.memory);
      return { text, action: simOut.action, mode: 'ai' };
    } catch (e) {
      return { ...simOut, mode: 'simulasi', note: 'AI gagal (' + e.message + '), guna simulasi' };
    }
  }

  stop() {
    this.inbox = [];
    this.pendingJoins = [];
    clearTimeout(this.joinTimer);
    this.joinTimer = null;
    this.emitState();
  }

  resetMemory() {
    this.stop();
    this.memory.reset();
    this.emitState();
  }

  emitState() {
    const M = this.memory;
    this.onState({
      mode: this.mode,
      aiAvailable: this.remote.available,
      backend: this.remote.info,
      phase: M.phase,
      caseTitle: M.caseTitle,
      suggestions: M.suggestions.map((s) => ({ ...s })),
      viewers: M.viewers.size,
      stats: { ...M.stats },
      pending: this.inbox.length,
      speaking: this.running,
    });
  }
}
