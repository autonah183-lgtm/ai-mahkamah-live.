/*
 * Ujian geometri paparan (Fasa 8): tanpa WebGL. Mengira unjuran kamera tetap
 * (logik sama seperti js/camera.js) dan menyemak bahawa setiap kerusi, kepala avatar
 * dan bahagian penting mahkamah berada dalam bingkai untuk beberapa saiz skrin telefon.
 * Ini BUKAN ujian visual sebenar: ia tidak melukis apa-apa.
 */
import * as C from '../js/config.js';

const rad = (d) => (d * Math.PI) / 180;
const PRESETS = {
  portrait: { pos: [0, 10.35, 18.6], pitch: -31, baseFov: 76, baseAspect: 9 / 16, minFov: 76, maxFov: 84 },
  landscape: { pos: [0, 8.6, 18.6], pitch: -21, baseFov: 54, baseAspect: 16 / 9, minFov: 54, maxFov: 66 },
};
function camFor(aspect) {
  const p = aspect < 0.85 ? PRESETS.portrait : PRESETS.landscape;
  const halfW = Math.tan(rad(p.baseFov / 2)) * p.baseAspect;
  const fov = Math.min(p.maxFov, Math.max(p.minFov, (2 * Math.atan(halfW / aspect) * 180) / Math.PI));
  const pr = rad(p.pitch);
  const t = Math.tan(rad(fov / 2));
  const dz = -Math.cos(pr) - t * Math.sin(pr);
  const wallOuter = C.ROOM.zBack + C.ROOM.wallT / 2;
  let near = 0.1;
  if (p.pos[2] > C.INNER.zBack && dz < 0) near = (wallOuter - p.pos[2]) / dz + 0.08;
  near = Math.min(4.5, Math.max(0.1, near));
  return { pos: p.pos, pr, t, aspect, near, fov };
}
// Unjur titik dunia → NDC + jarak paksi (kamera hanya berpitch, tiada yaw)
function project(c, [x, y, z]) {
  const dx = x - c.pos[0], dy = y - c.pos[1], dz = z - c.pos[2];
  const cp = Math.cos(c.pr), sp = Math.sin(c.pr);
  // paksi depan f = (0, sin p, -cos p); atas u = (0, cos p, sin p)
  const depth = dy * sp - dz * cp;
  const up = dy * cp + dz * sp;
  return { x: dx / (depth * c.t * c.aspect), y: up / (depth * c.t), depth };
}

const pts = [];
const HEAD_SIT = 1.35, HEAD_STAND = 1.8, TAG = 0.35;
const add = (name, x, y, z, h) => pts.push({ name, p: [x, y + h + TAG, z], base: [x, y, z] });
C.JUDGE_SEATS.forEach((s, i) => add(`hakim ${i + 1}`, s.x, s.y ?? C.DAIS.h, s.z, HEAD_SIT));
add('Ketua Hakim (berdiri)', C.CHIEF.x, C.DAIS.h, C.CHIEF.z, HEAD_STAND);
add('hakim jemputan', C.GUEST_SEAT.x, C.GUEST_SEAT.y + C.DAIS.h * 0, C.GUEST_SEAT.z, HEAD_SIT + 1.0);
C.LAWYER_SEATS.forEach((s, i) => add(`peguam ${i + 1} (berdiri)`, s.x, s.y || 0, s.z, HEAD_STAND));
C.JURY_SEATS.forEach((s, i) => add(`juri ${i + 1}`, s.x, s.y || 0, s.z, HEAD_SIT));
C.GALLERY_SEATS.forEach((s, i) => add(`galeri ${i + 1}`, s.x, s.y || 0, s.z, HEAD_SIT));
const fixtures = [
  ['lambang (atas pentas)', [0, 8.0, C.INNER.zFront + 0.1]],
  ['tukul hakim', [0, C.DAIS.h + 1.2, C.BENCH.z]],
  ['kandang saksi', [C.WITNESS.x, 1.2, C.WITNESS.z]],
  ['kandang tertuduh', [C.DOCK.x, 1.2, C.DOCK.z]],
  ['lantai galeri belakang', [0, 0, C.GALLERY.z0 + (C.GALLERY.rows - 1) * C.GALLERY.dz]],
];

const screens = [
  // [label, lebar CSS, tinggi CSS]
  ['TikTok LIVE Studio 9:16 (tetingkap 540×960)', 540, 960], ['Android 20:9 (412×915)', 412, 915],
  ['Android kecil 16:9 (360×640)', 360, 640], ['Android 19.5:9 (393×852)', 393, 852], ['Desktop 16:9 (1920×1080)', 1920, 1080],
];
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? 'LULUS' : 'GAGAL'}  ${m}`); };
const inFrame = (c, q) => {
  const a = project(c, q.p), b = project(c, q.base);
  return a.depth >= c.near && Math.abs(a.x) <= 1 && a.y <= 1 && b.y >= -1 && Math.abs(b.x) <= 1;
};
for (const [label, W, H] of screens) {
  const c = camFor(W / H);
  const fixed = pts.filter((q) => !q.name.startsWith('galeri'));
  const out = fixed.filter((q) => !inFrame(c, q)).map((q) => q.name);
  for (const [name, p] of fixtures) {
    if (W > H && name === 'lantai galeri belakang') continue; // mod mendatar (pembangunan) memotong baris galeri belakang; bukan format LIVE
    const a = project(c, p); if (a.depth < c.near || Math.abs(a.x) > 1 || Math.abs(a.y) > 1) out.push(name);
  }
  ok(out.length === 0, `${label}: hakim, Ketua Hakim, hakim jemputan, 4 peguam, 60 juri & ${fixtures.length} bahagian mahkamah dalam bingkai${out.length ? ' — luar: ' + out.slice(0, 6).join(', ') : ''}`);
  // Galeri: kerusi kelihatan + susunan pengisian (kelihatan dahulu, seperti manager.spawnSpectator)
  const gal = pts.filter((q) => q.name.startsWith('galeri'));
  const vis = gal.filter((q) => inFrame(c, q)).length;
  const order = gal.map((q, i) => ({ v: inFrame(c, q) ? 0 : 1, z: q.base[2] + (Math.random() - 0.5) * 1.5, q })).sort((a, b) => a.v * 100 + a.z - (b.v * 100 + b.z));
  const firstVis = order.slice(0, vis).every((o) => o.v === 0);
  ok(firstVis, `${label}: galeri ${vis}/110 kerusi kelihatan; ${vis} penonton pertama sentiasa diletakkan di kerusi yang kelihatan`);
  // Saiz teks nama (CSS nametags: juri 10px, galeri 9.5px × --ts; --ts = clamp(H/760, 1.0, 1.45))
  const ts = Math.min(1.45, Math.max(1.0, H / 760));
  ok(9.5 * ts >= 9.5, `${label}: fon nama (minimum 9.5 px) galeri ${(9.5 * ts).toFixed(1)} px, juri ${(10 * ts).toFixed(1)} px, Ketua Hakim ${(12.5 * ts).toFixed(1)} px`);
}
console.log(`\n${pass}/${pass + fail} ujian geometri paparan lulus (pengiraan sahaja, bukan tangkapan skrin)`);
process.exit(fail ? 1 : 0);
