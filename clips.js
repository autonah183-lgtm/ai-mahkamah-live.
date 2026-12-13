/*
 * Perpustakaan animasi: AnimationClip dijana secara prosedural (disampel 20 fps)
 * dan DIKONGSI oleh semua avatar.
 *  - Klip asas (normal): idle, walk, duduk, bangun, idle duduk.
 *  - Klip lapisan (additive): talk (kepala & tangan sahaja, tanpa mulut), gesture, react, gavel — boleh ditindih
 *    pada postur berdiri ATAU duduk.
 */
import * as THREE from 'three';
import { BONE_NAMES } from './rig.js';

const FPS = 20;
const TAU = Math.PI * 2;
const { sin, cos, max, min, abs, PI } = Math;

const clamp01 = (x) => min(1, max(0, x));
const sm = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
const env = (t, D, a, b) => sm(t / a) * (1 - sm((t - (D - b)) / b));
const w1 = (ph) => 0.5 - 0.5 * cos(ph);

/* ---------- Postur rujukan ---------- */
const STAND = {
  hips: [0, 0.95, 0],
  upperArmL: [0, 0, 0.12], upperArmR: [0, 0, -0.12],
  foreArmL: [-0.12, 0, 0], foreArmR: [-0.12, 0, 0],
};
const SIT = {
  hips: [0, 0.6, -0.08],
  spine: [0.04, 0, 0],
  thighL: [-1.5, 0, 0.03], thighR: [-1.5, 0, -0.03],
  shinL: [1.5, 0, 0], shinR: [1.5, 0, 0],
  upperArmL: [-0.42, 0, 0.12], upperArmR: [-0.42, 0, -0.12],
  foreArmL: [-0.82, 0, 0], foreArmR: [-0.82, 0, 0],
};

function lerpPose(A, B, p) {
  const out = {};
  const keys = new Set([...Object.keys(A), ...Object.keys(B)]);
  for (const k of keys) {
    const a = A[k] || (k === 'hips' ? [0, 0.95, 0] : [0, 0, 0]);
    const b = B[k] || (k === 'hips' ? [0, 0.95, 0] : [0, 0, 0]);
    out[k] = [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p, a[2] + (b[2] - a[2]) * p];
  }
  return out;
}

function addTo(pose, delta) {
  for (const k in delta) {
    if (k === 'jaw') { pose.jaw = delta.jaw; continue; }
    const a = pose[k] || [0, 0, 0];
    const d = delta[k];
    pose[k] = [a[0] + d[0], a[1] + d[1], a[2] + d[2]];
  }
  return pose;
}

/* ---------- Pensampel klip ---------- */
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

function makeClip(name, D, fn, { additive = false } = {}) {
  const n = max(2, Math.round(D * FPS) + 1);
  const times = new Float32Array(n);
  const poses = [];
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * D;
    times[i] = t;
    poses.push(fn(t) || {});
  }
  let bones = BONE_NAMES.filter((b) => b !== 'root');
  if (additive) {
    const used = new Set();
    poses.forEach((p) => Object.keys(p).forEach((k) => used.add(k)));
    bones = bones.filter((b) => used.has(b));
  }
  const tracks = [];
  for (const b of bones) {
    const v = new Float32Array(n * 4);
    poses.forEach((p, i) => {
      const e = p[b] || [0, 0, 0];
      _q.setFromEuler(_e.set(e[0], e[1], e[2]));
      v.set([_q.x, _q.y, _q.z, _q.w], i * 4);
    });
    tracks.push(new THREE.QuaternionKeyframeTrack(b + '.quaternion', times, v));
  }
  const hasHips = !additive || poses.some((p) => p.hips);
  if (hasHips) {
    const v = new Float32Array(n * 3);
    poses.forEach((p, i) => v.set(p.hips || [0, 0.95, 0], i * 3));
    tracks.push(new THREE.VectorKeyframeTrack('hips.position', times, v));
  }
  // Fasa 3: mulut TIDAK dianimasikan (tiada lip-sync) — tiada trek rahang.
  const hasJaw = poses.some((p) => p.jaw !== undefined);
  if (hasJaw) {
    const v = new Float32Array(n * 3);
    poses.forEach((p, i) => v.set([1, p.jaw ?? 1, 1], i * 3));
    tracks.push(new THREE.VectorKeyframeTrack('jaw.scale', times, v));
  }
  const clip = new THREE.AnimationClip(name, D, tracks);
  if (additive) THREE.AnimationUtils.makeClipAdditive(clip, 0, clip, FPS);
  return clip;
}

