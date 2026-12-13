/*
 * Giliran kes (Fasa 7).
 * Peraturan memilih kes seterusnya:
 *   1. Cadangan penonton dengan sokongan ≥ minSupport (paling banyak sokongan dahulu),
 *      kecuali tajuk yang dibicarakan dalam tempoh rehat (cooldown).
 *   2. Jika tiada: kes seterusnya daripada senarai admin, mengikut giliran, melangkau tajuk dalam tempoh rehat.
 *   3. Jika semua dalam tempoh rehat: kes yang paling lama tidak dibicarakan.
 * Kes TIDAK ditukar ketika perbicaraan berjalan: pengurus LIVE hanya memanggil next()
 * dalam keadaan "pertukaran kes".
 */

const STORE = 'ai-mahkamah-live:giliran-kes';
const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export const DEFAULT_CASE_LIST = [
  'Misteri Nasi Lemak Yang Hilang',
  'Kes Kunci Motor Ghaib',
  'Rahsia Peti Besi Kedai Runcit',
  'Siapa Curi Durian Pak Mat',
  'Misteri Kereta Di Hujung Lorong',
  'Kes Hilangnya Duit Tabung Kelas',
];

export class CaseRotation {
  constructor(storage = (typeof localStorage !== 'undefined' ? localStorage : null)) {
    this.storage = storage;
    this.list = [...DEFAULT_CASE_LIST];
    this.history = []; // { title, at }
    this.cursor = 0;
    this.cooldownCases = 4; // tajuk sama tidak diulang dalam N kes terakhir
    this.cooldownMinutes = 60; // …atau dalam N minit
    this.minSupport = 1;
    this.load();
  }

  load() {
    if (!this.storage) return;
    try {
      const d = JSON.parse(this.storage.getItem(STORE) || 'null');
      if (!d) return;
      if (Array.isArray(d.list) && d.list.length) this.list = d.list.filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim().slice(0, 70));
      if (Array.isArray(d.history)) this.history = d.history.slice(-50);
      this.cursor = d.cursor | 0;
      if (typeof d.cooldownCases === 'number') this.cooldownCases = d.cooldownCases;
      if (typeof d.cooldownMinutes === 'number') this.cooldownMinutes = d.cooldownMinutes;
      if (typeof d.minSupport === 'number') this.minSupport = d.minSupport;
    } catch { /* abaikan */ }
  }

  save() {
    if (!this.storage) return;
    try {
      this.storage.setItem(STORE, JSON.stringify({ list: this.list, history: this.history.slice(-50), cursor: this.cursor, cooldownCases: this.cooldownCases, cooldownMinutes: this.cooldownMinutes, minSupport: this.minSupport }));
    } catch { /* abaikan */ }
  }

  setList(titles) {
    const clean = titles.map((t) => String(t).trim().slice(0, 70)).filter(Boolean);
    this.list = clean.length ? [...new Set(clean)] : [...DEFAULT_CASE_LIST];
    this.cursor = 0;
    this.save();
  }

  onCooldown(title, now = Date.now()) {
    const n = norm(title);
    const recent = this.history.slice(-this.cooldownCases).some((h) => norm(h.title) === n);
    const withinTime = this.history.some((h) => norm(h.title) === n && now - h.at < this.cooldownMinutes * 60000);
    return recent || withinTime;
  }

  cooling(now = Date.now()) {
    return [...new Set(this.history.filter((h) => this.onCooldown(h.title, now)).map((h) => h.title))];
  }

  /* Pilih kes seterusnya. suggestions: [{ title, user, votes, t }] (memori otak) */
  next(suggestions = [], now = Date.now()) {
    const fromAudience = suggestions
      .filter((s) => s.votes >= this.minSupport && !this.onCooldown(s.title, now))
      .sort((a, b) => b.votes - a.votes || a.t - b.t)[0];
    if (fromAudience) return { title: fromAudience.title, by: fromAudience.user, votes: fromAudience.votes, source: 'cadangan penonton', suggestion: fromAudience };
    for (let k = 0; k < this.list.length; k++) {
      const i = (this.cursor + k) % this.list.length;
      if (!this.onCooldown(this.list[i], now)) {
        this.cursor = (i + 1) % this.list.length;
        this.save();
        return { title: this.list[i], by: null, source: 'senarai admin' };
      }
    }
    // Semua dalam tempoh rehat: pilih yang paling lama tidak dibicarakan
    const lastAt = (t) => Math.max(0, ...this.history.filter((h) => norm(h.title) === norm(t)).map((h) => h.at));
    const oldest = [...this.list].sort((a, b) => lastAt(a) - lastAt(b))[0];
    return { title: oldest, by: null, source: 'senarai admin (paling lama tidak dibicarakan)' };
  }

  record(title, now = Date.now()) {
    this.history.push({ title, at: now });
    this.save();
  }
}
