/*
 * AvatarController: satu avatar = satu AnimationMixer.
 * Lapisan asas (idle / walk / duduk) + lapisan additive (talk, gesture, react, gavel).
 * Pergerakan (berjalan, berpusing, duduk, bangun) dijalankan sebagai baris gilir
 * supaya arahan tidak bertindih.
 */
import * as THREE from 'three';
import { buildAvatar } from './rig.js';
import { groundAt } from './places.js';

const TAU = Math.PI * 2;
const angDiff = (a, b) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};
const ease = (p) => p * p * (3 - 2 * p);

export class Avatar {
  constructor(mgr, { id, name, role, look, crowd = false, username = '' }) {
    this.mgr = mgr;
    this.id = id;
    this.name = name;
    this.role = role;
    this.crowd = crowd;
    const built = buildAvatar(look, { detail: crowd ? 'low' : 'high', material: crowd ? mgr.matCrowd : mgr.matMain });
    this.root = built.group;
    this.root.name = 'avatar:' + id;
    this.mesh = built.mesh;
    this.headBone = built.bones.head; // titik sauh nama terapung
    this.look = look;
    this.username = username;
    this.mixer = new THREE.AnimationMixer(this.root);
    this.ts = 0.88 + Math.random() * 0.24; // tempo peribadi: elak semua bergerak serentak

    this.state = 'idle';
    this.posture = 'stand';
    this.seat = null;
    this.base = null;
    this.overlays = new Map();
    this.tweens = [];
    this.path = null;
    this.yawTarget = null;
    this.follow = true;
    this.queue = Promise.resolve();
    this.acc = 0;
    this.microIn = 4 + Math.random() * 14;
    this.paused = false;

    if (!crowd) {
      this.blob = new THREE.Mesh(mgr.blobGeo, mgr.blobMat);
      this.blob.rotation.x = -Math.PI / 2;
      this.blob.position.y = 0.012;
      this.blob.renderOrder = 1;
      this.root.add(this.blob);
    }
  }

  /* ---------- Lapisan asas ---------- */
  playBase(name, fade = 0.35, { randomStart = false, timeScale = 1, once = false } = {}) {
    const clip = this.mgr.clips.base[name];
    const a = this.mixer.clipAction(clip);
    if (this.base === a && a.isRunning()) {
      a.setEffectiveTimeScale(timeScale * (once ? 1 : this.ts));
      return a;
    }
    a.reset();
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
    a.clampWhenFinished = once;
    a.setEffectiveTimeScale(timeScale * (once ? 1 : this.ts));
    a.setEffectiveWeight(1);
    if (randomStart) a.time = Math.random() * clip.duration;
    a.play();
    if (this.base && this.base !== a && fade > 0) this.base.crossFadeTo(a, fade, false);
    else if (this.base && this.base !== a) this.base.stop();
    this.base = a;
    return a;
  }

  idleBase(fade = 0.4, randomStart = false) {
    if (this.posture === 'sit') {
      const v = this.sitVariant ?? Math.floor(Math.random() * 3);
      this.sitVariant = v;
      return this.playBase('idleSit' + v, fade, { randomStart });
    }
    return this.playBase(Math.random() < 0.7 ? 'idleStand' : 'idleStand2', fade, { randomStart });
  }

  /* ---------- Lapisan additive ---------- */
  overlay(name, { loop = false, fade = 0.25, timeScale = 1, weight = 1 } = {}) {
    const clip = this.mgr.clips.add[name];
    const a = this.mixer.clipAction(clip);
    a.reset();
    a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    a.clampWhenFinished = false;
    a.setEffectiveTimeScale(timeScale);
    a.setEffectiveWeight(weight);
    a.fadeIn(fade);
    a.play();
    this.overlays.set(name, a);
    return a;
  }

  stopOverlay(name, fade = 0.35) {
    const a = this.overlays.get(name);
    if (a) {
      a.fadeOut(fade);
      this.overlays.delete(name);
    }
  }

  isOverlayActive() {
    for (const [k, a] of this.overlays) {
      if (a.isRunning()) return true;
      this.overlays.delete(k);
    }
    return false;
  }

  /* ---------- Masa & tween ---------- */
  tween(D, apply) {
    return new Promise((resolve) => this.tweens.push({ t: 0, D: Math.max(0.001, D), apply, resolve }));
  }

  wait(sec) {
    return this.tween(sec, null);
  }

  enqueue(fn) {
    const run = this.queue.then(() => fn()).catch((e) => console.warn('[avatar]', e));
    this.queue = run;
    return run;
  }

  /* ---------- Primitif pergerakan ---------- */
  placeAt(x, y, z, yaw) {
    this.root.position.set(x, y, z);
    this.root.rotation.y = yaw;
    this.yawTarget = null;
  }

