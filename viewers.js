/*
 * Sumber nama viewer.
 * Sekarang: data DUMMY untuk ujian (tiada TikTok API).
 * Kelak: gantikan DummyLive dengan penyambung TikTok LIVE yang memancarkan
 * acara yang sama ('join' / 'leave') dengan { uniqueId, nickname }.
 */

const FIRST = [
  'aiman', 'siti', 'nurul', 'adam', 'hafiz', 'aisyah', 'danish', 'farah', 'izzat', 'qistina', 'amir', 'balqis',
  'haikal', 'sofea', 'rizal', 'meiling', 'kumar', 'priya', 'jason', 'weijie', 'ahmad', 'zul', 'ika', 'syafiq',
  'alya', 'irfan', 'nadia', 'arif', 'hana', 'luqman', 'kavitha', 'daniel', 'yusof', 'amirah', 'faiz', 'liyana',
];
const SUFFIX = ['_99', '.official', '_my', 'x', '_kl', '23', '_jb', '.tv', '_gaming', '01', '_putra', '.kelate', '_sabah', '_ganu', '88', '_', '.zz', '07'];
const FUN = [
  'kopi_o_ais', 'nasilemak.lover', 'tehtarik88', 'geng_mahkamah', 'si_comel', 'budakbaik_', 'cikgu.fizik', 'abg.grab',
  'kakak_bakery', 'roti_canai_king', 'durian.runtuh', 'mamak_corner', 'anak_kampung', 'pakcik.bas', 'motor.kapcai',
];

export class ViewerNames {
  constructor() {
    this.used = new Set();
  }

  next() {
    for (let i = 0; i < 50; i++) {
      const n = Math.random() < 0.2
        ? FUN[Math.floor(Math.random() * FUN.length)] + (Math.random() < 0.5 ? Math.floor(Math.random() * 90 + 10) : '')
        : FIRST[Math.floor(Math.random() * FIRST.length)] + SUFFIX[Math.floor(Math.random() * SUFFIX.length)];
      if (!this.used.has(n)) {
        this.used.add(n);
        return n;
      }
    }
    const n = 'viewer' + Math.floor(Math.random() * 100000);
    this.used.add(n);
    return n;
  }

  release(n) {
    this.used.delete(n);
  }

  take(n) {
    this.used.add(n);
  }
}

/* Simulasi LIVE: viewer masuk & keluar secara rawak */
export class DummyLive {
  constructor(names) {
    this.names = names;
    this.handlers = { join: [], leave: [] };
    this.timer = null;
  }

  on(ev, fn) {
    this.handlers[ev].push(fn);
  }

  emit(ev, data) {
    this.handlers[ev].forEach((fn) => fn(data));
  }

  get running() {
    return this.timer !== null;
  }

  start() {
    if (this.timer) return;
    const tick = () => {
      if (Math.random() < 0.68) {
        const id = this.names.next();
        this.emit('join', { uniqueId: id, nickname: id });
      } else {
        this.emit('leave', {});
      }
      this.timer = setTimeout(tick, 1800 + Math.random() * 2600);
    };
    this.timer = setTimeout(tick, 600);
  }

  stop() {
    clearTimeout(this.timer);
    this.timer = null;
  }
}
