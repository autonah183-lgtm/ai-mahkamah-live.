/*
 * Rig avatar: rangka (skeleton) 19 tulang + SkinnedMesh yang dibina dalam kod.
 * Setiap bahagian badan diikat pada satu tulang (rigid skinning) dan diwarnakan
 * dengan warna verteks, jadi SEMUA avatar berkongsi satu bahan (jimat GPU).
 * Avatar menghadap +z, kaki di y = 0, tinggi asas ~1.78 m.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const BONES = [
  ['root', null, [0, 0, 0]],
  ['hips', 'root', [0, 0.95, 0]],
  ['spine', 'hips', [0, 0.12, 0]],
  ['chest', 'spine', [0, 0.2, 0]],
  ['neck', 'chest', [0, 0.22, 0]],
  ['head', 'neck', [0, 0.08, 0]],
  ['jaw', 'head', [0, 0.042, 0.103]],
  ['upperArmL', 'chest', [0.19, 0.16, 0]],
  ['foreArmL', 'upperArmL', [0, -0.29, 0]],
  ['handL', 'foreArmL', [0, -0.26, 0]],
  ['upperArmR', 'chest', [-0.19, 0.16, 0]],
  ['foreArmR', 'upperArmR', [0, -0.29, 0]],
  ['handR', 'foreArmR', [0, -0.26, 0]],
  ['thighL', 'hips', [0.1, -0.05, 0]],
  ['shinL', 'thighL', [0, -0.43, 0]],
  ['footL', 'shinL', [0, -0.42, 0]],
  ['thighR', 'hips', [-0.1, -0.05, 0]],
  ['shinR', 'thighR', [0, -0.43, 0]],
  ['footR', 'shinR', [0, -0.42, 0]],
];
export const BONE_NAMES = BONES.map((b) => b[0]);
const IDX = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i]));

const _c = new THREE.Color();

/* Pembina bahagian badan dalam ruang avatar */
class PartList {
  constructor(detail) {
    this.parts = [];
    this.seg = detail === 'high' ? { s: 12, r: 9, c: 12 } : { s: 8, r: 6, c: 7 };
  }