  walkTo(points, speed = 1.3) {
    if (!points.length) return Promise.resolve();
    this.state = 'walk';
    this.follow = true;
    this.playBase('walk', 0.3, { timeScale: speed / this.mgr.clips.walkStride / this.ts });
    return new Promise((resolve) => {
      this.path = { pts: points.map(([x, z]) => new THREE.Vector3(x, 0, z)), i: 0, speed, resolve };
    });
  }

  turnTo(yaw, D = 0.45) {
    this.yawTarget = null;
    const from = ((this.root.rotation.y % TAU) + TAU) % TAU;
    this.root.rotation.y = from;
    const d = angDiff(from, yaw);
    if (Math.abs(d) < 0.02) return Promise.resolve();
    return this.tween(D, (p) => { this.root.rotation.y = from + d * ease(p); });
  }

  async sitOn(seat) {
    this.state = 'sit';
    const from = this.root.position.clone();
    const to = new THREE.Vector3(seat.x, seat.y + seat.lift, seat.z);
    await this.turnTo(seat.facing, 0.35);
    this.follow = false;
    const D = this.mgr.clips.base.sitDown.duration;
    this.playBase('sitDown', 0.2, { once: true });
    this.blob && (this.blob.visible = false);
    await this.tween(D, (p) => this.root.position.lerpVectors(from, to, ease(p)));
    this.posture = 'sit';
    this.seat = seat;
    this.sitVariant = Math.floor(Math.random() * 3);
    this.idleBase(0.3);
    this.state = 'idle';
  }

  async standFrom() {
    if (this.posture !== 'sit') return;
    this.state = 'stand';
    const seat = this.seat;
    const from = this.root.position.clone();
    const ap = seat && seat.approach ? seat.approach : [from.x, from.z];
    const to = new THREE.Vector3(ap[0], groundAt(ap[0], ap[1]), ap[1]);
    const D = this.mgr.clips.base.standUp.duration;
    this.playBase('standUp', 0.2, { once: true });
    await this.tween(D, (p) => this.root.position.lerpVectors(from, to, ease(p)));
    this.posture = 'stand';
    this.follow = true;
    this.blob && (this.blob.visible = true);
    this.idleBase(0.3);
    this.state = 'idle';
  }

  /* ---------- Gelung ---------- */
  update(dt) {
    if (this.paused) return;
    this.mixer.update(dt);

    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i];
      tw.t += dt;
      const p = Math.min(1, tw.t / tw.D);
      if (tw.apply) tw.apply(p);
      if (p >= 1) {
        this.tweens.splice(i, 1);
        tw.resolve();
      }
    }

    const pos = this.root.position;
    if (this.path) {
      const P = this.path;
      let step = P.speed * dt;
      while (step > 0 && P.i < P.pts.length) {
        const tgt = P.pts[P.i];
        const dx = tgt.x - pos.x, dz = tgt.z - pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.05) this.yawTarget = Math.atan2(dx, dz);
        if (dist <= step) {
          pos.x = tgt.x; pos.z = tgt.z;
          step -= dist;
          P.i++;
        } else {
          pos.x += (dx / dist) * step;
          pos.z += (dz / dist) * step;
          step = 0;
        }
      }
      if (P.i >= P.pts.length) {
        this.path = null;
        this.yawTarget = null;
        this.playBase(this.posture === 'sit' ? 'idleSit0' : 'idleStand', 0.3);
        this.state = 'idle';
        P.resolve();
      }
    }

    if (this.yawTarget !== null) {
      const d = angDiff(this.root.rotation.y, this.yawTarget);
      const r = Math.min(1, dt * 9);
      this.root.rotation.y += d * r;
      if (Math.abs(d) < 0.01) this.yawTarget = null;
    }

    if (this.follow) {
      const g = groundAt(pos.x, pos.z);
      pos.y += (g - pos.y) * Math.min(1, dt * 14);
    }

    // Gerak kecil rawak supaya orang ramai tidak kaku & tidak serentak
    if (this.state === 'idle' && !this.path) {
      this.microIn -= dt;
      if (this.microIn <= 0) {
        this.microIn = (this.crowd ? 7 : 9) + Math.random() * 16;
        if (!this.isOverlayActive()) {
          const opts = this.crowd ? ['look', 'look', 'lean', 'scratch', 'nod'] : ['look', 'nod', 'lean'];
          const k = opts[Math.floor(Math.random() * opts.length)];
          this.overlay(k, { timeScale: 0.85 + Math.random() * 0.3, weight: 0.6 + Math.random() * 0.4 });
        }
      }
    }
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.mesh.geometry.dispose();
    this.mesh.skeleton.dispose();
    this.root.removeFromParent();
  }
}
