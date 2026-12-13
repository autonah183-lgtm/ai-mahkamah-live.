/*
 * Enjin suara: Browser SpeechSynthesis (percuma, tiada API key).
 * - Mencari suara Bahasa Melayu (ms-MY / ms), kemudian Indonesia (id-ID) sebagai sandaran.
 * - Pilihan suara lelaki: guna suara lelaki jika ada; jika tiada, nada direndahkan.
 * - Jika pelayar tiada SpeechSynthesis, teks tetap dipaparkan mengikut anggaran masa.
 * ElevenLabs atau TTS lain boleh ditambah kelak dengan antara muka speak() yang sama.
 */

// Hanya petunjuk yang jelas dalam nama suara (cth. Microsoft Osman = lelaki Melayu,
// Yasmin = wanita Melayu). Kod suara Google tidak diteka, supaya tidak mendakwa
// suara lelaki wujud jika peranti tidak menyatakannya.
const MALE_HINTS = /(\bmale\b|lelaki|osman|rizwan|ardi|guy|david|mark|james|george)/i;
const FEMALE_HINTS = /(female|perempuan|wanita|yasmin|damayanti|gadis|zira|susan|hazel|samantha)/i;
const STORE = 'ai-mahkamah-live:suara';

export class VoiceEngine {
  constructor() {
    this.synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
    this.voices = [];
    this.settings = { volume: 1, rate: 1, voiceURI: 'auto', forceMale: false };
    try { Object.assign(this.settings, JSON.parse(localStorage.getItem(STORE) || '{}')); } catch { /* tiada storan */ }
    this.listeners = [];
    if (this.synth) {
      this.loadVoices();
      this.synth.addEventListener?.('voiceschanged', () => this.loadVoices());
      if ('onvoiceschanged' in this.synth && !this.synth.addEventListener) this.synth.onvoiceschanged = () => this.loadVoices();
      // Sesetengah pelayar Android lambat memuatkan senarai suara
      setTimeout(() => this.loadVoices(), 800);
      setTimeout(() => this.loadVoices(), 2500);
    }
  }

  get supported() {
    return !!this.synth;
  }

  save(patch) {
    Object.assign(this.settings, patch);
    try { localStorage.setItem(STORE, JSON.stringify(this.settings)); } catch { /* tiada storan */ }
  }

  onVoices(fn) {
    this.listeners.push(fn);
  }

  loadVoices() {
    if (!this.synth) return;
    const list = this.synth.getVoices() || [];
    if (!list.length && this.voices.length) return;
    const rank = (v) => {
      const l = (v.lang || '').toLowerCase().replace('_', '-');
      if (l.startsWith('ms')) return 0;
      if (/malay|melayu/i.test(v.name)) return 0;
      if (l.startsWith('id')) return 1;
      return 2;
    };
    this.voices = [...list].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
    this.listeners.forEach((fn) => fn(this.voices));
  }

  malayVoices() {
    return this.voices.filter((v) => /^ms/i.test(v.lang) || /malay|melayu/i.test(v.name));
  }

  /* Pilih suara untuk watak: gender 'm' | 'f' */
  pick(gender) {
    if (!this.voices.length) return { voice: null, pitchMul: gender === 'm' ? 0.8 : 1.1 };
    const wantMale = gender === 'm' || this.settings.forceMale;
    if (this.settings.voiceURI && this.settings.voiceURI !== 'auto') {
      const v = this.voices.find((x) => x.voiceURI === this.settings.voiceURI);
      if (v) return { voice: v, pitchMul: this.pitchFor(v, wantMale) };
    }
    const ms = this.malayVoices();
    const pool = ms.length ? ms : this.voices.filter((v) => /^id/i.test(v.lang));
    const base = pool.length ? pool : this.voices.filter((v) => v.default).concat(this.voices);
    const byGender = base.find((v) => (wantMale ? MALE_HINTS : FEMALE_HINTS).test(v.name + ' ' + v.voiceURI));
    const v = byGender || base[0];
    return { voice: v, pitchMul: this.pitchFor(v, wantMale) };
  }

  pitchFor(v, wantMale) {
    const id = v ? v.name + ' ' + v.voiceURI : '';
    if (wantMale) return MALE_HINTS.test(id) ? 1 : 0.8; // tiada suara lelaki: rendahkan nada
    return FEMALE_HINTS.test(id) ? 1 : 1.08;
  }

