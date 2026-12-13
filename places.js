/*
 * Tempat & laluan avatar, dibaca daripada susun atur Fasa 1 (config.js) — tiada
 * objek Fasa 1 diubah. Termasuk fungsi ketinggian lantai supaya kaki sentiasa
 * berpijak (pentas, tangga, platform Ketua Hakim & hakim jemputan).
 */
import {
  DAIS, CHIEF, GUEST, GUEST_SEAT, JUDGE_SEATS, LAWYER_TABLES, LAWYER_SEATS, JURY_SEATS, GALLERY_SEATS,
} from '../config.js';

// Ketinggian kusyen tempat duduk (atas lantai kerusi) berbanding andaian klip duduk (0.52 m)
const LIFT = { chair: 0.08, theatre: 0, pew: -0.01 };

const seat = (s, kind, approach, extra = {}) => ({ ...s, kind, lift: LIFT[kind], approach, ...extra });

export const SPOTS = {
  chiefStand: { x: CHIEF.x, y: CHIEF.floorY, z: CHIEF.z + 0.3, facing: 0 },
};

// Kerusi Ketua Hakim (prop Fasa 2) di belakang ruang berdiri
export const CHIEF_CHAIR = seat({ id: 'kerusi-ketua-hakim', x: CHIEF.x, y: CHIEF.floorY, z: CHIEF.z - 0.4, facing: 0 }, 'chair', [CHIEF.x, CHIEF.z - 0.0]);

export const GUEST_SEATS = [
  seat({ ...GUEST_SEAT, label: 'Tempat khas' }, 'chair', [GUEST.x, GUEST_SEAT.z + 0.55]),
  ...JUDGE_SEATS.map((s, i) => seat({ ...s, label: 'Hakim ' + ['I', 'II', 'III', 'IV'][i] }, 'chair', [s.x, s.z + 0.5])),
];

export const LAWYER_SPOTS = LAWYER_SEATS.map((s) => {
  const t = LAWYER_TABLES.find((tb) => tb.id === s.side);
  const toCentre = Math.sign(t.x - s.x) || 1;
  return seat(s, 'chair', [s.x + toCentre * 0.62, s.z], { table: t });
});

export const JURY_SPOTS = JURY_SEATS.map((s) => seat(s, 'theatre', null));
export const GALLERY_SPOTS = GALLERY_SEATS.map((s) => seat(s, 'pew', null));

/* Ketinggian lantai pada (x, z) untuk avatar yang berjalan */
export function groundAt(x, z) {
  const ax = Math.abs(x);
  const half = DAIS.w / 2;
  if (z <= DAIS.zFront && ax <= half) return DAIS.h;
  if (ax > half && ax <= half + 0.96 && Math.abs(z + 12.9) <= 0.66) {
    const i = Math.floor((ax - half) / 0.32);
    return [1.05, 0.7, 0.35][Math.min(2, i)];
  }
  const dc = Math.hypot(x - CHIEF.x, z - CHIEF.z);
  if (dc <= 1.4) return 0.3;
  if (dc <= 1.75) return 0.15;
  if (Math.hypot(x - GUEST.x, z - GUEST.z) <= 1.08) return GUEST.floorY;
  return 0;
}

/* Laluan masuk (titik [x, z]); avatar bermula di dalam dinding supaya kelihatan keluar dari pintu */
const fromJudgeDoor = [[8.4, -17.05], [8.4, -15.6]];
export const ROUTES = {
  chief: [...fromJudgeDoor, [8.4, -10.05], [1.3, -9.65], [0.8, -8.5], [0.25, -7.5], [SPOTS.chiefStand.x, SPOTS.chiefStand.z]],
  guest(seatRef) {
    if (seatRef.id === GUEST_SEAT.id) {
      return [...fromJudgeDoor, [8.4, -9.85], [5.3, -9.75], [3.2, -9.05], [3.15, seatRef.approach[1]], seatRef.approach];
    }
    const sx = seatRef.x + 0.6;
    return [...fromJudgeDoor, [8.4, -12.9], [6.55, -12.9], [6.2, -13.35], [sx, -13.35], [sx, seatRef.approach[1]], seatRef.approach];
  },
  lawyer(spot) {
    const ax = spot.approach[0];
    if (spot.side === 'pendakwa') {
      return [[-8.4, -17.05], [-8.4, -15.6], [-8.15, -14.3], [-8.15, -10.2], [-5.8, -9.6], [-5.8, -6.0], [-7.6, -5.2], [-7.6, -2.65], [ax, -2.65], spot.approach];
    }
    return [[0, 17.05], [0, 15.6], [0, 6.1], [8.4, 6.1], [8.4, -2.65], [ax, -2.65], spot.approach];
  },
};

/* Laluan ujian "berjalan" (pergi & balik) bagi setiap peranan */
export function testWalk(role, av) {
  if (role === 'chief') {
    const s = SPOTS.chiefStand;
    return [[1.0, -7.9], [1.0, -8.85], [-1.0, -8.85], [-1.0, -7.9], [s.x, s.z]];
  }
  if (role === 'guest' && av.seat && av.seat.id === GUEST_SEAT.id) {
    const [ax, az] = av.seat.approach;
    return [[3.2, az], [3.2, -9.3], [5.2, -9.5], [3.2, -9.3], [3.2, az], [ax, az]];
  }
  if (role === 'lawyer' && av.seat) {
    const [ax, az] = av.seat.approach;
    const sx = Math.sign(ax) * 1.2;
    return [[ax, -2.65], [sx, -2.65], [sx, -5.3], [sx, -2.65], [ax, -2.65], [ax, az]];
  }
  const p = av.root.position;
  const yaw = av.root.rotation.y;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  return [[p.x + fx * 1.2, p.z + fz * 1.2], [p.x, p.z]];
}
