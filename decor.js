/* Hiasan dalaman: latar baldu, lambang keadilan, rak buku, pintu, jam, skrin, chandelier, lampu dinding, pokok. */
import * as THREE from 'three';
import { ROOM, INNER, DAIS, DOORS, CHANDELIERS, CHANDELIER_X, PILLAR_Z } from '../config.js';
import { rand } from '../textures.js';

export function buildDecor(ctx) {
  const { b } = ctx;
  backdrop(b);
  emblem(b);
  for (const s of [-1, 1]) bookshelf(b, s * 5.85, INNER.zFront + 0.25, 1.6, 3.2, s);
  for (const key of Object.keys(DOORS)) door(b, DOORS[key]);
  for (const z of CHANDELIERS) for (const x of CHANDELIER_X) chandelier(ctx, x, z);
  for (const s of [-1, 1]) for (const z of PILLAR_Z) sconce(ctx, s, z);
  plant(b, -9.2, -9.6);
  plant(b, 9.2, -9.6);
  plant(b, -9.3, 5.8);
  plant(b, 9.3, 5.8);
  const clock = makeClock(ctx, DOORS.masuk.x, 6.5, INNER.zFront + 0.06);
  const screen = makeScreen(ctx, DOORS.hakim.x, 6.5, INNER.zFront + 0.08);
  return { clock, screen };
}

/* Latar baldu biru tua berbingkai emas di belakang pentas */
function backdrop(b) {
  const z = INNER.zFront + 0.13;
  const y0 = DAIS.h, top = 10.0, w = 9.2;
  const h = top - y0, yc = y0 + h / 2;
  b.box('velvet', w, h, 0.05, 0, yc, z, { cast: false });
  b.box('gold', w + 0.28, 0.14, 0.1, 0, top + 0.07, z + 0.02);
  for (const s of [-1, 1]) {
    b.box('gold', 0.14, h, 0.1, s * (w / 2 + 0.07), yc, z + 0.02);
    b.box('walnutDark', 0.3, h + 0.3, 0.14, s * (w / 2 + 0.29), yc + 0.15, z);
  }
  b.box('walnutDark', w + 0.9, 0.35, 0.3, 0, top + 0.3, z + 0.05);
}

/* Lambang keadilan: neraca emas, sinar & cincin (reka bentuk asli) */
function emblem(b) {
  const cz = INNER.zFront + 0.2;
  b.group(0, 6.9, cz, 0, () => {
    b.cyl('walnutDark', 2.2, 2.2, 0.08, 0, 0, 0, { rx: Math.PI / 2, seg: 48, cast: false });
    b.torus('gold', 2.15, 0.06, 0, 0, 0.05, { tseg: 64, rseg: 10 });
    b.torus('gold', 1.8, 0.025, 0, 0, 0.05, { tseg: 64 });
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const len = i % 2 ? 0.42 : 0.68;
      const rc = 1.05 + len / 2;
      b.box('gold', 0.045, len, 0.025, Math.cos(a) * rc, Math.sin(a) * rc, 0.06, { rz: a - Math.PI / 2, cast: false });
    }
    const zf = 0.14;
    b.cyl('gold', 0.05, 0.06, 1.85, 0, -0.08, zf, { seg: 12 });
    b.cyl('gold', 0.3, 0.42, 0.12, 0, -1.0, zf, { seg: 24 });
    b.cyl('gold', 0.2, 0.3, 0.1, 0, -0.9, zf, { seg: 24 });
    b.sphere('gold', 0.1, 0, 0.92, zf, { seg: 14, rseg: 10 });
    b.box('gold', 1.95, 0.06, 0.06, 0, 0.7, zf);
    for (const s of [-1, 1]) {
      b.sphere('gold', 0.055, s * 0.98, 0.7, zf, { seg: 10, rseg: 6 });
      b.cyl('gold', 0.36, 0.2, 0.08, s * 0.98, -0.36, zf, { seg: 24 });
      b.rod('gold', [s * 0.98, 0.7, zf], [s * 0.98 - 0.32, -0.33, zf], 0.008, { seg: 4 });
      b.rod('gold', [s * 0.98, 0.7, zf], [s * 0.98 + 0.32, -0.33, zf], 0.008, { seg: 4 });
    }
  });
  b.sign('KEADILAN · KEBENARAN · INTEGRITI', 5.2, 0.42, 0, 4.25, cz + 0.02, 0, 'gold');
}