  _push(g, bone, color, pos, rot, scl) {
    if (scl) g.scale(scl[0], scl[1], scl[2]);
    if (rot) g.rotateX(rot[0] || 0).rotateY(rot[1] || 0).rotateZ(rot[2] || 0);
    g.translate(pos[0], pos[1], pos[2]);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    const si = new Uint16Array(n * 4);
    const sw = new Float32Array(n * 4);
    _c.set(color);
    const b = IDX[bone];
    for (let i = 0; i < n; i++) {
      col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
      si[i * 4] = b;
      sw[i * 4] = 1;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    this.parts.push(g);
  }

  box(bone, color, w, h, d, pos, rot, scl) {
    this._push(new THREE.BoxGeometry(w, h, d), bone, color, pos, rot, scl);
  }

  cyl(bone, color, rt, rb, h, pos, scl, rot) {
    this._push(new THREE.CylinderGeometry(rt, rb, h, this.seg.c), bone, color, pos, rot, scl);
  }

  sph(bone, color, r, pos, scl, opt = {}) {
    const g = new THREE.SphereGeometry(r, this.seg.s, this.seg.r, opt.phiStart || 0, opt.phiLength || Math.PI * 2, opt.thetaStart || 0, opt.thetaLength || Math.PI);
    this._push(g, bone, color, pos, null, scl);
  }
}

/* Bina tubuh berdasarkan rupa (lihat appearance.js) */
function buildBody(P, L) {
  const w = L.build || 1;
  const skin = L.skin;
  const top = L.top;
  const sleeve = L.sleeve || top;
  const bottom = L.bottom;
  const shoe = L.shoe || '#1a1512';
  const hair = L.hairColor || '#1a1410';

  // Badan
  P.cyl('chest', top, 0.18 * w, 0.155 * w, 0.32, [0, 1.3, 0], [1, 1, 0.62]);
  P.cyl('spine', top, 0.155 * w, 0.16 * w, 0.2, [0, 1.04, 0], [1, 1, 0.64]);
  P.cyl('hips', bottom, 0.165 * w, 0.17 * w, 0.17, [0, 0.9, 0], [1, 1, 0.66]);
  P.sph('upperArmL', sleeve, 0.072, [0.19 * w, 1.42, 0]);
  P.sph('upperArmR', sleeve, 0.072, [-0.19 * w, 1.42, 0]);
  P.cyl('neck', skin, 0.05, 0.055, 0.12, [0, 1.5, 0]);

  // Kepala & wajah
  P.sph('head', skin, 0.108, [0, 1.665, 0.005], [0.95, 1.12, 1.02]);
  P.sph('head', skin, 0.024, [0.104, 1.665, 0], [0.6, 1, 1]);
  P.sph('head', skin, 0.024, [-0.104, 1.665, 0], [0.6, 1, 1]);
  P.sph('head', '#1b130d', 0.015, [0.037, 1.688, 0.097]);
  P.sph('head', '#1b130d', 0.015, [-0.037, 1.688, 0.097]);
  P.box('head', hair, 0.042, 0.011, 0.012, [0.037, 1.716, 0.1], [0, 0, -0.08]);
  P.box('head', hair, 0.042, 0.011, 0.012, [-0.037, 1.716, 0.1], [0, 0, 0.08]);
  P.box('head', skin, 0.022, 0.042, 0.03, [0, 1.662, 0.11]);
  P.box('jaw', '#7a3a34', 0.046, 0.012, 0.012, [0, 1.612, 0.104]);
  if (L.glasses) {
    P.box('head', '#141414', 0.11, 0.032, 0.008, [0, 1.689, 0.113]);
  }
  if (L.moustache) P.box('head', hair, 0.06, 0.014, 0.012, [0, 1.632, 0.108]);
  if (L.beard) P.box('head', hair, 0.11, 0.05, 0.05, [0, 1.6, 0.075]);

  // Lengan
  const longSleeve = L.longSleeve !== false;
  for (const s of [1, -1]) {
    const side = s > 0 ? 'L' : 'R';
    const x = 0.19 * w * s;
    P.cyl('upperArm' + side, sleeve, 0.052, 0.046, 0.27, [x, 1.285, 0]);
    P.sph('foreArm' + side, sleeve, 0.047, [x, 1.14, 0]);
    P.cyl('foreArm' + side, longSleeve ? sleeve : skin, 0.045, 0.038, 0.24, [x, 1.01, 0]);
    P.box('hand' + side, skin, 0.06, 0.1, 0.035, [x, 0.82, 0.005]);
    // Kaki
    const lx = 0.1 * s;
    P.sph('thigh' + side, bottom, 0.085 * w, [lx, 0.88, 0]);
    P.cyl('thigh' + side, bottom, 0.08 * w, 0.064, 0.41, [lx, 0.68, 0]);
    P.sph('shin' + side, bottom, 0.062, [lx, 0.47, 0]);
    P.cyl('shin' + side, bottom, 0.058, 0.045, 0.38, [lx, 0.27, 0]);
    P.box('foot' + side, shoe, 0.09, 0.07, 0.24, [lx, 0.035, 0.05]);
  }
}

/* Pakaian luar: jubah, gaun, baju kurung, baju Melayu */
function buildGarments(P, L) {
  if (L.extraSkirt) {
    P.box('shinL', L.extraSkirt, 0.21, 0.42, 0.26, [0.105, 0.27, 0]);
    P.box('shinR', L.extraSkirt, 0.21, 0.42, 0.26, [-0.105, 0.27, 0]);
  }
  const g = L.garment;
  if (!g) return;
  if (g.type === 'robe' || g.type === 'gown') {
    const c = g.color;
    const long = g.type === 'robe';
    P.cyl('chest', c, 0.205, 0.18, 0.34, [0, 1.3, 0], [1, 1, 0.68]);
    P.cyl('spine', c, 0.18, 0.19, 0.22, [0, 1.04, 0], [1, 1, 0.7]);
    P.box('chest', c, 0.46, 0.06, 0.3, [0, 1.45, -0.01]);
    for (const s of [1, -1]) {
      const side = s > 0 ? 'L' : 'R';
      P.cyl('upperArm' + side, c, 0.07, 0.078, 0.29, [0.19 * s, 1.28, 0]);
      P.cyl('foreArm' + side, c, 0.08, 0.115, 0.25, [0.19 * s, 1.02, 0]);
      P.box('thigh' + side, c, 0.25, 0.46, 0.32, [0.125 * s, 0.69, -0.005]);
      if (long) P.box('shin' + side, c, 0.25, 0.37, 0.32, [0.125 * s, 0.29, -0.005]);
      if (g.trim) {
        P.box('thigh' + side, g.trim, 0.035, 0.46, 0.01, [0.02 * s, 0.69, 0.158]);
        if (long) P.box('shin' + side, g.trim, 0.035, 0.37, 0.01, [0.02 * s, 0.29, 0.158]);
        P.box('chest', g.trim, 0.035, 0.36, 0.01, [0.032 * s, 1.27, 0.128]);
        P.box('foreArm' + side, g.trim, 0.012, 0.04, 0.23, [0.19 * s, 0.9, 0], null, [1, 1, 1]);
      }
    }
    // Lipatan putih (bands) di leher
    P.box('chest', '#f4f1ea', 0.026, 0.09, 0.01, [0.015, 1.395, 0.13]);
    P.box('chest', '#f4f1ea', 0.026, 0.09, 0.01, [-0.015, 1.395, 0.13]);
    P.box('chest', '#f4f1ea', 0.12, 0.03, 0.02, [0, 1.455, 0.09]);
    if (g.medal) P.sph('chest', '#d8ad55', 0.028, [0, 1.25, 0.135], [1, 1, 0.4]);
  } else if (g.type === 'kurung') {
    for (const s of [1, -1]) {
      const side = s > 0 ? 'L' : 'R';
      P.box('thigh' + side, g.color, 0.24, 0.42, 0.3, [0.12 * s, 0.72, 0]);
      P.box('shin' + side, g.skirt, 0.21, 0.42, 0.26, [0.105 * s, 0.27, 0]);
    }
    P.cyl('spine', g.color, 0.17, 0.18, 0.22, [0, 1.03, 0], [1, 1, 0.7]);
  } else if (g.type === 'melayu') {
    P.cyl('hips', g.sampin, 0.19, 0.2, 0.24, [0, 0.88, 0], [1, 1, 0.72]);
    for (const s of [1, -1]) {
      const side = s > 0 ? 'L' : 'R';
      P.box('thigh' + side, g.sampin, 0.21, 0.22, 0.28, [0.11 * s, 0.76, 0]);
    }
  } else if (g.type === 'skirt') {
    for (const s of [1, -1]) {
      const side = s > 0 ? 'L' : 'R';
      P.box('shin' + side, g.color, 0.21, 0.4, 0.26, [0.105 * s, 0.27, 0]);
      P.box('thigh' + side, g.color, 0.22, 0.4, 0.28, [0.11 * s, 0.7, 0]);
    }
  }
}

/* Rambut & penutup kepala */
function buildHead(P, L) {
  const hc = L.hairColor || '#1a1410';
  switch (L.hair) {
    case 'short':
      P.sph('head', hc, 0.116, [0, 1.712, -0.012], [1, 0.72, 1.04]);
      break;
    case 'buzz':
      P.sph('head', hc, 0.111, [0, 1.7, -0.006], [0.98, 0.6, 1.0]);
      break;
    case 'long':
      P.sph('head', hc, 0.118, [0, 1.71, -0.015], [1, 0.78, 1.05]);
      P.box('head', hc, 0.21, 0.3, 0.07, [0, 1.58, -0.085]);
      break;
    case 'bun':
      P.sph('head', hc, 0.116, [0, 1.71, -0.014], [1, 0.74, 1.04]);
      P.sph('head', hc, 0.052, [0, 1.735, -0.1]);
      break;
    case 'bald':
      P.sph('head', hc, 0.112, [0, 1.66, -0.025], [1.0, 0.45, 0.98]);
      break;
    default:
      break;
  }
  const hw = L.headwear;
  if (hw === 'hijab') {
    const c = L.hijabColor || '#2a2f45';
    P.sph('head', c, 0.128, [0, 1.672, -0.004], [1, 1.12, 1.06], { phiStart: Math.PI / 2 + 0.72, phiLength: Math.PI * 2 - 1.44 });
    P.sph('head', c, 0.128, [0, 1.69, 0.0], [1, 0.75, 1.06], { thetaLength: Math.PI * 0.42 });
    P.cyl('chest', c, 0.13, 0.25, 0.24, [0, 1.44, 0.0], [1, 1, 0.82]);
  } else if (hw === 'songkok') {
    P.cyl('head', '#121212', 0.101, 0.104, 0.09, [0, 1.77, -0.006], [1, 1, 1.08]);
  } else if (hw === 'cap') {
    const c = L.capColor || '#203a6a';
    P.sph('head', c, 0.117, [0, 1.715, -0.01], [1, 0.62, 1.04], { thetaLength: Math.PI / 2 });
    P.box('head', c, 0.16, 0.014, 0.11, [0, 1.72, 0.12]);
  }
}

/* Cipta avatar: kembalikan { group, mesh, bones } */
export function buildAvatar(look, { detail = 'high', material }) {
  const P = new PartList(detail);
  buildBody(P, look);
  buildGarments(P, look);
  buildHead(P, look);
  const geo = mergeGeometries(P.parts, false);
  P.parts.forEach((g) => g.dispose());

  const bones = [];
  const byName = {};
  for (const [name, parent, pos] of BONES) {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(pos[0], pos[1], pos[2]);
    if (parent) byName[parent].add(b);
    byName[name] = b;
    bones.push(b);
  }

  const mesh = new THREE.SkinnedMesh(geo, material);
  mesh.name = 'tubuh';
  mesh.add(bones[0]);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));

  const group = new THREE.Group();
  group.add(mesh);
  if (look.scale && look.scale !== 1) mesh.scale.setScalar(look.scale);
  return { group, mesh, bones: byName };
}
