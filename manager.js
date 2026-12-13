/*
 * AvatarManager: cipta, letak & kawal semua avatar dalam mahkamah Fasa 1.
 * Animation controller umum: play(avatar, 'idle'|'walk'|'enter'|'sit'|'stand'|'talk'|'gesture'|'react'|'gavel').
 */
import * as THREE from 'three';
import { Builder } from '../builder.js';
import { UV } from '../materials.js';
import { swivelChair } from '../courtroom/kit.js';
import { buildClips, GAVEL_STRIKES } from './clips.js';
import { Avatar } from './controller.js';
import { chiefLook, guestLook, lawyerLook, civilianLook } from './appearance.js';
import { ViewerNames } from '../live/viewers.js';
import {
  SPOTS, CHIEF_CHAIR, GUEST_SEATS, LAWYER_SPOTS, JURY_SPOTS, GALLERY_SPOTS, ROUTES, testWalk, groundAt,
} from './places.js';

const GALLERY_COUNT = { low: 18, medium: 36, high: 54 };
const CROWD_STRIDE = { low: 3, medium: 2, high: 1 };

function radialTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class AvatarManager {
  constructor({ scene, renderer, court, materials, quality }) {
    this.scene = scene;
    this.renderer = renderer;
    this.court = court;
    this.quality = quality;
    this.clips = buildClips();
    this.matMain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.0, envMapIntensity: 0.6 });
    this.matCrowd = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.blobGeo = new THREE.PlaneGeometry(0.9, 0.9);
    this.blobMat = new THREE.MeshBasicMaterial({ map: radialTexture('rgba(0,0,0,0.55)', 'rgba(0,0,0,0)'), transparent: true, depthWrite: false });

    this.group = new THREE.Group();
    this.group.name = 'avatar';
    scene.add(this.group);

    this.avatars = [];
    this.main = [];
    this.crowd = [];
    this.lawyers = [];
    this.seq = 0;
    this.frame = 0;
    this.chief = null;
    this.guest = null;
    this.guests = []; // Fasa 4: beberapa hakim jemputan (tempat khas + Hakim I–IV)
    this.juryTaken = new Set();
    this.listeners = { add: [], remove: [], rename: [] };
    this.names = new ViewerNames(); // nama dummy sehingga TikTok LIVE disambungkan

    // Tukul hakim (objek Fasa 1) dikawal oleh AnimationMixer tersendiri
    this.gavelMixer = new THREE.AnimationMixer(court.gavel);
    this.gavelAction = this.gavelMixer.clipAction(this.clips.hammer);
    this.gavelAction.setLoop(THREE.LoopOnce, 1);
    this.timers = [];

    // Kesan gelang apabila tukul diketuk
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.08, 0.12, 32),
      new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
    );
    this.ring.rotation.x = -Math.PI / 2;
    court.gavel.updateMatrixWorld(true);
    court.gavel.getWorldPosition(this.ring.position);
    this.ring.position.y += 0.05;
    scene.add(this.ring);
    this.ringT = 1;

    // Penanda avatar terpilih
    this.marker = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.018, 6, 40),
      new THREE.MeshBasicMaterial({ color: 0xd9b062, transparent: true, opacity: 0.85, depthWrite: false })
    );
    this.marker.rotation.x = Math.PI / 2;
    this.marker.visible = false;
    scene.add(this.marker);
    this.selected = null;

    this.buildChiefChair(materials);
  }

  /* Prop tambahan Fasa 2: kerusi Ketua Hakim di belakang ruang berdiri */
  buildChiefChair(M) {
    const b = new Builder(M, UV, null);
    b.group(CHIEF_CHAIR.x, CHIEF_CHAIR.y, CHIEF_CHAIR.z, CHIEF_CHAIR.facing, () => {
      swivelChair(b, 'leatherRed', { back: 1.4, w: 0.76 });
      b.box('gold', 0.8, 0.05, 0.16, 0, 2.02, -0.32, { rx: -0.07 });
    });
    b.finalize(this.scene);
    this.renderer.shadowMap.needsUpdate = true;
  }

  /* ---------- Acara (untuk nama terapung & sambungan LIVE) ---------- */
  on(ev, fn) {
    this.listeners[ev].push(fn);
  }

  emit(ev, av) {
    this.listeners[ev].forEach((fn) => fn(av));
  }

  _name(username, role) {
    if (role === 'chief') return username || '';
    if (username) {
      this.names.take(username);
      return String(username).replace(/^@/, '').slice(0, 24);
    }
    return this.names.next();
  }

  setUsername(av, username) {
    if (!av) return;
    if (av.username) this.names.release(av.username);
    av.username = this._name(username, av.role);
    this.emit('rename', av);
    this.onChange && this.onChange();
  }

  /* ---------- Penciptaan ---------- */
  _add(opts) {
    const username = this._name(opts.username, opts.role);
    const av = new Avatar(this, { id: 'a' + ++this.seq, ...opts, username });
    this.group.add(av.root);
    this.avatars.push(av);
    (opts.crowd ? this.crowd : this.main).push(av);
    this.emit('add', av);
    this.onChange && this.onChange();
    return av;
  }

  remove(av) {
    if (!this.avatars.includes(av)) return;
    this.emit('remove', av);
    if (av.username) this.names.release(av.username);
    av.dispose();
    for (const list of [this.avatars, this.main, this.crowd, this.lawyers]) {
      const i = list.indexOf(av);
      if (i >= 0) list.splice(i, 1);
    }
    if (av === this.chief) this.chief = null;
    if (av === this.guest) this.guest = null;
    const gi = this.guests.indexOf(av);
    if (gi >= 0) this.guests.splice(gi, 1);
    if (av.juryIndex !== undefined) this.juryTaken.delete(av.juryIndex);
    if (this.selected === av) this.select(null);
    this.onChange && this.onChange();
  }

  async _enter(av, route, finalYaw) {
    const [sx, sz] = route[0];
    av.placeAt(sx, groundAt(sx, sz), sz, Math.atan2(route[1][0] - sx, route[1][1] - sz));
    av.state = 'enter';
    await av.walkTo(route.slice(1), 1.35);
    if (finalYaw !== undefined) await av.turnTo(finalYaw);
  }

  spawnChief({ walk = true } = {}) {
    if (this.chief) this.remove(this.chief);
    const av = this._add({ name: 'Ketua Hakim', role: 'chief', look: chiefLook() });
    this.chief = av;
    const s = SPOTS.chiefStand;
    if (walk) {
      av.enqueue(async () => {
        await this._enter(av, ROUTES.chief, s.facing);
        av.idleBase();
      });
    } else {
      av.placeAt(s.x, s.y, s.z, s.facing);
      av.idleBase(0, true);
    }
    return av;
  }

  spawnGuest({ walk = true, seatIndex = 0, female, username, multi = false } = {}) {
    let seat;
    if (multi) {
      // Fasa 4: kerusi kosong pertama (tempat khas, kemudian Hakim I–IV); jika penuh, ganti yang paling lama
      seat = GUEST_SEATS.find((st) => !this.guests.some((g) => g.home === st));
      if (!seat) {
        const old = this.guests.find((g) => !g.live) || this.guests[0];
        seat = old.home;
        this.remove(old);
      }
    } else {
      if (this.guest) this.remove(this.guest);
      seat = GUEST_SEATS[seatIndex] || GUEST_SEATS[0];
      const taken = this.guests.find((g) => g.home === seat);
      if (taken) this.remove(taken);
    }
    const fem = female ?? Math.random() < 0.4;
    const av = this._add({ name: 'Hakim Jemputan', role: 'guest', look: guestLook(fem), username });
    this.guest = av;
    this.guests.push(av);
    av.home = seat;
    if (walk) {
      av.enqueue(async () => {
        await this._enter(av, ROUTES.guest(seat));
        await av.sitOn(seat);
        av.overlay('nod');
      });
    } else this._seatNow(av, seat);
    return av;
  }

  spawnLawyer({ walk = true, female = false, username } = {}) {
    // Isi kerusi kosong; jika penuh, ganti peguam paling lama
    const onSide = (side) => this.lawyers.filter((l) => l.home.side === side).length;
    let spot = LAWYER_SPOTS
      .filter((s) => !this.lawyers.some((l) => l.home === s))
      .sort((a, b) => onSide(a.side) - onSide(b.side))[0];
    if (!spot) {
      const old = this.lawyers.find((l) => !l.live) || this.lawyers[0];
      spot = old.home;
      this.remove(old);
    }
    const n = this.lawyers.length + 1;
    const av = this._add({ name: `Peguam ${female ? 'P' : 'L'}${n} (${spot.side === 'pendakwa' ? 'Pendakwa' : 'Pembela'})`, role: 'lawyer', look: lawyerLook(female, this.seq + n), username });
    av.home = spot;
    this.lawyers.push(av);
    if (walk) {
      av.enqueue(async () => {
        await this._enter(av, ROUTES.lawyer(spot));
        await av.sitOn(spot);
      });
    } else this._seatNow(av, spot);
    return av;
  }

  _seatNow(av, seat, randomStart = true) {
    av.placeAt(seat.x, seat.y + seat.lift, seat.z, seat.facing);
    av.follow = false;
    av.posture = 'sit';
    av.seat = seat;
    if (av.blob) av.blob.visible = false;
    av.idleBase(0, randomStart);
  }

  spawnJuror({ pop = true, username } = {}) {
    const free = JURY_SPOTS.map((_, i) => i).filter((i) => !this.juryTaken.has(i));
    if (!free.length) return null;
    const idx = free[Math.floor(Math.random() * free.length)];
    this.juryTaken.add(idx);
    const av = this._add({ name: 'Juri ' + (idx + 1), role: 'juror', look: civilianLook(idx + 101 + this.seq * 13), crowd: true, username });
    av.juryIndex = idx;
    this._seatNow(av, JURY_SPOTS[idx]);
    if (pop) {
      av.root.scale.setScalar(0.01);
      av.tween(0.45, (p) => av.root.scale.setScalar(0.01 + 0.99 * (1 - (1 - p) ** 3)));
      av.overlay('raise', { timeScale: 1.2 });
    }
    return av;
  }

  fillJury(count = Infinity) {
    let n = 0;
    while (n < count && this.spawnJuror({ pop: false })) n++;
  }

  populateGallery(n) {
    const current = this.crowd.filter((a) => a.role === 'penonton');
    if (current.length > n) {
      current.slice(n).forEach((a) => this.remove(a));
      return;
    }
    while (current.length < n) {
      const av = this.spawnSpectator({ pop: false });
      if (!av) break;
      current.push(av);
    }
  }

  /* Penonton di galeri: utamakan baris hadapan (lebih kelihatan dalam kamera) */
  spawnSpectator({ pop = true, username } = {}) {
    const used = new Set(this.crowd.filter((a) => a.role === 'penonton').map((a) => a.galleryIndex));
    const free = GALLERY_SPOTS.map((s, i) => i).filter((i) => !used.has(i));
    if (!free.length) return null;
    // Fasa 8: kerusi yang kelihatan dalam bingkai kamera semasa didahulukan
    // (baris hadapan galeri lebih lebar daripada bingkai 9:16, jadi kerusi hujung terpotong)
    const vis = this.seatVisible ? (i) => (this.seatVisible(GALLERY_SPOTS[i]) ? 0 : 1) : () => 0;
    const score = new Map(free.map((i) => [i, vis(i) * 100 + GALLERY_SPOTS[i].z + (Math.random() - 0.5) * 1.5]));
    free.sort((a, b) => score.get(a) - score.get(b));
    const i = free[0];
    const av = this._add({ name: 'Penonton ' + (i + 1), role: 'penonton', look: civilianLook(i + 500 + this.seq * 7), crowd: true, username });
    av.galleryIndex = i;
    this._seatNow(av, GALLERY_SPOTS[i]);
    if (pop) {
      av.root.scale.setScalar(0.01);
      av.tween(0.45, (p) => av.root.scale.setScalar(0.01 + 0.99 * (1 - (1 - p) ** 3)));
    }
    return av;
  }

  /* Viewer masuk LIVE: juri jika ada kerusi kosong, jika tidak ke galeri */
  viewerJoin(username) {
    return this.spawnJuror({ username }) || this.spawnSpectator({ username });
  }

  /* Viewer keluar: avatar mengecil & hilang bersama namanya */
  viewerLeave(av) {
    const target = av || this.crowd[Math.floor(Math.random() * this.crowd.length)];
    if (!target || target.leaving) return;
    target.leaving = true;
    target.tween(0.35, (p) => target.root.scale.setScalar(Math.max(0.01, 1 - p))).then(() => this.remove(target));
  }

  /* ---------- Animation controller ---------- */
  play(av, state, opt = {}) {
    if (!av) return;
    switch (state) {
      case 'idle':
        this.stop(av);
        break;
      case 'walk':
        av.enqueue(async () => {
          const wasSeat = av.posture === 'sit' ? av.seat : null;
          if (wasSeat) await av.standFrom();
          await av.walkTo(testWalk(av.role, av), 1.2);
          if (wasSeat) await av.sitOn(wasSeat);
          else if (av.role === 'chief') await av.turnTo(SPOTS.chiefStand.facing);
        });
        break;
      case 'enter':
        av.enqueue(async () => {
          av.posture = 'stand';
          av.blob && (av.blob.visible = true);
          if (av.role === 'chief') {
            await this._enter(av, ROUTES.chief, SPOTS.chiefStand.facing);
            av.idleBase();
          } else if (av.role === 'guest') {
            await this._enter(av, ROUTES.guest(av.home));
            await av.sitOn(av.home);
          } else if (av.role === 'lawyer') {
            await this._enter(av, ROUTES.lawyer(av.home));
            await av.sitOn(av.home);
          } else {
            av.root.scale.setScalar(0.01);
            await av.tween(0.45, (p) => av.root.scale.setScalar(0.01 + 0.99 * p));
          }
        });
        break;
      case 'sit':
        av.enqueue(async () => {
          if (av.posture === 'sit') return;
          const seat = av.role === 'chief' ? CHIEF_CHAIR : (av.home || av.seat);
          if (!seat) return;
          const [ax, az] = seat.approach;
          await av.walkTo([[ax, az]], 0.9);
          await av.sitOn(seat);
        });
        break;
      case 'stand':
        av.enqueue(async () => {
          if (av.posture !== 'sit') return;
          await av.standFrom();
          if (av.role === 'chief') {
            const s = SPOTS.chiefStand;
            await av.walkTo([[s.x, s.z]], 0.8);
            await av.turnTo(s.facing);
          } else if (av.role === 'lawyer') {
            await av.turnTo(av.home.facing + Math.sign(av.home.x) * 0.5);
          }
        });
        break;
      case 'talk':
        if (av.overlays.has('talk')) { av.stopOverlay('talk'); av.state = 'idle'; } else { av.overlay('talk', { loop: true }); av.state = 'talk'; }
        break;
      case 'gesture': {
        const g = opt.type || (av.role === 'chief' ? 'silence' : 'raise');
        av.overlay(g);
        av.state = 'gesture';
        this._backToIdle(av, this.clips.add[g].duration);
        break;
      }
      case 'react': {
        const r = opt.type || ['nod', 'clap', 'shock', 'shake'][Math.floor(Math.random() * 4)];
        av.overlay(r);
        av.state = 'react';
        this._backToIdle(av, this.clips.add[r].duration);
        break;
      }
      case 'gavel':
        this.gavel();
        break;
      case 'argue':
        av.enqueue(async () => {
          if (av.posture === 'sit') await av.standFrom();
          await av.turnTo(av.home.facing + Math.sign(av.home.x) * 0.5);
          av.overlay('talk', { loop: true });
          av.state = 'talk';
          await av.wait(2.2);
          av.overlay('point');
          await av.wait(3.6);
          av.stopOverlay('talk');
          await av.wait(0.4);
          await av.sitOn(av.home);
        });
        break;
      default:
        break;
    }
  }

  _backToIdle(av, D) {
    av.wait(D).then(() => { if (av.state === 'gesture' || av.state === 'react') av.state = av.overlays.has('talk') ? 'talk' : 'idle'; });
  }

  stop(av) {
    for (const k of [...av.overlays.keys()]) av.stopOverlay(k, 0.3);
    if (!av.path && av.tweens.length === 0) av.idleBase(0.4);
    av.state = av.path ? av.state : 'idle';
    av.paused = false;
    av.mixer.timeScale = 1;
  }

  togglePause(av) {
    av.paused = !av.paused;
    return av.paused;
  }

  /* Ketua Hakim mengetuk tukul tiga kali */
  gavel() {
    const av = this.chief;
    if (!av) return false;
    av.enqueue(async () => {
      if (av.posture === 'sit') {
        await av.standFrom();
        const s = SPOTS.chiefStand;
        await av.walkTo([[s.x, s.z]], 0.8);
        await av.turnTo(s.facing);
      }
      av.state = 'gavel';
      av.overlay('gavel', { fade: 0.15 });
      this.gavelAction.reset().play();
      for (const t of GAVEL_STRIKES) this.timers.push({ t, fn: () => this.knock() });
      await av.wait(this.clips.add.gavel.duration);
      av.state = 'idle';
    });
    return true;
  }

  knock() {
    this.ringT = 0;
    playKnock();
  }

  /* ---------- Orang ramai ---------- */
  crowdAct(group, kind) {
    const list = this.crowd.filter((a) => (group === 'jury' ? a.role === 'juror' : group === 'gallery' ? a.role === 'penonton' : true));
    for (const av of list) {
      const delay = Math.random() * 0.9;
      let type = kind;
      if (kind === 'raise' && Math.random() < 0.25) continue; // tidak semua mengangkat tangan
      if (kind === 'react') type = ['nod', 'clap', 'clap', 'shock', 'shake', 'look'][Math.floor(Math.random() * 6)];
      setTimeout(() => {
        if (!this.avatars.includes(av)) return;
        av.overlay(type, { timeScale: 0.85 + Math.random() * 0.3, weight: 0.75 + Math.random() * 0.25 });
        av.state = kind === 'raise' ? 'gesture' : 'react';
        this._backToIdle(av, this.clips.add[type].duration);
      }, delay * 1000);
    }
  }

  /* ---------- Lain-lain ---------- */
  select(av) {
    this.selected = av;
    this.marker.visible = !!av;
  }

  setQuality(qName) {
    this.quality = qName;
    this.populateGallery(GALLERY_COUNT[qName] ?? 36);
  }

  reset() {
    [...this.main].forEach((a) => this.remove(a));
    this.lawyers.length = 0;
  }

  update(dt) {
    this.frame++;
    for (const av of this.main) av.update(dt);
    const stride = CROWD_STRIDE[this.quality] || 2;
    for (let i = 0; i < this.crowd.length; i++) {
      const av = this.crowd[i];
      av.acc += dt;
      if ((i + this.frame) % stride === 0) {
        av.update(av.acc);
        av.acc = 0;
      }
    }
    this.gavelMixer.update(dt);
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const tm = this.timers[i];
      tm.t -= dt;
      if (tm.t <= 0) { this.timers.splice(i, 1); tm.fn(); }
    }
    if (this.ringT < 1) {
      this.ringT = Math.min(1, this.ringT + dt * 2.2);
      this.ring.scale.setScalar(1 + this.ringT * 3);
      this.ring.material.opacity = 0.8 * (1 - this.ringT);
    }
    if (this.selected) {
      const p = this.selected.root.position;
      this.marker.position.set(p.x, (this.selected.posture === 'sit' ? this.selected.seat.y : p.y) + 0.03, p.z);
    }
  }
}

/* Bunyi "tok" tukul hakim, dijana dengan Web Audio (tiada fail audio) */
let audioCtx = null;
export function unlockAudio() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch { audioCtx = null; }
}
function playKnock() {
  if (!audioCtx) return;
  const t = audioCtx.currentTime;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(210, t);
  o.frequency.exponentialRampToValueAtTime(90, t + 0.12);
  g.gain.setValueAtTime(0.9, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
  o.connect(g).connect(audioCtx.destination);
  o.start(t);
  o.stop(t + 0.2);
  const len = Math.floor(audioCtx.sampleRate * 0.05);
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const n = audioCtx.createBufferSource();
  const ng = audioCtx.createGain();
  ng.gain.value = 0.5;
  n.buffer = buf;
  n.connect(ng).connect(audioCtx.destination);
  n.start(t);
}
