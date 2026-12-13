/*
 * Animasi khas mengikut kategori peranan (Fasa 5):
 *  - Tiang cahaya + gelang berwarna di kerusi baharu (3D, ringan: 2 mesh sementara)
 *  - Sepanduk "PERANAN BAHARU" di skrin (satu demi satu)
 *  - Gerak isyarat avatar: penonton melambai, juri mengangguk & angkat tangan,
 *    peguam & hakim jemputan mengangguk selepas sampai ke kerusi.
 */
import * as THREE from 'three';

const STYLE = {
  penonton: { color: 0xcfd6e0, title: 'PENONTON BAHARU', cls: 'penonton' },
  juri: { color: 0x36b3a0, title: 'JURI RAKYAT', cls: 'juri' },
  peguam: { color: 0xd0505a, title: 'PEGUAM DILANTIK', cls: 'peguam' },
  hakim: { color: 0xe0b35a, title: 'HAKIM JEMPUTAN', cls: 'hakim' },
};

export class RoleFx {
  constructor(scene, stage) {
    this.scene = scene;
    this.fx = [];
    this.ringGeo = new THREE.RingGeometry(0.35, 0.5, 40);
    this.pillarGeo = new THREE.CylinderGeometry(0.45, 0.6, 3.2, 20, 1, true);
    this.layer = document.createElement('div');
    this.layer.id = 'rolefx';
    stage.appendChild(this.layer);
    this.banners = [];
    this.showing = false;
  }

  play(role, av, name) {
    const st = STYLE[role] || STYLE.penonton;
    // Kesan di kerusi destinasi (peguam/hakim berjalan dari pintu) atau di kedudukan semasa
    const seat = (role === 'peguam' || role === 'hakim') && av.home ? av.home : null;
    const pos = seat ? new THREE.Vector3(seat.x, seat.y, seat.z) : av.root.position.clone();
    if (role !== 'penonton') this.light(pos, st.color, role === 'hakim' ? 1.4 : 1);
    if (role !== 'penonton') this.banner(st, name);

    if (role === 'penonton') {
      av.overlay('raise', { timeScale: 1.3, weight: 0.8 });
    } else if (role === 'juri') {
      av.overlay('raise', { timeScale: 1.1 });
      setTimeout(() => av.overlay('nod'), 2600);
    } else {
      // Selepas berjalan & duduk (baris gilir avatar), angguk + cahaya kedua di kerusi
      av.enqueue(async () => {
        av.overlay('nod');
        this.light(av.root.position.clone(), st.color, 0.8);
      });
    }
  }

  light(pos, color, scale = 1) {
    const ringMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(this.ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, pos.y + 0.03, pos.z);
    const pilMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const pillar = new THREE.Mesh(this.pillarGeo, pilMat);
    pillar.position.set(pos.x, pos.y + 1.6, pos.z);
    pillar.scale.setScalar(scale);
    this.scene.add(ring, pillar);
    this.fx.push({ ring, pillar, t: 0, D: 1.8, scale });
  }

  banner(st, name) {
    this.banners.push({ st, name });
    if (!this.showing) this.nextBanner();
  }

  nextBanner() {
    const b = this.banners.shift();
    if (!b) { this.showing = false; return; }
    this.showing = true;
    const el = document.createElement('div');
    el.className = `rolebanner ${b.st.cls} in`;
    const t = document.createElement('b');
    t.textContent = b.st.title;
    const n = document.createElement('span');
    n.textContent = '@' + b.name;
    el.append(t, n);
    this.layer.appendChild(el);
    requestAnimationFrame(() => el.classList.remove('in'));
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => { el.remove(); this.nextBanner(); }, 450);
    }, 2600);
  }

  update(dt) {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.t += dt;
      const p = Math.min(1, f.t / f.D);
      f.ring.scale.setScalar(f.scale * (0.6 + p * 3.2));
      f.ring.material.opacity = 0.9 * (1 - p);
      f.pillar.material.opacity = 0.35 * Math.sin(Math.PI * p);
      f.pillar.rotation.y += dt * 1.5;
      if (p >= 1) {
        this.scene.remove(f.ring, f.pillar);
        f.ring.material.dispose();
        f.pillar.material.dispose();
        this.fx.splice(i, 1);
      }
    }
  }
}
