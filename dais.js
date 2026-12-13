/* Pentas utama hakim, empat kerusi hakim, ruang Ketua Hakim berdiri & tempat hakim jemputan. */
import * as THREE from 'three';
import { DAIS, BENCH, JUDGE_SEATS, CHIEF, GUEST, REGISTRAR } from '../config.js';
import { swivelChair, mic, bankerLamp, papers, deskTable, stanchion, laptop } from './kit.js';

export function buildDais({ b, M, glows, scene }) {
  const { w, h, zFront, zBack } = DAIS;
  const d = zFront - zBack;
  const zc = (zFront + zBack) / 2;

  /* ---- Pentas tinggi ---- */
  b.box('walnut', w, h, d, 0, h / 2, zc);
  b.box('panel', w, h - 0.22, 0.05, 0, (h - 0.22) / 2 + 0.2, zFront + 0.025, { uv: 1.2 });
  b.box('marbleGreen', w + 0.04, 0.2, 0.08, 0, 0.1, zFront + 0.04);
  b.box('gold', w + 0.02, 0.03, 0.04, 0, h - 0.015, zFront + 0.03);
  for (const s of [-1, 1]) b.box('panel', 0.05, h - 0.22, d, s * (w / 2 + 0.025), (h - 0.22) / 2 + 0.2, zc, { uv: 1.2 });
  b.box('carpet', w - 0.1, 0.02, d - 0.1, 0, h + 0.01, zc, { cast: false });

  // Tangga sisi pentas (ke pintu bilik hakim & pintu masuk)
  const stairZ = -12.9;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const sh = ((3 - i) * h) / 4;
      const x = s * (w / 2 + 0.16 + i * 0.32);
      b.box('walnut', 0.32, sh, 1.3, x, sh / 2, stairZ);
      b.box('carpet', 0.3, 0.015, 1.26, x, sh + 0.008, stairZ, { cast: false });
    }
    for (const dz of [-0.62, 0.62]) {
      b.rod('brass', [s * (w / 2 + 0.05), h + 0.9, stairZ + dz], [s * (w / 2 + 1.0), h / 4 + 0.9, stairZ + dz], 0.022);
      b.cyl('brass', 0.022, 0.022, 0.9, s * (w / 2 + 1.0), h / 4 + 0.45, stairZ + dz, { seg: 6 });
    }
  }

  /* ---- Meja hakim (bench) ---- */
  const y0 = h;
  const { w: bw, z: bz, d: bd, h: bh } = BENCH;
  const top = y0 + bh + 0.07;
  b.box('walnut', bw, bh, bd, 0, y0 + bh / 2, bz);
  b.box('panel', bw, bh - 0.12, 0.04, 0, y0 + (bh - 0.12) / 2 + 0.04, bz + bd / 2 + 0.02, { uv: 1.15 });
  b.box('walnutDark', bw + 0.3, 0.07, bd + 0.25, 0, y0 + bh + 0.035, bz + 0.05);
  b.box('gold', bw + 0.31, 0.025, 0.03, 0, y0 + bh + 0.035, bz + 0.05 + (bd + 0.25) / 2);
  // Puncak tengah bench
  b.box('walnutDark', 2.6, 0.55, 0.22, 0, top + 0.275, bz - 0.25);
  b.box('gold', 2.64, 0.04, 0.25, 0, top + 0.57, bz - 0.25);
  b.sign('MAHKAMAH JENAYAH', 2.3, 0.3, 0, top + 0.3, bz - 0.135, 0, 'gold');

  const roman = ['I', 'II', 'III', 'IV'];
  JUDGE_SEATS.forEach((s, i) => {
    b.sign('HAKIM ' + roman[i], 1.05, 0.2, s.x, y0 + 0.72, bz + bd / 2 + 0.045, 0, 'brass');
    mic(b, s.x + 0.28, top, bz - 0.05, Math.PI);
    bankerLamp(b, glows, s.x - 0.48, top, bz + 0.05);
    papers(b, s.x - 0.02, top, bz - 0.1, 3, 0.1);
    b.group(s.x, s.y, s.z, 0, () => swivelChair(b, 'leatherRed', { back: 1.3, w: 0.72 }));
  });

  /* ---- Ruang Ketua Hakim berdiri ---- */
  b.cyl('marbleGreen', 1.7, 1.75, 0.15, CHIEF.x, 0.075, CHIEF.z, { seg: 48 });
  b.cyl('marbleWhite', 1.4, 1.4, 0.15, CHIEF.x, 0.225, CHIEF.z, { seg: 48 });
  b.torus('gold', 1.4, 0.03, CHIEF.x, 0.3, CHIEF.z, { rx: Math.PI / 2, tseg: 64 });
  b.torus('gold', 1.72, 0.025, CHIEF.x, 0.15, CHIEF.z, { rx: Math.PI / 2, tseg: 64 });
  b.cyl('carpet', 0.9, 0.9, 0.01, CHIEF.x, 0.305, CHIEF.z, { seg: 40, cast: false });

  // Rostrum (lectern) menghadap mahkamah
  const lz = CHIEF.lecternZ;
  const ly = CHIEF.floorY;
  b.group(CHIEF.x, ly, lz, 0, () => {
    b.box('walnut', 0.95, 1.05, 0.5, 0, 0.525, 0);
    b.box('panel', 0.85, 0.95, 0.03, 0, 0.5, 0.265, { uv: 0.95 });
    b.box('walnutDark', 1.08, 0.06, 0.66, 0, 1.08, -0.02);
    b.box('gold', 1.1, 0.02, 0.02, 0, 1.08, 0.32);
    b.box('marbleGreen', 1.02, 0.08, 0.56, 0, 0.04, 0);
    b.cyl('gold', 0.17, 0.17, 0.025, 0, 0.74, 0.29, { rx: Math.PI / 2, seg: 24 });
    b.torus('gold', 0.2, 0.012, 0, 0.74, 0.29, { tseg: 24 });
    b.sign('KETUA HAKIM', 0.78, 0.15, 0, 0.42, 0.283, 0, 'gold');
    b.box('bookRed', 0.32, 0.04, 0.24, -0.22, 1.13, -0.05, { ry: 0.1 });
    mic(b, -0.32, 1.11, 0.15, Math.PI);
  });

  // Tukul hakim (objek berasingan supaya boleh dianimasikan pada Fasa 2)
  const gavel = new THREE.Group();
  gavel.name = 'tukul-hakim';
  gavel.position.set(CHIEF.x + 0.22, ly + 1.11, lz - 0.05);
  const block = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.04, 20), M.walnutDark);
  block.position.y = 0.02;
  const hammer = new THREE.Group();
  hammer.name = 'kepala-tukul';
  hammer.position.set(0.02, 0.06, -0.12);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.016, 0.28, 8), M.walnutDark);
  handle.rotation.x = Math.PI / 2;
  handle.position.z = 0.0;
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.17, 14), M.walnutDark);
  head.rotation.z = Math.PI / 2;
  head.position.z = 0.15;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.025, 14), M.gold);
  band.rotation.z = Math.PI / 2;
  band.position.z = 0.15;
  hammer.add(handle, head, band);
  gavel.add(block, hammer);
  gavel.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  scene.add(gavel);

  /* ---- Tempat khas hakim jemputan ---- */
  b.group(GUEST.x, 0, GUEST.z, 0, () => {
    b.cyl('marbleWhite', 1.05, 1.1, 0.25, 0, 0.125, 0, { seg: 40 });
    b.torus('gold', 1.06, 0.025, 0, 0.25, 0, { rx: Math.PI / 2, tseg: 48 });
    b.cyl('carpetBlue', 0.9, 0.9, 0.012, 0, 0.256, 0, { seg: 36, cast: false });
    b.group(0, GUEST.floorY, -0.15, 0, () => swivelChair(b, 'leatherBlue', { back: 1.35, w: 0.74 }));
    // Meja sisi kecil dengan papan nama
    b.box('walnutDark', 0.5, 0.05, 0.4, 0.78, 0.27 + 0.62, 0.1);
    b.cyl('brass', 0.03, 0.03, 0.6, 0.78, 0.27 + 0.3, 0.1, { seg: 8 });
    b.cyl('brass', 0.14, 0.16, 0.03, 0.78, 0.27 + 0.015, 0.1, { seg: 14 });
    b.sign('HAKIM JEMPUTAN', 1.5, 0.24, 0, 0.13, 1.115, 0, 'gold');
    stanchion(b, -0.95, 1.0);
    stanchion(b, 0.95, 1.0);
    b.rod('carpet', [-0.95, 0.9, 1.0], [0, 0.78, 1.05], 0.022);
    b.rod('carpet', [0, 0.78, 1.05], [0.95, 0.9, 1.0], 0.022);
  });

  /* ---- Meja pendaftar mahkamah (simetri di kiri) ---- */
  b.group(REGISTRAR.x, 0, REGISTRAR.z, Math.PI, () => {
    deskTable(b, 2.2, 0.9);
    b.group(0, 0, 0.8, Math.PI, () => swivelChair(b, 'leatherBlack', { back: 0.8 }));
    b.sign('PENDAFTAR', 1.2, 0.2, 0, 0.5, -0.47, Math.PI, 'brass');
    laptop(b, 0.3, 0.79, 0.1, 0);
    papers(b, -0.5, 0.79, 0.05, 4, -0.2);
  });

  return { gavel, hammer };
}
