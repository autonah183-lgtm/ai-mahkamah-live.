/*
 * Susun atur mahkamah (unit = meter). Paksi: y ke atas, pentas hakim di -z,
 * kamera tetap di +z (belakang galeri) memandang ke hadapan mahkamah.
 * Semua kedudukan kerusi dieksport supaya Fasa 2 (avatar & interaksi) boleh
 * meletakkan watak terus pada tempat duduk yang betul.
 */

export const ROOM = { halfW: 10, zFront: -17, zBack: 17, h: 11, wallT: 0.3 };
export const INNER = { x: ROOM.halfW - ROOM.wallT / 2, zFront: ROOM.zFront + ROOM.wallT / 2, zBack: ROOM.zBack - ROOM.wallT / 2 };

// Pentas utama (dais) & meja hakim
export const DAIS = { w: 13.6, h: 1.4, zFront: -10.6, zBack: INNER.zFront };
export const BENCH = { w: 12.6, z: -11.25, d: 0.9, h: 1.15 };

// Empat kerusi hakim di atas pentas
export const JUDGE_SEATS = [-5.1, -1.7, 1.7, 5.1].map((x, i) => ({
  id: 'hakim-' + (i + 1), x, y: DAIS.h, z: -12.55, facing: 0,
}));

// Ruang Ketua Hakim berdiri (tengah, di hadapan pentas)
export const CHIEF = { x: 0, z: -7.75, lecternZ: -6.85, floorY: 0.3 };

// Tempat khas hakim jemputan (sebelah kanan Ketua Hakim)
export const GUEST = { x: 3.95, z: -7.9, floorY: 0.27 };
export const GUEST_SEAT = { id: 'hakim-jemputan', x: GUEST.x, y: GUEST.floorY, z: GUEST.z - 0.15, facing: 0 };

export const REGISTRAR = { x: -3.95, z: -8.3 };
export const WITNESS = { x: -7.5, z: -7.2 };
export const DOCK = { x: 7.5, z: -7.2 };

// Meja peguam kiri & kanan
export const LAWYER_TABLES = [
  { id: 'pendakwa', label: 'PENDAKWA RAYA', x: -5.3, z: -4.2, w: 3.6, d: 1.2 },
  { id: 'pembela', label: 'PEGUAM BELA', x: 5.3, z: -4.2, w: 3.6, d: 1.2 },
];
export const LAWYER_SEATS = LAWYER_TABLES.flatMap((t) =>
  [-0.85, 0.85].map((dx, i) => ({ id: `${t.id}-${i + 1}`, side: t.id, x: t.x + dx, y: 0, z: t.z + 0.95, facing: Math.PI }))
);

// Ruang juri rakyat (5 baris x 12 = 60 kerusi, bertingkat)
export const JURY = { rows: 5, cols: 12, spacing: 1.08, z0: -0.6, dz: 1.4, rise: 0.32, frontZ: -1.5, halfW: 6.95 };
export const JURY_SEATS = [];
for (let r = 0; r < JURY.rows; r++) {
  for (let c = 0; c < JURY.cols; c++) {
    JURY_SEATS.push({
      id: `juri-${r + 1}-${c + 1}`, row: r, col: c,
      x: (c - (JURY.cols - 1) / 2) * JURY.spacing, y: r * JURY.rise, z: JURY.z0 + r * JURY.dz, facing: Math.PI,
    });
  }
}
export const JURY_REAR_Z = JURY.z0 + (JURY.rows - 1) * JURY.dz + JURY.dz / 2 + 0.05;

// Penghadang (bar) antara mahkamah dan galeri awam
export const BAR_Z = 6.6;

// Galeri penonton (5 baris bertingkat, dua blok dengan lorong tengah)
export const GALLERY = { rows: 5, z0: 8.0, dz: 1.3, rise: 0.4, xIn: 1.2, xOut: 9.4 };
export const GALLERY_SEATS = [];
for (let r = 0; r < GALLERY.rows; r++) {
  for (const s of [-1, 1]) {
    for (let x = GALLERY.xIn + 0.4; x < GALLERY.xOut - 0.2; x += 0.75) {
      GALLERY_SEATS.push({ id: `galeri-${r + 1}-${s < 0 ? 'k' : 'n'}-${GALLERY_SEATS.length}`, x: s * x, y: r * GALLERY.rise, z: GALLERY.z0 + r * GALLERY.dz, facing: Math.PI });
    }
  }
}

// Pintu
export const DOORS = {
  masuk: { label: 'PINTU MASUK', x: -8.4, z: INNER.zFront, facing: 0 },
  hakim: { label: 'BILIK HAKIM', x: 8.4, z: INNER.zFront, facing: 0 },
  utama: { label: 'PINTU UTAMA', x: 0, z: INNER.zBack, facing: Math.PI },
};

export const CHANDELIERS = [-11, -3, 5];
// Chandelier dalam dua barisan (x = ±4) supaya tidak menghalang lambang keadilan dari kamera
export const CHANDELIER_X = [-4, 4];
export const PILLAR_Z = [-13, -7, -1, 5, 11];
export const WINDOW_Z = [-10, -4, 2, 8, 14];

// Pratetap kualiti grafik
export const QUALITY = {
  low:    { label: 'Rendah',    maxPR: 1.0, shadows: false, shadowSize: 0,    points: 1, spots: 1, aniso: 2, dust: false },
  medium: { label: 'Sederhana', maxPR: 1.5, shadows: true,  shadowSize: 1024, points: 3, spots: 1, aniso: 4, dust: true },
  high:   { label: 'Tinggi',    maxPR: 2.0, shadows: true,  shadowSize: 2048, points: 3, spots: 2, aniso: 8, dust: true },
};

export function detectQuality(isMobile) {
  const mem = navigator.deviceMemory || 8;
  const cores = navigator.hardwareConcurrency || 8;
  if (mem <= 3 || cores <= 4) return 'low';
  return isMobile ? 'medium' : 'high';
}
