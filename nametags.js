/*
 * Lapisan nama terapung (billboard HTML).
 * - Diikat pada tulang kepala setiap avatar (3D anchor) dan diunjurkan ke skrin
 *   setiap bingkai, jadi teks sentiasa menghadap kamera dan tajam pada semua resolusi.
 * - Elak bertindih: susun ikut keutamaan (Ketua Hakim > hakim jemputan > peguam >
 *   avatar dipilih > viewer baru > juri > penonton); label yang bertembung dianjak
 *   ke atas, dan jika masih bertembung ia disorok buat sementara.
 * - Nama orang ramai bergilir setiap beberapa saat supaya semua viewer berpeluang dipaparkan.
 */
import * as THREE from 'three';
import { INNER } from '../config.js';

const ROLE = {
  chief: { badge: 'KETUA HAKIM', cls: 'chief', base: 1000, showName: false },
  guest: { badge: 'HAKIM JEMPUTAN', cls: 'guest', base: 900, showName: true },
  lawyer: { badge: 'PEGUAM', cls: 'lawyer', base: 800, showName: true },
  juror: { badge: null, cls: 'juror', base: 300, showName: true },
  penonton: { badge: null, cls: 'crowd', base: 100, showName: true },
};

const _v = new THREE.Vector3();
const MAX_LEN = 18;
const clip = (s) => (s.length > MAX_LEN ? s.slice(0, MAX_LEN - 1) + '…' : s);

export class NameTags {
  constructor(stage, camera, mgr) {
    this.camera = camera;
    this.mgr = mgr;
    this.layer = document.createElement('div');
    this.layer.id = 'nametags';
    stage.insertBefore(this.layer, stage.querySelector('.vignette').nextSibling);
    this.tags = new Map();
    this.enabled = true;
    this.crowdMode = 'rotate'; // 'rotate' | 'all' | 'none'
    this.shuffleIn = 0;
    this.W = 1;
    this.H = 1;

    mgr.on('add', (av) => this.add(av));
    mgr.on('remove', (av) => this.remove(av));
    mgr.on('rename', (av) => this.refresh(av));
    mgr.avatars.forEach((av) => this.add(av));
  }

  add(av) {
    if (this.tags.has(av)) return;
    const r = ROLE[av.role] || ROLE.penonton;
    const el = document.createElement('div');
    el.className = `tag ${r.cls} off`;
    const badge = document.createElement('b');
    const name = document.createElement('span');
    el.append(badge, name);
    this.layer.appendChild(el);
    const t = { av, el, badge, name, role: r, w: 0, h: 0, x: 0, y: 0, dy: 0, shown: false, rnd: Math.random(), born: performance.now(), lastTf: '' };
    this.tags.set(av, t);
    this.refresh(av);
  }

  refresh(av) {
    const t = this.tags.get(av);
    if (!t) return;
    const r = t.role;
    t.badge.textContent = r.badge || '';
    t.badge.hidden = !r.badge;
    const nm = av.username ? '@' + clip(av.username) : '';
    t.name.textContent = r.showName ? nm : '';
    t.name.hidden = !r.showName || !nm;
    t.w = 0; // ukur semula
  }

  remove(av) {
    const t = this.tags.get(av);
    if (!t) return;
    this.tags.delete(av);
    t.el.classList.add('off');
    setTimeout(() => t.el.remove(), 350);
  }

  setEnabled(on) {
    this.enabled = on;
    this.layer.hidden = !on;
  }

  update(dt) {
    if (!this.enabled) return;
    const W = this.layer.clientWidth, H = this.layer.clientHeight;
    if (!W || !H) return;
    if (W !== this.W || H !== this.H) {
      this.W = W; this.H = H;
      this.layer.style.setProperty('--ts', Math.min(1.45, Math.max(1.0, H / 760)).toFixed(3));
      for (const t of this.tags.values()) t.w = 0;
    }

    this.shuffleIn -= dt;
    if (this.shuffleIn <= 0) {
      this.shuffleIn = 6;
      for (const t of this.tags.values()) t.rnd = Math.random();
    }

    const now = performance.now();
    const cands = [];
    for (const t of this.tags.values()) {
      const av = t.av;
      const crowd = av.role === 'juror' || av.role === 'penonton';
      const p = av.root.position;
      const inside = p.z > INNER.zFront + 0.15 && p.z < INNER.zBack - 0.15 && av.root.scale.x > 0.6;
      if (!inside || (crowd && this.crowdMode === 'none') || (!av.username && t.role.showName && !t.role.badge)) {
        this.hide(t);
        continue;
      }
      av.headBone.getWorldPosition(_v);
      _v.y += 0.27 * av.root.scale.y * (av.look && av.look.scale ? av.look.scale : 1);
      _v.project(this.camera);
      if (_v.z > 1 || _v.x < -1.1 || _v.x > 1.1 || _v.y < -1.1 || _v.y > 1.1) {
        this.hide(t);
        continue;
      }
      if (!t.w) {
        t.w = t.el.offsetWidth || 60;
        t.h = t.el.offsetHeight || 18;
      }
      t.sx = ((_v.x + 1) / 2) * W;
      t.sy = ((1 - _v.y) / 2) * H;
      let pr = t.role.base;
      if (crowd) pr += (this.crowdMode === 'rotate' ? t.rnd * 150 : 0) + (now - t.born < 9000 ? 450 : 0);
      if (av === this.mgr.selected) pr += 500;
      if (t.shown) pr += 40; // histeresis: kurangkan kelipan
      t.pr = pr;
      cands.push(t);
    }

    cands.sort((a, b) => b.pr - a.pr);
    const placed = [];
    const gap = 2;
    for (const t of cands) {
      const tries = t.role.base >= 800 ? [0, -1, -2, 1] : [0, -1];
      let ok = null;
      for (const k of tries) {
        const x0 = t.sx - t.w / 2, y0 = t.sy - t.h + k * (t.h + gap);
        let hit = false;
        for (const q of placed) {
          if (x0 < q.x1 + gap && x0 + t.w + gap > q.x0 && y0 < q.y1 + gap && y0 + t.h + gap > q.y0) { hit = true; break; }
        }
        if (!hit) { ok = { k, x0, y0 }; break; }
      }
      if (!ok) { this.hide(t); continue; }
      placed.push({ x0: ok.x0, y0: ok.y0, x1: ok.x0 + t.w, y1: ok.y0 + t.h });
      const targetDy = ok.k * (t.h + gap);
      t.dy += (targetDy - t.dy) * Math.min(1, dt * 10);
      const x = Math.round(t.sx - t.w / 2), y = Math.round(t.sy - t.h + t.dy);
      const tf = `translate3d(${x}px,${y}px,0)`;
      if (tf !== t.lastTf) {
        t.el.style.transform = tf;
        t.lastTf = tf;
      }
      t.el.classList.toggle('lifted', ok.k < 0);
      if (!t.shown) {
        t.shown = true;
        t.el.classList.remove('off');
      }
    }
  }

  hide(t) {
    if (t.shown) {
      t.shown = false;
      t.el.classList.add('off');
    }
  }
}
