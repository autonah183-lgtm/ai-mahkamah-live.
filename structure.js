/* Struktur bangunan: lantai marmar, dinding kayu & plaster, tiang, tingkap, siling berpetak. */
import { ROOM, INNER, PILLAR_Z, WINDOW_Z, CHANDELIERS, CHANDELIER_X } from '../config.js';

export function buildStructure({ b }) {
  const W = ROOM.halfW, H = ROOM.h, t = ROOM.wallT;
  const D = ROOM.zBack - ROOM.zFront;
  const zc = (ROOM.zFront + ROOM.zBack) / 2;
  const NC = { cast: false };

  // Lantai, siling & dinding (tidak membuang bayang supaya cahaya kunci masuk)
  b.box('marbleFloor', W * 2, 0.1, D, 0, -0.05, zc, NC);
  b.box('ceiling', W * 2, 0.2, D, 0, H + 0.1, zc, NC);
  for (const s of [-1, 1]) b.box('plaster', t, H, D, s * W, H / 2, zc, NC);
  b.box('plaster', W * 2, H, t, 0, H / 2, ROOM.zFront, NC);
  b.box('plaster', W * 2, H, t, 0, H / 2, ROOM.zBack, NC);

  // Dinding kayu berpanel (wainscot) 3 m + rel kerusi + frieze
  const wainH = 3;
  const xi = INNER.x;
  const innerD = INNER.zBack - INNER.zFront;
  for (const s of [-1, 1]) {
    b.box('panel', 0.08, wainH, innerD, s * (xi - 0.04), wainH / 2, zc, NC);
    b.box('walnutDark', 0.12, 0.12, innerD, s * (xi - 0.06), wainH + 0.06, zc, NC);
    b.box('walnutDark', 0.14, 0.5, innerD, s * (xi - 0.07), 8.85, zc, NC);
    b.box('gold', 0.02, 0.05, innerD, s * (xi - 0.15), 8.58, zc, NC);
    b.box('walnutDark', 0.32, 0.3, innerD, s * (xi - 0.16), H - 0.15, zc, NC);
  }
  for (const z of [INNER.zFront, INNER.zBack]) {
    const dir = z < 0 ? 1 : -1;
    b.box('panel', W * 2 - 0.6, wainH, 0.08, 0, wainH / 2, z + dir * 0.04, NC);
    b.box('walnutDark', W * 2 - 0.6, 0.12, 0.12, 0, wainH + 0.06, z + dir * 0.06, NC);
    b.box('walnutDark', W * 2 - 0.6, 0.5, 0.14, 0, 8.85, z + dir * 0.07, NC);
    b.box('gold', W * 2 - 0.6, 0.05, 0.02, 0, 8.58, z + dir * 0.15, NC);
    b.box('walnutDark', W * 2 - 0.6, 0.3, 0.32, 0, H - 0.15, z + dir * 0.16, NC);
  }

  // Tiang marmar hijau dengan kapital emas
  for (const s of [-1, 1]) {
    for (const z of PILLAR_Z) {
      const x = s * (xi - 0.11);
      b.box('marbleGreen', 0.22, 8.4, 0.7, x, 4.2, z, NC);
      b.box('marbleWhite', 0.3, 0.32, 0.84, x, 0.16, z, NC);
      b.box('gold', 0.3, 0.2, 0.84, x, 8.5, z, NC);
      b.box('gold', 0.26, 0.05, 0.76, x, 0.36, z, NC);
    }
  }

  // Tingkap tinggi (clerestory) bercahaya lembut
  for (const s of [-1, 1]) {
    for (const z of WINDOW_Z) {
      const x = s * (xi - 0.03);
      const ww = 3.6, wh = 2.6, wy = 6.4;
      b.box('window', 0.03, wh, ww, x, wy, z, NC);
      b.box('walnutDark', 0.12, 0.12, ww + 0.2, s * (xi - 0.08), wy + wh / 2 + 0.06, z, NC);
      b.box('walnutDark', 0.18, 0.1, ww + 0.3, s * (xi - 0.1), wy - wh / 2 - 0.05, z, NC);
      for (const dz of [-ww / 2, -ww / 6, ww / 6, ww / 2]) b.box('walnutDark', 0.1, wh, 0.08, s * (xi - 0.07), wy, z + dz, NC);
      b.box('walnutDark', 0.1, 0.07, ww, s * (xi - 0.07), wy + 0.35, z, NC);
    }
  }

  // Siling berpetak: rasuk kayu + panel cahaya
  const beamZ = [-13, -9, -5, -1, 3, 7, 11, 15];
  const beamX = [-6, -2, 2, 6];
  for (const z of beamZ) b.box('walnutDark', W * 2 - 0.6, 0.45, 0.3, 0, H - 0.225, z, NC);
  for (const x of beamX) b.box('walnutDark', 0.3, 0.45, innerD, x, H - 0.225, zc, NC);
  const cellX = [-7.9, -4, 0, 4, 7.9];
  const cellZ = [-15, -11, -7, -3, 1, 5, 9, 13];
  for (const x of cellX) {
    for (const z of cellZ) {
      if (CHANDELIER_X.includes(x) && CHANDELIERS.includes(z)) continue; // tempat chandelier
      b.box('lightPanel', 2.0, 0.03, 2.0, x, H - 0.02, z, NC);
      b.box('gold', 2.2, 0.04, 0.06, x, H - 0.03, z - 1.07, NC);
      b.box('gold', 2.2, 0.04, 0.06, x, H - 0.03, z + 1.07, NC);
    }
  }
}