/* ---------- Klip asas ---------- */
function idleStand(t, D = 4) {
  const ph = (TAU * t) / D;
  return addTo({ ...STAND }, {
    hips: [0, 0.003 * sin(2 * ph), 0],
    spine: [0.015 * sin(2 * ph), 0, 0],
    chest: [0.022 * sin(2 * ph), 0.03 * sin(ph), 0],
    neck: [0, 0.05 * sin(ph), 0],
    head: [0.03 * sin(ph + 1), 0.1 * sin(ph), 0.02 * sin(ph)],
    upperArmL: [0.04 * sin(ph), 0, 0.015 * sin(2 * ph)],
    upperArmR: [-0.04 * sin(ph), 0, -0.015 * sin(2 * ph)],
    foreArmL: [-0.04 * sin(ph + 0.5), 0, 0],
    foreArmR: [-0.04 * sin(ph + 2), 0, 0],
    thighL: [0, 0, 0.012 * sin(ph)], thighR: [0, 0, 0.012 * sin(ph)],
  });
}

function idleStand2(t, D = 6) {
  const ph = (TAU * t) / D;
  const g = w1(2 * ph);
  return addTo({ ...STAND }, {
    hips: [0, 0.003 * sin(3 * ph), 0],
    chest: [0.02 * sin(3 * ph), 0.1 * sin(ph), 0],
    head: [0.04 * sin(2 * ph), 0.32 * sin(ph), 0],
    upperArmR: [-0.22 * g, 0, -0.05 * g],
    foreArmR: [-0.5 * g, 0, 0],
    handR: [0.2 * g, 0, 0],
    upperArmL: [0.05 * sin(ph), 0, 0],
  });
}

function walk(t, D = 1) {
  const ph = (TAU * t) / D;
  const s = sin(ph), c = cos(ph);
  return {
    hips: [0, 0.935 + 0.02 * cos(2 * ph), 0],
    spine: [0.04, 0.07 * s, 0],
    chest: [0, -0.05 * s, 0],
    head: [0, -0.03 * s, 0],
    thighL: [-0.42 * s, 0, 0.02], thighR: [0.42 * s, 0, -0.02],
    shinL: [0.12 + 0.55 * max(0, c), 0, 0], shinR: [0.12 + 0.55 * max(0, -c), 0, 0],
    footL: [0.15 * s - 0.1 * max(0, c), 0, 0], footR: [-0.15 * s - 0.1 * max(0, -c), 0, 0],
    upperArmL: [0.35 * s, 0, 0.12], upperArmR: [-0.35 * s, 0, -0.12],
    foreArmL: [-0.25 - 0.12 * max(0, -s), 0, 0], foreArmR: [-0.25 - 0.12 * max(0, s), 0, 0],
  };
}

function idleSit(variant) {
  return (t, D) => {
    const ph = (TAU * t) / D;
    const base = addTo(lerpPose(SIT, SIT, 0), {
      hips: [0, 0.002 * sin(2 * ph), 0],
      chest: [0.02 * sin(2 * ph), 0, 0],
    });
    if (variant === 0) {
      return addTo(base, { head: [0.04 * sin(2 * ph), 0.22 * sin(ph), 0], neck: [0, 0.05 * sin(ph), 0] });
    }
    if (variant === 1) {
      return addTo(base, {
        spine: [0.1 + 0.04 * sin(ph), 0, 0], head: [-0.06, 0.12 * sin(2 * ph), 0],
        foreArmL: [-0.15, 0, 0], upperArmR: [-0.08, 0, 0],
      });
    }
    return addTo(base, {
      spine: [-0.05, 0, 0], chest: [-0.03, 0.05 * sin(ph), 0],
      upperArmR: [0.05, 0, -0.2], foreArmR: [-0.3, 0, 0],
      head: [0.03 * sin(2 * ph), -0.12 + 0.1 * sin(ph), 0.05 * sin(ph)],
    });
  };
}

