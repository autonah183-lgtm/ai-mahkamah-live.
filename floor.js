/* Lantai mahkamah: permaidani, meja peguam, kandang saksi & tertuduh, ruang juri, penghadang & galeri. */
import {
  INNER, LAWYER_TABLES, WITNESS, DOCK, JURY, JURY_SEATS, JURY_REAR_Z, BAR_Z, GALLERY,
} from '../config.js';
import { swivelChair, theatreSeat, pew, deskTable, mic, papers, laptop } from './kit.js';

export function buildFloor({ b }) {
  const NC = { cast: false };

  /* ---- Permaidani ---- */
  b.box('carpet', 13.4, 0.02, 8.9, 0, 0.01, -6.1, NC);
  b.box('gold', 13.5, 0.022, 0.06, 0, 0.011, -10.55, NC);
  b.box('gold', 13.5, 0.022, 0.06, 0, 0.011, -1.65, NC);
  const aisleLen = INNER.zBack - BAR_Z;
  b.box('carpet', 1.9, 0.02, aisleLen, 0, 0.01, BAR_Z + aisleLen / 2, NC);

  /* ---- Meja peguam kiri & kanan ---- */
  for (const t of LAWYER_TABLES) {
    b.group(t.x, 0, t.z, 0, () => {
      deskTable(b, t.w, t.d);
      for (const dx of [-0.85, 0.85]) {
        b.group(dx, 0, 0.95, Math.PI, () => swivelChair(b, 'leatherBlack', { back: 0.85 }));
        mic(b, dx + 0.3, 0.79, -0.4, 0);
        papers(b, dx - 0.15, 0.79, 0.05, 3, dx * 0.2);
      }
      laptop(b, -0.85 + 0.05, 0.79, 0.2, 0);
      b.sign(t.label, 1.5, 0.22, 0, 0.92, -0.35, 0, 'brass', { rx: -0.25 });
      b.box('walnutDark', 1.56, 0.05, 0.12, 0, 0.815, -0.33);
    });
  }

  /* ---- Kandang saksi ---- */
  b.group(WITNESS.x, 0, WITNESS.z, 0, () => {
    const W = 1.9, D = 1.7, fh = 0.3, wh = 1.05;
    b.box('walnut', W, fh, D, 0, fh / 2, 0);
    b.box('carpet', W - 0.1, 0.015, D - 0.1, 0, fh + 0.008, 0, NC);
    b.box('panel', W, wh, 0.08, 0, fh + wh / 2, D / 2 - 0.04, { uv: 1 });
    for (const s of [-1, 1]) {
      b.box('panel', 0.08, wh, D, s * (W / 2 - 0.04), fh + wh / 2, 0, { uv: 1 });
      b.box('walnutDark', 0.14, 0.06, D + 0.04, s * (W / 2 - 0.04), fh + wh + 0.03, 0);
    }
    b.box('walnutDark', W + 0.06, 0.06, 0.14, 0, fh + wh + 0.03, D / 2 - 0.04);
    b.box('walnut', 0.8, 0.15, 0.3, 0, 0.075, -D / 2 - 0.15);
    b.sign('SAKSI', 0.9, 0.22, 0, fh + wh * 0.62, D / 2 + 0.005, 0, 'brass');
    mic(b, 0.45, fh + wh + 0.06, D / 2 - 0.06, Math.PI);
  });

  /* ---- Kandang tertuduh ---- */
  b.group(DOCK.x, 0, DOCK.z, 0, () => {
    const W = 2.4, D = 1.9, fh = 0.3, wh = 0.95, top = 2.15;
    b.box('walnut', W, fh, D, 0, fh / 2, 0);
    b.box('carpet', W - 0.1, 0.015, D - 0.1, 0, fh + 0.008, 0, NC);
    b.box('panel', W, wh, 0.08, 0, fh + wh / 2, D / 2 - 0.04, { uv: 1 });
    for (const s of [-1, 1]) b.box('panel', 0.08, wh, D, s * (W / 2 - 0.04), fh + wh / 2, 0, { uv: 1 });
    const y1 = fh + wh, y2 = top;
    for (let i = 0; i <= 10; i++) {
      const x = -W / 2 + 0.06 + (i * (W - 0.12)) / 10;
      b.cyl('brass', 0.016, 0.016, y2 - y1, x, (y1 + y2) / 2, D / 2 - 0.04, { seg: 6 });
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i <= 7; i++) {
        const z = -D / 2 + 0.06 + (i * (D - 0.12)) / 7;
        b.cyl('brass', 0.016, 0.016, y2 - y1, s * (W / 2 - 0.04), (y1 + y2) / 2, z, { seg: 6 });
      }
      b.rod('brass', [s * (W / 2 - 0.04), y2, -D / 2], [s * (W / 2 - 0.04), y2, D / 2 - 0.04], 0.03);
      b.rod('brass', [s * (W / 2 - 0.04), y1, -D / 2], [s * (W / 2 - 0.04), y1, D / 2 - 0.04], 0.035);
    }
    b.rod('brass', [-W / 2 + 0.04, y2, D / 2 - 0.04], [W / 2 - 0.04, y2, D / 2 - 0.04], 0.03);
    b.rod('brass', [-W / 2 + 0.04, y1, D / 2 - 0.04], [W / 2 - 0.04, y1, D / 2 - 0.04], 0.035);
    b.sign('KANDANG TERTUDUH', 1.6, 0.22, 0, fh + wh * 0.6, D / 2 + 0.005, 0, 'brass');
  });

  /* ---- Ruang juri rakyat: 5 baris x 12 kerusi, bertingkat ---- */
  const J = JURY;
  const jw = J.halfW * 2;
  for (let r = 1; r < J.rows; r++) {
    const z = J.z0 + r * J.dz, ph = r * J.rise;
    b.box('walnut', jw - 0.2, ph, J.dz, 0, ph / 2, z);
    b.box('carpet', jw - 0.25, 0.012, J.dz - 0.04, 0, ph + 0.006, z, NC);
    b.box('gold', jw - 0.2, 0.02, 0.03, 0, ph - 0.01, z - J.dz / 2 - 0.01, NC);
  }
  const row0End = J.z0 + J.dz / 2;
  b.box('carpet', jw - 0.25, 0.012, row0End - J.frontZ, 0, 0.022, (row0End + J.frontZ) / 2, NC);
  // Dinding hadapan, sisi bertingkat & belakang
  b.box('panel', jw, 1.0, 0.1, 0, 0.5, J.frontZ, { uv: 1 });
  b.box('walnutDark', jw + 0.08, 0.06, 0.18, 0, 1.03, J.frontZ);
  b.box('gold', jw + 0.08, 0.02, 0.02, 0, 0.95, J.frontZ + 0.06);
  for (const s of [-1, 1]) {
    for (let r = 0; r < J.rows; r++) {
      const sh = r * J.rise + 1.0;
      const z0 = r === 0 ? J.frontZ : J.z0 + r * J.dz - J.dz / 2;
      const z1 = J.z0 + r * J.dz + J.dz / 2;
      b.box('panel', 0.1, sh, z1 - z0, s * J.halfW, sh / 2, (z0 + z1) / 2, { uv: 1 });
      b.box('walnutDark', 0.18, 0.06, z1 - z0, s * J.halfW, sh + 0.03, (z0 + z1) / 2);
    }
  }
  const rearH = (J.rows - 1) * J.rise + 1.0;
  b.box('panel', jw, rearH, 0.1, 0, rearH / 2, JURY_REAR_Z, { uv: 1.1 });
  b.box('walnutDark', jw + 0.08, 0.07, 0.2, 0, rearH + 0.035, JURY_REAR_Z);
  b.sign('JURI RAKYAT', 3.0, 0.4, 0, rearH - 0.42, JURY_REAR_Z + 0.055, 0, 'gold');
  for (const s of JURY_SEATS) b.group(s.x, s.y, s.z, s.facing, () => theatreSeat(b, 'leatherGreen'));

  /* ---- Penghadang (bar) dengan pintu pagar tengah ---- */
  for (const s of [-1, 1]) {
    const x0 = 1.0, x1 = INNER.x - 0.05, len = x1 - x0, cx = (s * (x0 + x1)) / 2;
    b.box('walnutDark', len, 0.12, 0.24, cx, 0.06, BAR_Z);
    b.box('walnutDark', len, 0.08, 0.18, cx, 1.0, BAR_Z);
    b.box('gold', len, 0.02, 0.03, cx, 1.05, BAR_Z);
    for (let x = x0 + 0.2; x < x1 - 0.05; x += 0.28) b.cyl('walnut', 0.028, 0.034, 0.84, s * x, 0.54, BAR_Z, { seg: 8 });
    b.box('walnutDark', 0.16, 1.15, 0.16, s * x0, 0.575, BAR_Z);
    b.sphere('gold', 0.07, s * x0, 1.21, BAR_Z, { seg: 12, rseg: 8 });
    b.box('panel', 0.88, 0.85, 0.05, s * 0.5, 0.5, BAR_Z, { uv: 0.9 });
    b.box('walnutDark', 0.9, 0.05, 0.08, s * 0.5, 0.95, BAR_Z);
  }

  /* ---- Galeri penonton bertingkat ---- */
  const G = GALLERY;
  const blockW = INNER.x - 0.05 - 1.1;
  const blockX = 1.1 + blockW / 2;
  for (let r = 0; r < G.rows; r++) {
    const z = G.z0 + r * G.dz, ph = r * G.rise;
    for (const s of [-1, 1]) {
      if (r > 0) {
        b.box('walnut', blockW, ph, G.dz, s * blockX, ph / 2, z);
        b.box('carpet', blockW - 0.05, 0.012, G.dz - 0.04, s * blockX, ph + 0.006, z, NC);
        b.box('gold', blockW, 0.02, 0.03, s * blockX, ph - 0.01, z - G.dz / 2 - 0.01, NC);
      }
      const len = G.xOut - G.xIn;
      b.group(s * (G.xIn + len / 2), ph, z, Math.PI, () => pew(b, len));
    }
  }
}
