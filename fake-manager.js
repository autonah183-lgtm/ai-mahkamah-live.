/*
 * Pengurus avatar TIRUAN untuk ujian Node.js (tanpa Three.js / pelayar).
 * Meniru peraturan kerusi AvatarManager sebenar: kapasiti, kerusi kosong dahulu,
 * kemudian ganti avatar bukan-LIVE.
 */
import { JURY_SPOTS, GALLERY_SPOTS, LAWYER_SPOTS, GUEST_SEATS } from '../js/avatars/places.js';

let seq = 0;
function makeAvatar(role, username, home) {
  const scale = { v: 1, setScalar(s) { this.v = s; } };
  return {
    id: 'f' + ++seq, role, username, home, live: false, leaving: false, crowd: role === 'juror' || role === 'penonton',
    root: { scale, position: { x: 0, y: 0, z: 0, clone() { return { ...this }; } } },
    tween(D, fn) { return new Promise((r) => setTimeout(() => { if (fn) fn(1); r(); }, Math.min(50, D * 100))); },
    overlay() {},
    enqueue(fn) { return Promise.resolve().then(fn); },
  };
}

export class FakeManager {
  constructor() {
    this.avatars = []; this.crowd = []; this.lawyers = []; this.guests = []; this.main = [];
    this.juryTaken = new Set(); this.galleryTaken = new Set();
    this.h = { add: [], remove: [], rename: [] };
  }

  on(ev, fn) { this.h[ev].push(fn); }

  add(av) { this.avatars.push(av); (av.crowd ? this.crowd : this.main).push(av); this.h.add.forEach((f) => f(av)); return av; }

  remove(av) {
    if (!this.avatars.includes(av)) return;
    this.h.remove.forEach((f) => f(av));
    for (const l of [this.avatars, this.crowd, this.lawyers, this.guests, this.main]) { const i = l.indexOf(av); if (i >= 0) l.splice(i, 1); }
    if (av.juryIndex !== undefined) this.juryTaken.delete(av.juryIndex);
    if (av.galleryIndex !== undefined) this.galleryTaken.delete(av.galleryIndex);
  }

  spawnJuror({ username } = {}) {
    const i = JURY_SPOTS.findIndex((_, k) => !this.juryTaken.has(k));
    if (i < 0) return null;
    this.juryTaken.add(i);
    const av = makeAvatar('juror', username || 'dummy_juri_' + i, JURY_SPOTS[i]);
    av.juryIndex = i;
    return this.add(av);
  }

  spawnSpectator({ username } = {}) {
    const i = GALLERY_SPOTS.findIndex((_, k) => !this.galleryTaken.has(k));
    if (i < 0) return null;
    this.galleryTaken.add(i);
    const av = makeAvatar('penonton', username || 'dummy_galeri_' + i, GALLERY_SPOTS[i]);
    av.galleryIndex = i;
    return this.add(av);
  }

  spawnLawyer({ username } = {}) {
    let spot = LAWYER_SPOTS.find((s) => !this.lawyers.some((l) => l.home === s));
    if (!spot) { const old = this.lawyers.find((l) => !l.live) || this.lawyers[0]; spot = old.home; this.remove(old); }
    const av = makeAvatar('lawyer', username || 'dummy_peguam', spot);
    this.lawyers.push(av);
    return this.add(av);
  }

  spawnGuest({ username } = {}) {
    let seat = GUEST_SEATS.find((st) => !this.guests.some((g) => g.home === st));
    if (!seat) { const old = this.guests.find((g) => !g.live) || this.guests[0]; seat = old.home; this.remove(old); }
    const av = makeAvatar('guest', username || 'dummy_hakim', seat);
    this.guests.push(av);
    return this.add(av);
  }
}