function sitDown(t, D = 1.2) {
  const p = sm(t / D);
  const pose = lerpPose(STAND, SIT, p);
  return addTo(pose, {
    spine: [0.38 * sin(PI * p), 0, 0],
    head: [-0.18 * sin(PI * p), 0, 0],
    upperArmL: [-0.25 * sin(PI * p), 0, 0.15 * sin(PI * p)],
    upperArmR: [-0.25 * sin(PI * p), 0, -0.15 * sin(PI * p)],
  });
}

function standUp(t, D = 1.1) {
  const p = sm(t / D);
  const pose = lerpPose(SIT, STAND, p);
  return addTo(pose, {
    spine: [0.45 * sin(PI * p), 0, 0],
    head: [-0.2 * sin(PI * p), 0, 0],
    upperArmL: [-0.2 * sin(PI * p), 0, 0.12 * sin(PI * p)],
    upperArmR: [-0.2 * sin(PI * p), 0, -0.12 * sin(PI * p)],
  });
}

/* ---------- Klip lapisan (delta, bermula & berakhir pada 0) ---------- */
const A = {
  talk(t, D) {
    const ph = (TAU * t) / D;
    const g = w1(ph), g2 = w1(2 * ph);
    return {
      head: [0.05 * sin(2 * ph), 0.09 * sin(ph), 0.03 * sin(3 * ph)],
      neck: [0.02 * sin(2 * ph), 0, 0],
      chest: [0, 0.06 * sin(ph), 0],
      upperArmR: [-0.45 * g, 0, -0.15 * g],
      foreArmR: [-0.7 * g + 0.12 * sin(3 * ph), 0, 0],
      handR: [0.3 * sin(2 * ph), 0, 0],
      upperArmL: [-0.3 * g2, 0, 0.12 * g2],
      foreArmL: [-0.55 * g2, 0, 0],
    };
  },
  raise(t, D) {
    const e = env(t, D, 0.45, 0.55);
    return {
      upperArmR: [-2.5 * e, 0, -0.12 * e], foreArmR: [-0.25 * e, 0, 0],
      handR: [0, 0, 0.25 * sin(t * 9) * e * sm((t - 0.5) / 0.3)],
      head: [-0.08 * e, 0, 0], chest: [0, 0, 0.04 * e],
    };
  },
  silence(t, D) {
    const e = env(t, D, 0.4, 0.6);
    return {
      upperArmR: [-2.35 * e, 0.1 * e, -0.3 * e], foreArmR: [-0.35 * e, 0, 0], handR: [0.8 * e, 0, 0],
      upperArmL: [(-0.7 + 0.12 * sin(t * 5)) * e, 0, 0.25 * e], foreArmL: [-0.6 * e, 0, 0], handL: [0.6 * e, 0, 0],
      head: [0.05 * e, 0, 0], chest: [-0.04 * e, 0, 0],
    };
  },
  point(t, D) {
    const e = env(t, D, 0.35, 0.5);
    return {
      upperArmR: [-1.4 * e, 0, -0.08 * e], foreArmR: [-0.1 * e, 0, 0],
      head: [0, -0.1 * e, 0], chest: [0, -0.12 * e, 0],
    };
  },
  nod(t, D) {
    const v = 0.22 * max(0, sin((2 * TAU * t) / D));
    return { head: [v, 0, 0], neck: [v * 0.3, 0, 0] };
  },
  shake(t, D) {
    return { head: [0, 0.3 * sin((3 * TAU * t) / D) * env(t, D, 0.2, 0.3), 0] };
  },
  clap(t, D) {
    const e = env(t, D, 0.35, 0.45);
    const c = 0.12 * w1(t * 18) * sm((t - 0.35) / 0.2);
    return {
      upperArmL: [-0.9 * e, 0, -0.38 * e + c * e], upperArmR: [-0.9 * e, 0, 0.38 * e - c * e],
      foreArmL: [-1.0 * e, 0, 0], foreArmR: [-1.0 * e, 0, 0],
      head: [0.05 * sin(t * 9) * e, 0, 0],
    };
  },
  shock(t, D) {
    const e = env(t, D, 0.15, 0.6);
    return {
      spine: [-0.12 * e, 0, 0], chest: [-0.06 * e, 0, 0], head: [-0.15 * e, 0, 0],
      upperArmL: [-1.1 * e, 0, 0.2 * e], upperArmR: [-1.1 * e, 0, -0.2 * e],
      foreArmL: [-1.5 * e, 0, 0], foreArmR: [-1.5 * e, 0, 0],
    };
  },
  look(t, D) {
    const e = env(t, D, 0.4, 0.4);
    return { head: [0, 0.45 * sin((TAU * t) / D) * e, 0], chest: [0, 0.1 * sin((TAU * t) / D) * e, 0] };
  },
  scratch(t, D) {
    const e = env(t, D, 0.5, 0.5);
    return {
      upperArmR: [-2.0 * e, 0, -0.55 * e], foreArmR: [-1.9 * e, 0, 0],
      handR: [0.3 * sin(t * 14) * e, 0, 0], head: [0.08 * e, 0, -0.1 * e],
    };
  },
  lean(t, D) {
    const e = env(t, D, 0.8, 0.8);
    return { spine: [0.1 * e, 0, 0], chest: [0, 0.12 * e, 0], head: [0, 0.15 * e, 0] };
  },
  gavel(t, D) {
    const e = env(t, D, 0.45, 0.45);
    const L = gavelLift(t);
    return {
      upperArmL: [-0.15 * e - 0.25 * L, 0, 0.04 * e], foreArmL: [-1.5 * e - 0.4 * L, 0, 0],
      handL: [-0.2 * e - 0.5 * L, 0, 0],
      head: [0.18 * e, 0, 0], neck: [0.05 * e, 0, 0], spine: [0.05 * e, 0, 0], chest: [0, 0.06 * e, 0],
      upperArmR: [-0.2 * e, 0, -0.05 * e], foreArmR: [-0.4 * e, 0, 0],
    };
  },
};

