/*
 * Kit perabot boleh guna semula. Setiap fungsi membina dalam ruang setempat
 * (asalan di lantai, depan = +z) — letakkan dengan b.group(x, y, z, putaranY, ...).
 */

/* Kerusi kulit eksekutif boleh pusing (hakim, peguam, pendaftar) */
export function swivelChair(b, mat, { back = 1.0, w = 0.62 } = {}) {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    b.box('blackMetal', 0.05, 0.05, 0.34, Math.sin(a) * 0.16, 0.05, Math.cos(a) * 0.16, { ry: a });
    b.sphere('blackMetal', 0.03, Math.sin(a) * 0.32, 0.03, Math.cos(a) * 0.32, { seg: 6, rseg: 4, cast: false });
  }
  b.cyl('steel', 0.035, 0.035, 0.36, 0, 0.25, 0, { seg: 10 });
  b.box(mat, w, 0.13, 0.58, 0, 0.49, 0.02);
  b.box(mat, w - 0.06, 0.05, 0.5, 0, 0.575, 0.04);
  b.box(mat, w, back, 0.13, 0, 0.56 + back / 2, -0.27, { rx: -0.07 });
  // Jahitan berbutang (tufting) pada sandaran
  b.box(mat, w - 0.12, back - 0.18, 0.04, 0, 0.56 + back / 2, -0.19, { rx: -0.07 });
  if (back > 0.9) b.box(mat, w * 0.8, 0.22, 0.17, 0, 0.6 + back, -0.31, { rx: -0.07 });
  for (const s of [-1, 1]) {
    b.box('steel', 0.035, 0.2, 0.035, s * (w / 2 + 0.02), 0.64, 0.04);
    b.box('walnutDark', 0.07, 0.05, 0.46, s * (w / 2 + 0.02), 0.76, 0.04);
  }
}

/* Kerusi teater tetap untuk juri */
export function theatreSeat(b, mat) {
  for (const s of [-1, 1]) {
    b.box('walnut', 0.06, 0.62, 0.58, s * 0.29, 0.31, 0);
    b.box('walnutDark', 0.08, 0.04, 0.6, s * 0.29, 0.64, 0.01);
  }
  b.box(mat, 0.52, 0.12, 0.52, 0, 0.46, 0.03);
  b.box(mat, 0.52, 0.62, 0.1, 0, 0.86, -0.24, { rx: -0.1 });
  b.box('walnut', 0.54, 0.66, 0.03, 0, 0.84, -0.3, { rx: -0.1 });
}

/* Bangku panjang bersandar (galeri awam) */
export function pew(b, len) {
  b.box('walnut', len, 0.06, 0.46, 0, 0.44, 0.02);
  b.box('leatherRed', len - 0.12, 0.04, 0.4, 0, 0.49, 0.03);
  b.box('walnut', len, 0.36, 0.04, 0, 0.24, 0.2);
  b.box('walnutDark', len, 0.62, 0.05, 0, 0.8, -0.24, { rx: -0.08 });
  b.box('walnutDark', len + 0.02, 0.05, 0.1, 0, 1.12, -0.27);
  for (const s of [-1, 1]) b.box('walnutDark', 0.07, 1.0, 0.58, s * (len / 2), 0.5, -0.02);
}

/* Meja kayu dengan panel hadapan (pengguna duduk di +z, panel di -z) */
export function deskTable(b, w, d) {
  b.box('walnutDark', w, 0.07, d, 0, 0.755, 0);
  b.box('gold', w + 0.01, 0.015, 0.02, 0, 0.735, -d / 2 + 0.005);
  b.box('panel', w - 0.1, 0.66, 0.05, 0, 0.38, -d / 2 + 0.08, { uv: 0.9 });
  for (const s of [-1, 1]) b.box('walnut', 0.07, 0.72, d - 0.1, s * (w / 2 - 0.08), 0.36, 0);
  b.box('marbleGreen', w - 0.06, 0.05, 0.12, 0, 0.025, -d / 2 + 0.08);
}

/* Mikrofon meja — menghala ke +z setempat */
export function mic(b, x, y, z, ry = 0) {
  b.group(x, y, z, ry, () => {
    b.cyl('blackMetal', 0.055, 0.06, 0.025, 0, 0.012, 0, { seg: 12 });
    b.rod('blackMetal', [0, 0.02, 0], [0, 0.26, 0.08], 0.008, { seg: 5 });
    b.rod('blackMetal', [0, 0.26, 0.08], [0, 0.3, 0.2], 0.008, { seg: 5 });
    b.cyl('blackMetal', 0.018, 0.014, 0.07, 0, 0.31, 0.23, { rx: 1.3, seg: 8 });
  });
}

/* Lampu meja klasik (tudung hijau) */
export function bankerLamp(b, glows, x, y, z) {
  b.group(x, y, z, 0, () => {
    b.cyl('brass', 0.09, 0.1, 0.03, 0, 0.015, 0, { seg: 14 });
    b.cyl('brass', 0.012, 0.012, 0.3, 0, 0.17, 0, { seg: 6 });
    b.cyl('lampGreen', 0.09, 0.09, 0.32, 0, 0.33, 0, { rz: Math.PI / 2, t0: 0, tl: Math.PI, seg: 12 });
    glows.push(b.wp(0, 0.3, 0.05));
  });
}

/* Timbunan fail / dokumen */
export function papers(b, x, y, z, n = 3, ry = 0) {
  b.group(x, y, z, ry, () => {
    for (let i = 0; i < n; i++) {
      b.box(i % 2 ? 'paper' : 'bookTan', 0.3, 0.025, 0.4, (i % 2) * 0.015, 0.0125 + i * 0.026, 0, { ry: (i - 1) * 0.06, cast: false });
    }
  });
}

/* Komputer riba terbuka, skrin menghadap +z */
export function laptop(b, x, y, z, ry = 0) {
  b.group(x, y, z, ry, () => {
    b.box('steel', 0.34, 0.018, 0.24, 0, 0.009, 0);
    b.box('screenBezel', 0.34, 0.23, 0.012, 0, 0.12, -0.13, { rx: -0.25 });
  });
}

/* Tiang tembaga berpalang tali baldu */
export function stanchion(b, x, z) {
  b.cyl('brass', 0.16, 0.18, 0.04, x, 0.02, z, { seg: 14 });
  b.cyl('brass', 0.025, 0.025, 0.95, x, 0.5, z, { seg: 8 });
  b.sphere('brass', 0.05, x, 1.0, z, { seg: 10, rseg: 6 });
}
