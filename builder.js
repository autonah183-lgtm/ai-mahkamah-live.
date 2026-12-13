/*
 * StaticBuilder: semua bahagian statik (dinding, kerusi, meja, hiasan) dikumpul
 * mengikut bahan, kemudian digabung menjadi SATU mesh setiap bahan.
 * Hasilnya: beribu bahagian 3D tetapi hanya ~40 draw call — penting untuk Android.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4();
const _w = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _one = new THREE.Vector3(1, 1, 1);
const UP = new THREE.Vector3(0, 1, 0);

const V = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));

// UV kotak berskala dunia supaya tekstur tidak meregang pada kotak panjang.
function scaleBoxUV(g, w, h, d, s) {
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, (uv.getX(k) * dims[f][0]) / s, (uv.getY(k) * dims[f][1]) / s);
    }
  }
}

export class Builder {
  constructor(materials, uvScale, atlas) {
    this.M = materials;
    this.uvs = uvScale;
    this.atlas = atlas;
    this.buckets = new Map();
    this.stack = [new THREE.Matrix4()];
    this.parts = 0;
  }

  get top() {
    return this.stack[this.stack.length - 1];
  }

  /* Kumpulan setempat: kedudukan + putaran Y + skala */
  group(x, y, z, ry, fn, scale = 1) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, ry, 0)), new THREE.Vector3(scale, scale, scale));
    this.stack.push(this.top.clone().multiply(_m));
    fn();
    this.stack.pop();
  }

  /* Titik setempat -> koordinat dunia [x,y,z] */
  wp(x, y, z) {
    const v = new THREE.Vector3(x, y, z).applyMatrix4(this.top);
    return [v.x, v.y, v.z];
  }

  _push(geo, mat, local, opt) {
    if (!this.M[mat]) throw new Error('Bahan tidak wujud: ' + mat);
    let g = geo;
    if (g.index) {
      g = geo.toNonIndexed();
      geo.dispose();
    }
    _w.multiplyMatrices(this.top, local);
    g.applyMatrix4(_w);
    const cast = opt.cast !== false;
    const key = mat + '|' + (cast ? 1 : 0);
    if (!this.buckets.has(key)) this.buckets.set(key, []);
    this.buckets.get(key).push(g);
    this.parts++;
    return g;
  }

  add(geo, mat, x = 0, y = 0, z = 0, opt = {}) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(opt.rx || 0, opt.ry || 0, opt.rz || 0)), _one);
    return this._push(geo, mat, _m, opt);
  }

  box(mat, w, h, d, x, y, z, opt = {}) {
    const g = new THREE.BoxGeometry(w, h, d);
    const s = opt.uv ?? this.uvs[mat];
    if (s) scaleBoxUV(g, w, h, d, s);
    return this.add(g, mat, x, y, z, opt);
  }

  cyl(mat, rt, rb, h, x, y, z, opt = {}) {
    const g = new THREE.CylinderGeometry(rt, rb, h, opt.seg || 16, 1, !!opt.open, opt.t0 || 0, opt.tl || Math.PI * 2);
    return this.add(g, mat, x, y, z, opt);
  }

  sphere(mat, r, x, y, z, opt = {}) {
    const g = new THREE.SphereGeometry(r, opt.seg || 12, opt.rseg || 8);
    if (opt.sy) g.scale(1, opt.sy, 1);
    return this.add(g, mat, x, y, z, opt);
  }

  torus(mat, R, r, x, y, z, opt = {}) {
    const g = new THREE.TorusGeometry(R, r, opt.rseg || 8, opt.tseg || 32, opt.arc || Math.PI * 2);
    return this.add(g, mat, x, y, z, opt);
  }

  /* Rod silinder di antara dua titik setempat */
  rod(mat, a, b, r, opt = {}) {
    const A = V(a), B = V(b);
    const dir = new THREE.Vector3().subVectors(B, A);
    const len = dir.length();
    const g = new THREE.CylinderGeometry(r, r, len, opt.seg || 8);
    _q.setFromUnitVectors(UP, dir.normalize());
    _m.compose(A.add(B).multiplyScalar(0.5), _q, _one);
    return this._push(g, mat, _m, opt);
  }

  /* Papan tanda bertulis (menghadap +z setempat) dari atlas tunggal */
  sign(text, w, h, x, y, z, ry = 0, style = 'gold', opt = {}) {
    const [u0, v0, u1, v1] = this.atlas.add(text, w / h, style);
    const g = new THREE.PlaneGeometry(w, h);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    }
    return this.add(g, 'sign', x, y, z, { ry, rx: opt.rx || 0, cast: false });
  }

  finalize(scene) {
    const meshes = [];
    for (const [key, list] of this.buckets) {
      const [mat, cast] = key.split('|');
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, this.M[mat]);
      mesh.name = 'statik:' + mat;
      mesh.castShadow = cast === '1';
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      scene.add(mesh);
      meshes.push(mesh);
    }
    this.buckets.clear();
    return meshes;
  }
}