/* Ketinggian tukul (0 = di bawah, 1 = diangkat) — ketukan pada 0.9, 1.4, 1.9 s */
export const GAVEL_STRIKES = [0.9, 1.4, 1.9];
const LIFT_KEYS = [[0, 0], [0.45, 0], [0.72, 1], [0.9, 0], [1.15, 1], [1.4, 0], [1.65, 1], [1.9, 0], [2.6, 0]];
export function gavelLift(t) {
  for (let i = 1; i < LIFT_KEYS.length; i++) {
    const [t1, v1] = LIFT_KEYS[i];
    const [t0, v0] = LIFT_KEYS[i - 1];
    if (t <= t1) {
      const p = (t - t0) / (t1 - t0 || 1);
      const e = v1 < v0 ? p * p : sm(p); // hentakan laju ke bawah
      return v0 + (v1 - v0) * e;
    }
  }
  return 0;
}

const DUR = {
  talk: 2.4, raise: 2.6, silence: 3.2, point: 2.2, nod: 1.6, shake: 1.8, clap: 2.4,
  shock: 2.0, look: 3.5, scratch: 2.6, lean: 4.0, gavel: 2.6,
};

export function buildClips() {
  const base = {
    idleStand: makeClip('idleStand', 4, (t) => idleStand(t, 4)),
    idleStand2: makeClip('idleStand2', 6, (t) => idleStand2(t, 6)),
    walk: makeClip('walk', 1, (t) => walk(t, 1)),
    sitDown: makeClip('sitDown', 1.2, (t) => sitDown(t, 1.2)),
    standUp: makeClip('standUp', 1.1, (t) => standUp(t, 1.1)),
    idleSit0: makeClip('idleSit0', 5, (t) => idleSit(0)(t, 5)),
    idleSit1: makeClip('idleSit1', 6, (t) => idleSit(1)(t, 6)),
    idleSit2: makeClip('idleSit2', 7, (t) => idleSit(2)(t, 7)),
  };
  const add = {};
  for (const k of Object.keys(A)) add[k] = makeClip(k, DUR[k], (t) => A[k](t, DUR[k]), { additive: true });

  // Klip tukul (objek 'kepala-tukul' dalam mahkamah Fasa 1)
  const n = Math.round(DUR.gavel * 30) + 1;
  const times = new Float32Array(n);
  const v = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * DUR.gavel;
    times[i] = t;
    _q.setFromEuler(_e.set(-1.0 * gavelLift(t), 0, 0));
    v.set([_q.x, _q.y, _q.z, _q.w], i * 4);
  }
  const hammer = new THREE.AnimationClip('tukul', DUR.gavel, [new THREE.QuaternionKeyframeTrack('kepala-tukul.quaternion', times, v)]);

  return { base, add, hammer, walkStride: 1.39 };
}
