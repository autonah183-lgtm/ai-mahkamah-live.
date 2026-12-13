/*
 * Memori sesi LIVE: apa yang Ketua Hakim ingat sepanjang siaran.
 * Disimpan dalam pelayar sahaja (hilang apabila halaman dimuat semula atau di-reset).
 */

export class SessionMemory {
  constructor() {
    this.reset();
  }

  reset() {
    this.startedAt = Date.now();
    this.viewers = new Map(); // nama → { first, last, comments, greeted, suggestions, warned }
    this.transcript = []; // { role: 'viewer'|'hakim', user?, text, t }
    this.suggestions = []; // { user, title, votes, t }
    this.caseTitle = '';
    this.casesHeard = [];
    this.phase = 'menunggu'; // menunggu | dibuka | cadangan | perbicaraan | ditangguh
    this.usedTemplates = [];
    this.lastLines = [];
    this.stats = { comments: 0, replies: 0, joins: 0 };
  }

  viewer(name) {
    if (!name) return null;
    let v = this.viewers.get(name);
    if (!v) {
      v = { name, first: Date.now(), last: Date.now(), comments: 0, greeted: false, suggestions: 0, warned: 0, questions: 0 };
      this.viewers.set(name, v);
    }
    v.last = Date.now();
    return v;
  }

  addViewerLine(user, text) {
    this.stats.comments++;
    const v = this.viewer(user);
    if (v) v.comments++;
    this.push({ role: 'viewer', user, text });
  }

  addHakimLine(text) {
    this.stats.replies++;
    this.lastLines.push(text);
    if (this.lastLines.length > 25) this.lastLines.shift();
    this.push({ role: 'hakim', text });
  }

  push(entry) {
    this.transcript.push({ ...entry, t: Date.now() });
    if (this.transcript.length > 80) this.transcript.shift();
  }

  addSuggestion(user, title) {
    const clean = title.replace(/\s+/g, ' ').trim().slice(0, 70);
    if (clean.length < 4) return null;
    const dup = this.suggestions.find((s) => s.title.toLowerCase() === clean.toLowerCase());
    if (dup) {
      dup.votes++;
      return dup;
    }
    const s = { id: this.suggestions.length + 1, user, title: clean, votes: 1, t: Date.now() };
    this.suggestions.push(s);
    const v = this.viewer(user);
    if (v) v.suggestions++;
    return s;
  }

  vote(n) {
    const s = this.suggestions.find((x) => x.id === n);
    if (s) s.votes++;
    return s;
  }

  topSuggestion() {
    return [...this.suggestions].sort((a, b) => b.votes - a.votes || a.t - b.t)[0] || null;
  }

  /* Ringkasan konteks untuk AI sebenar (backend) */
  summary() {
    const mins = Math.round((Date.now() - this.startedAt) / 60000);
    const regulars = [...this.viewers.values()].sort((a, b) => b.comments - a.comments).slice(0, 8)
      .map((v) => `@${v.name} (${v.comments} komen${v.suggestions ? `, ${v.suggestions} cadangan` : ''})`);
    return {
      fasa: this.phase,
      minit_siaran: mins,
      kes_semasa: this.caseTitle || null,
      kes_selesai: this.casesHeard.slice(-5),
      cadangan_kes: this.suggestions.slice(-8).map((s) => `${s.id}. ${s.title} (@${s.user}, ${s.votes} undi)`),
      penonton_aktif: regulars,
      jumlah: { ...this.stats, penonton_dikenali: this.viewers.size },
      ayat_terakhir_hakim: this.lastLines.slice(-5),
    };
  }

  recent(n = 12) {
    return this.transcript.slice(-n).map((e) => ({ role: e.role, user: e.user || null, text: e.text }));
  }
}