/* Rak buku undang-undang di atas pentas */
function bookshelf(b, x, z, w, h, seed) {
  const r = rand(77 + seed * 13);
  const books = ['bookRed', 'bookGreen', 'bookBlue', 'bookTan'];
  b.group(x, DAIS.h, z, 0, () => {
    const d = 0.42;
    b.box('walnutDark', w, h, 0.03, 0, h / 2, -d / 2 + 0.015);
    for (const s of [-1, 1]) b.box('walnutDark', 0.06, h, d, s * (w / 2 - 0.03), h / 2, 0);
    b.box('walnutDark', w + 0.1, 0.1, d + 0.08, 0, h + 0.05, 0.02);
    b.box('gold', w + 0.1, 0.02, 0.02, 0, h, d / 2 + 0.06);
    const n = 5;
    for (let i = 0; i <= n; i++) {
      const y = 0.06 + (i * (h - 0.12)) / n;
      b.box('walnut', w - 0.1, 0.035, d - 0.04, 0, y, 0);
      if (i === n) break;
      let bx = -w / 2 + 0.09;
      while (bx < w / 2 - 0.12) {
        const bw = 0.035 + r() * 0.05;
        const bh = ((h - 0.12) / n) * (0.6 + r() * 0.28);
        if (r() < 0.07) { bx += 0.07; continue; }
        b.box(books[(r() * 4) | 0], bw, bh, 0.24 + r() * 0.06, bx + bw / 2, y + 0.018 + bh / 2, 0.02, { cast: false });
        bx += bw + 0.004;
      }
    }
  });
}

/* Pintu berkembar dengan bingkai marmar & papan tanda */
function door(b, cfg) {
  const off = cfg.z < 0 ? 0.04 : -0.04;
  b.group(cfg.x, 0, cfg.z + off, cfg.facing, () => {
    for (const s of [-1, 1]) {
      b.box('marbleGreen', 0.3, 3.9, 0.25, s * 1.25, 1.95, 0.1);
      b.box('panel', 1.08, 3.8, 0.08, s * 0.55, 1.9, 0.08, { uv: 1.1 });
      b.cyl('brass', 0.018, 0.018, 0.45, s * 0.12, 1.2, 0.15, { seg: 8 });
      b.box('gold', 0.98, 0.2, 0.01, s * 0.55, 0.15, 0.125, { cast: false });
    }
    b.box('marbleGreen', 2.8, 0.35, 0.28, 0, 4.0, 0.1);
    b.box('gold', 3.0, 0.06, 0.32, 0, 4.2, 0.12);
    b.box('walnutDark', 3.1, 0.14, 0.36, 0, 4.3, 0.12);
    b.sign(cfg.label, 2.2, 0.32, 0, 4.7, 0.18, 0, 'gold');
  });
}

/* Chandelier dua tingkat dengan kristal & mentol */
function chandelier({ b, glows }, x, z) {
  const H = ROOM.h;
  b.group(x, 0, z, 0, () => {
    b.cyl('gold', 0.32, 0.18, 0.08, 0, H - 0.04, 0, { seg: 20, cast: false });
    b.torus('gold', 0.6, 0.04, 0, H - 0.02, 0, { rx: Math.PI / 2, cast: false });
    b.cyl('gold', 0.025, 0.025, 1.6, 0, H - 0.8, 0, { seg: 6 });
    const cy = H - 1.8;
    b.sphere('gold', 0.22, 0, cy, 0, { seg: 16, rseg: 10 });
    b.cyl('gold', 0.06, 0.13, 0.5, 0, cy - 0.35, 0, { seg: 14 });
    b.sphere('gold', 0.08, 0, cy - 0.65, 0, { seg: 10, rseg: 6 });
    const tiers = [{ r: 1.15, y: cy - 0.15, n: 10 }, { r: 0.65, y: cy + 0.35, n: 6 }];
    for (const t of tiers) {
      b.torus('gold', t.r, 0.035, 0, t.y, 0, { rx: Math.PI / 2, tseg: 40 });
      for (let i = 0; i < t.n; i++) {
        const a = (i / t.n) * Math.PI * 2;
        const px = Math.cos(a) * t.r, pz = Math.sin(a) * t.r;
        b.rod('gold', [0, t.y + 0.05, 0], [px * 0.97, t.y, pz * 0.97], 0.016, { seg: 5 });
        b.cyl('gold', 0.06, 0.04, 0.05, px, t.y + 0.04, pz, { seg: 10 });
        b.cyl('candle', 0.024, 0.024, 0.16, px, t.y + 0.145, pz, { seg: 8 });
        b.sphere('bulb', 0.045, px, t.y + 0.26, pz, { seg: 8, rseg: 6, sy: 1.4, cast: false });
        glows.push(b.wp(px, t.y + 0.26, pz));
        b.cyl('crystal', 0, 0.035, 0.14, px * 1.01, t.y - 0.14, pz * 1.01, { seg: 6, cast: false });
        b.sphere('crystal', 0.03, px * 1.01, t.y - 0.06, pz * 1.01, { seg: 6, rseg: 4, cast: false });
      }
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      b.cyl('crystal', 0, 0.03, 0.12, Math.cos(a) * 0.4, cy - 0.32, Math.sin(a) * 0.4, { seg: 6, cast: false });
    }
  });
}