  /*
   * Profil suara Ketua Hakim (Fasa 3A): lelaki dewasa, rendah, perlahan, serius.
   * Jujur tentang apa yang peranti sediakan: pelayar TIDAK memberitahu jantina
   * suara, jadi "lelaki" hanya disahkan jika nama suara jelas menyatakannya.
   */
  chiefProfile() {
    const all = this.voices;
    const ms = this.malayVoices();
    const msMY = ms.filter((v) => /^ms[-_]my/i.test(v.lang));
    const prefer = msMY.length ? msMY : ms;
    let voice = null;
    if (this.settings.voiceURI && this.settings.voiceURI !== 'auto') {
      const chosen = all.find((v) => v.voiceURI === this.settings.voiceURI);
      if (chosen && ms.includes(chosen)) voice = chosen;
    }
    if (!voice) voice = prefer.find((v) => MALE_HINTS.test(v.name + ' ' + v.voiceURI)) || prefer[0] || null;
    const id = voice ? voice.name + ' ' + voice.voiceURI : '';
    const male = !voice ? 'tiada' : MALE_HINTS.test(id) ? 'ya' : FEMALE_HINTS.test(id) ? 'tidak' : 'tidak-diketahui';
    return {
      voice,
      malay: !!voice,
      male,
      // Suara lelaki sebenar: rendahkan sedikit sahaja. Selain itu: rendahkan lebih banyak.
      pitch: male === 'ya' ? 0.85 : 0.7,
      rate: 0.85 * (this.settings.rate || 1),
      total: all.length,
      malayCount: ms.length,
    };
  }

  /* Anggaran tempoh bacaan (untuk sandaran & pengawas) */
  estimate(text, rate = null) {
    const words = text.trim().split(/\s+/).length;
    return Math.max(rate && rate > 2 ? 0.4 : 1.2, (words * 0.42) / (rate || this.settings.rate || 1));
  }

  /*
   * Ucap teks. Panggilan balik: onStart(), onBoundary(charIndex), onEnd().
   * Kembalikan { stop() }.
   */
  speak(text, { gender = 'm', pitch = 1, rate = null, voice: forcedVoice, textOnly = false, onStart, onBoundary, onEnd } = {}) {
    let done = false;
    let watchdog = null;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(watchdog);
      onEnd && onEnd();
    };

    if (!this.synth || textOnly) {
      // Tiada suara (atau suara sesuai belum tersedia): paparkan teks sahaja mengikut anggaran masa
      this.cancel();
      onStart && onStart(false);
      watchdog = setTimeout(finish, this.estimate(text, rate) * 1000);
      return { stop: finish, voiced: false };
    }

    // Pecahkan ayat panjang (Chrome boleh terhenti selepas ~15 s satu ucapan)
    const chunks = (text.match(/[^.!?؟]+[.!?؟]*\s*/g) || [text]).reduce((acc, c) => {
      const last = acc[acc.length - 1];
      if (last && (last + c).length < 160) acc[acc.length - 1] = last + c;
      else acc.push(c);
      return acc;
    }, []);
    const { voice, pitchMul } = forcedVoice ? { voice: forcedVoice, pitchMul: 1 } : this.pick(gender);
    let offset = 0;
    let started = false;

    const armWatchdog = (chunk) => {
      clearTimeout(watchdog);
      watchdog = setTimeout(() => { this.synth.cancel(); finish(); }, (this.estimate(chunk) * 2.2 + 4) * 1000);
    };

    const sayChunk = (i) => {
      if (done) return;
      if (i >= chunks.length) { finish(); return; }
      const chunk = chunks[i];
      const u = new SpeechSynthesisUtterance(chunk);
      if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'ms-MY';
      u.volume = this.settings.volume;
      u.rate = rate ?? this.settings.rate;
      u.pitch = Math.max(0.1, Math.min(2, pitch * pitchMul));
      const base = offset;
      u.onstart = () => {
        if (!started) { started = true; onStart && onStart(true); }
        armWatchdog(chunk);
      };
      u.onboundary = (e) => { if (onBoundary && typeof e.charIndex === 'number') onBoundary(base + e.charIndex); };
      u.onend = () => { offset += chunk.length; sayChunk(i + 1); };
      u.onerror = (e) => {
        if (e.error === 'interrupted' || e.error === 'canceled') { finish(); return; }
        console.warn('[suara]', e.error);
        offset += chunk.length;
        sayChunk(i + 1);
      };
      this.synth.speak(u);
      // Jika onstart tidak pernah dipanggil (pelayar disekat), teruskan dengan teks sahaja
      if (!started) armWatchdog(chunk);
    };

    // Hentikan suara lama dahulu. Chrome kadang-kadang mengabaikan ucapan yang
    // dihantar serta-merta selepas cancel(), jadi beri jeda pendek jika ia sedang bercakap.
    const wasBusy = this.synth.speaking || this.synth.pending;
    this.synth.cancel();
    if (this.synth.paused) this.synth.resume();
    if (wasBusy) setTimeout(() => sayChunk(0), 150);
    else sayChunk(0);
    // Pengawas permulaan: sesetengah peranti tidak memancarkan onstart
    setTimeout(() => { if (!started && !done) { started = true; onStart && onStart(false); } }, 2500);
    return {
      voiced: true,
      stop: () => { this.synth.cancel(); finish(); },
    };
  }

  cancel() {
    if (this.synth) this.synth.cancel();
  }
}
