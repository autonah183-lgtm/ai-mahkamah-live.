/*
 * Kamera utama TETAP. Tiada kawalan orbit, tiada third-person.
 *
 * Fasa 3 (zum keluar): kamera diletakkan di BELAKANG dinding belakang mahkamah,
 * dan satah dekat (near plane) dikira supaya dinding belakang & pintu utama
 * dipotong keluar dari pandangan. Hasilnya pandangan lebih luas tanpa kanta
 * "fisheye": siling, lambang, pentas, peguam, juri dan galeri semuanya kelihatan.
 */
import * as THREE from 'three';
import { INNER, ROOM } from './config.js';

const PRESETS = {
  // Menegak 9:16 (TikTok LIVE): siling di ~10% atas (kawasan info hos),
  // pentas & Ketua Hakim di sepertiga atas, juri di tengah, galeri di bawah.
  portrait: { pos: new THREE.Vector3(0, 10.35, 18.6), pitch: -31, baseFov: 76, baseAspect: 9 / 16, minFov: 76, maxFov: 84 },
  // Mendatar (desktop / pembangunan)
  landscape: { pos: new THREE.Vector3(0, 8.6, 18.6), pitch: -21, baseFov: 54, baseAspect: 16 / 9, minFov: 54, maxFov: 66 },
};

const WALL_OUTER_Z = ROOM.zBack + ROOM.wallT / 2; // 17.15

export class FixedCamera {
  constructor() {
    this.camera = new THREE.PerspectiveCamera(60, 9 / 16, 0.1, 120);
    this.camera.name = 'kamera-utama';
    this.layout = '';
  }

  setAspect(aspect) {
    const p = aspect < 0.85 ? PRESETS.portrait : PRESETS.landscape;
    this.layout = p === PRESETS.portrait ? 'menegak' : 'mendatar';

    // Kekalkan lebar pandangan mendatar apabila nisbah skrin berubah
    const halfW = Math.tan(THREE.MathUtils.degToRad(p.baseFov / 2)) * p.baseAspect;
    const fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(halfW / aspect)), p.minFov, p.maxFov);

    const pr = THREE.MathUtils.degToRad(p.pitch);
    const cam = this.camera;
    cam.fov = fov;
    cam.aspect = aspect;
    cam.position.copy(p.pos);
    cam.lookAt(p.pos.x, p.pos.y + Math.sin(pr), p.pos.z - Math.cos(pr));

    // Satah dekat: cukup jauh untuk memotong dinding belakang pada sinar paling
    // curam di tepi bawah bingkai, tetapi tidak memotong isi mahkamah.
    const t = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const dz = -Math.cos(pr) - t * Math.sin(pr); // komponen z sinar tepi bawah (setiap unit jarak paksi)
    let near = 0.1;
    if (p.pos.z > INNER.zBack && dz < 0) near = (WALL_OUTER_Z - p.pos.z) / dz + 0.08;
    cam.near = THREE.MathUtils.clamp(near, 0.1, 4.5);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
}