/* Lampu dinding pada tiang sisi */
function sconce({ b, glows }, side, z) {
  const x = side * (INNER.x - 0.22 - 0.02);
  b.group(x, 4.4, z, side > 0 ? -Math.PI / 2 : Math.PI / 2, () => {
    b.box('brass', 0.22, 0.38, 0.04, 0, 0, 0, { cast: false });
    b.rod('brass', [0, -0.08, 0.02], [0, 0.04, 0.24], 0.014, { seg: 6, cast: false });
    b.cyl('brass', 0.055, 0.035, 0.05, 0, 0.06, 0.25, { seg: 10, cast: false });
    b.cyl('candle', 0.022, 0.022, 0.14, 0, 0.15, 0.25, { seg: 8, cast: false });
    b.sphere('bulb', 0.04, 0, 0.27, 0.25, { seg: 8, rseg: 6, sy: 1.4, cast: false });
    glows.push(b.wp(0, 0.27, 0.25));
  });
}

/* Pokok hiasan dalam pasu */
function plant(b, x, z) {
  const r = rand(Math.round(x * 31 + z * 7));
  b.group(x, 0, z, 0, () => {
    b.cyl('pot', 0.3, 0.22, 0.55, 0, 0.275, 0, { seg: 18 });
    b.torus('gold', 0.3, 0.02, 0, 0.55, 0, { rx: Math.PI / 2, tseg: 24 });
    for (let i = 0; i < 8; i++) {
      b.sphere('foliage', 0.26 + r() * 0.18, (r() - 0.5) * 0.5, 0.85 + r() * 0.95, (r() - 0.5) * 0.5, { seg: 7, rseg: 5 });
    }
  });
}

/* Jam dinding analog yang menunjukkan masa sebenar */
function makeClock({ b, M, T, scene }, x, y, z) {
  b.cyl('walnutDark', 0.82, 0.82, 0.08, x, y, z, { rx: Math.PI / 2, seg: 48, cast: false });
  b.torus('gold', 0.76, 0.06, x, y, z + 0.06, { tseg: 64, rseg: 10, cast: false });
  b.sign('WAKTU MAHKAMAH', 1.2, 0.2, x, y - 1.05, z + 0.01, 0, 'brass');

  const group = new THREE.Group();
  group.name = 'jam-dinding';
  group.position.set(x, y, z + 0.06);
  const face = new THREE.Mesh(
    new THREE.CircleGeometry(0.72, 48),
    new THREE.MeshStandardMaterial({ map: T.clockFace, roughness: 0.35, emissive: 0xffffff, emissiveMap: T.clockFace, emissiveIntensity: 0.18 })
  );
  group.add(face);
  const hand = (len, w, mat, zz) => {
    const g = new THREE.BoxGeometry(w, len, 0.012);
    g.translate(0, len * 0.4, 0);
    const m = new THREE.Mesh(g, mat);
    m.position.z = zz;
    group.add(m);
    return m;
  };
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b130c, roughness: 0.4, metalness: 0.4 });
  const red = new THREE.MeshStandardMaterial({ color: 0xa0221c, roughness: 0.4 });
  const h = hand(0.42, 0.035, dark, 0.012);
  const m = hand(0.6, 0.024, dark, 0.026);
  const s = hand(0.64, 0.01, red, 0.04);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 16), M.gold);
  cap.rotation.x = Math.PI / 2;
  cap.position.z = 0.05;
  group.add(cap);
  scene.add(group);

  return {
    group,
    update() {
      const d = new Date();
      const sec = d.getSeconds() + d.getMilliseconds() / 1000;
      const min = d.getMinutes() + sec / 60;
      const hr = (d.getHours() % 12) + min / 60;
      const TAU = Math.PI * 2;
      s.rotation.z = -(Math.floor(sec) / 60) * TAU;
      m.rotation.z = -(min / 60) * TAU;
      h.rotation.z = -(hr / 12) * TAU;
    },
  };
}

/* Skrin maklumat di atas pintu bilik hakim */
function makeScreen({ b, T, scene }, x, y, z) {
  b.box('screenBezel', 2.75, 1.6, 0.08, x, y, z, { cast: false });
  b.box('gold', 2.8, 0.03, 0.1, x, y - 0.81, z, { cast: false });
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.56, 1.44),
    new THREE.MeshBasicMaterial({ map: T.screen.tex, toneMapped: false })
  );
  mesh.name = 'skrin-maklumat';
  mesh.position.set(x, y, z + 0.045);
  scene.add(mesh);
  return { mesh, draw: T.screen.draw };
}
