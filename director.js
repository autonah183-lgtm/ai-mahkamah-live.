/*
 * Pengarah percakapan: giliran (queue) supaya suara tidak bertindih.
 * Setiap baris: belon teks muncul TEPAT apabila audio bermula, watak bermain
 * animasi 'talk' (kepala & tangan, tanpa mulut), dan semuanya ditutup apabila
 * audio selesai. Kemudian baris seterusnya dimainkan.
 */

const LABEL = {
  chief: { badge: 'KETUA HAKIM', cls: 'chief' },
  guest: { badge: 'HAKIM JEMPUTAN', cls: 'guest' },
  lawyer: { badge: 'PEGUAM', cls: 'lawyer' },
  juror: { badge: 'JURI', cls: 'juror' },
  penonton: { badge: 'PENONTON', cls: 'crowd' },
};

export function genderOf(av) {
  const L = av.look || {};
  if (L.headwear === 'hijab' || L.hair === 'long' || L.hair === 'bun' || L.extraSkirt) return 'f';
  if (L.garment && (L.garment.type === 'kurung' || L.garment.type === 'skirt')) return 'f';
  return 'm';
}

export class SpeechDirector {
  constructor(mgr, voice, bubbles) {
    this.mgr = mgr;
    this.voice = voice;
    this.bubbles = bubbles;
    this.queue = [];
    this.current = null;
    this.onState = null;
    mgr.on('remove', (av) => {
      this.queue = this.queue.filter((q) => q.av !== av);
      if (this.current && this.current.av === av) this.skip();
    });
  }

  get busy() {
    return !!this.current;
  }

  /* Tambah ayat ke giliran. Kembalikan Promise yang selesai apabila ayat tamat. */
  say(av, text, opts = {}) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 600);
    if (!av || !clean) return Promise.resolve();
    return new Promise((resolve) => {
      this.queue.push({ av, text: clean, opts, resolve });
      this.emit();
      if (!this.current) this.next();
    });
  }

  next() {
    if (this.current) return; // sudah ada penutur: jangan bertindih
    const item = this.queue.shift();
    if (!item) { this.current = null; this.emit(); return; }
    this.current = item;
    this.emit();
    const { av, text } = item;
    const L = LABEL[av.role] || LABEL.penonton;
    const header = item.opts.header || {
      badge: L.badge,
      cls: L.cls,
      name: av.role === 'chief' ? '' : (av.username ? '@' + av.username : av.name),
    };
    let bubble = null;
    let t0 = 0;
    let usedBoundary = false;
    const est = this.voice.estimate(text) / ((item.opts.rate || this.voice.settings.rate || 1) / (this.voice.settings.rate || 1));

    const startVisuals = () => {
      if (bubble || this.current !== item) return;
      bubble = this.bubbles.show(av, header, text);
      t0 = performance.now();
      if (!av.overlays.has('talk')) av.overlay('talk', { loop: true, fade: 0.2 });
      item.ownsTalk = true;
      av.state = 'talk';
      item.tick = setInterval(() => {
        if (!usedBoundary && bubble) bubble.progressRatio((performance.now() - t0) / 1000 / est);
      }, 120);
    };

    item.handle = this.voice.speak(item.opts.spoken || text, {
      gender: item.opts.gender || genderOf(av),
      pitch: item.opts.pitch || (av.role === 'chief' ? 0.9 : 1),
      rate: item.opts.rate ?? null,
      voice: item.opts.voice || undefined,
      textOnly: !!item.opts.textOnly,
      onStart: () => startVisuals(),
      onBoundary: (ci) => {
        usedBoundary = true;
        if (bubble) bubble.progressChar(ci);
      },
      onEnd: () => this.finish(item),
    });
  }

  finish(item) {
    if (item.finished) return;
    item.finished = true;
    clearInterval(item.tick);
    const b = item.handle;
    item.handle = null;
    if (item.ownsTalk) {
      item.av.stopOverlay('talk', 0.4);
      if (item.av.state === 'talk') item.av.state = 'idle';
    }
    // Audio selesai: belon terus naik & pudar keluar (animasi 0.6 s)
    [...this.bubbles.items].filter((it) => it.av === item.av && !it.closing).forEach((it) => this.bubbles.close(it));
    item.resolve();
    if (this.current === item) {
      this.current = null;
      setTimeout(() => { if (!this.current) this.next(); }, 450); // jeda antara penutur: belon lama sempat hilang
    }
    void b;
  }

  skip() {
    if (this.current && this.current.handle) this.current.handle.stop();
  }

  /* STOP: hentikan suara semasa & kosongkan giliran */
  stopAll() {
    const pending = this.queue;
    this.queue = [];
    pending.forEach((q) => q.resolve());
    this.skip();
    this.voice.cancel();
    this.emit();
  }

  emit() {
    this.onState && this.onState({ current: this.current, queued: this.queue.length });
  }
}
