/*
 * Animasi hadiah di atas mahkamah 3D:
 *  - Kad hadiah (kiri atas, di luar kawasan komen TikTok): kiraan streak secara langsung,
 *    kemudian jumlah akhir, nilai coin (jika ada data) & pelantikan peranan.
 *  - Letupan cahaya di atas kepala avatar pemberi hadiah.
 */
import * as THREE from 'three';

const _v = new THREE.Vector3();
const ROLE_TXT = { juri: 'JURI RAKYAT', peguam: 'PEGUAM', hakim: 'HAKIM JEMPUTAN' };
const MAX_CARDS = 3;

export class GiftFx {
  constructor(stage, camera) {
    this.camera = camera;
    this.layer = document.createElement('div');
    this.layer.id = 'giftfx';
    this.stack = document.createElement('div');
    this.stack.className = 'giftstack';
    this.layer.appendChild(this.stack);
    stage.appendChild(this.layer);
    this.cards = new Map();
  }

  card(key, name, g) {
    let c = this.cards.get(key);
    if (c) return c;
    const el = document.createElement('div');
    el.className = 'giftcard in';
    const icon = document.createElement('div');
    icon.className = 'gicon';
    if (g.image) {
      const img = document.createElement('img');
      img.alt = '';
      img.referrerPolicy = 'no-referrer';
      img.src = g.image;
      img.onerror = () => img.remove();
      icon.appendChild(img);
    }
    const body = document.createElement('div');
    body.className = 'gbody';
    const who = document.createElement('b');
    who.textContent = '@' + name;
    const what = document.createElement('span');
    what.textContent = g.name;
    const extra = document.createElement('i');
    body.append(who, what, extra);
    const count = document.createElement('strong');
    count.className = 'gcount';
    el.append(icon, body, count);
    this.stack.prepend(el);
    requestAnimationFrame(() => el.classList.remove('in'));
    c = { el, count, extra, timer: null };
    this.cards.set(key, c);
    // Had bilangan kad
    const all = [...this.cards.entries()];
    if (all.length > MAX_CARDS) this.drop(all[0][0]);
    return c;
  }

  progress(key, name, g, n) {
    const c = this.card(key, name, g);
    c.el.classList.add('streak');
    c.count.textContent = 'x' + n;
    c.count.classList.remove('bump');
    void c.count.offsetWidth;
    c.count.classList.add('bump');
    c.extra.textContent = 'streak berjalan…';
    clearTimeout(c.timer);
    c.timer = setTimeout(() => this.drop(key), 16000);
  }

  final(key, name, g, n, coins, role) {
    const c = this.card(key, name, g);
    c.el.classList.remove('streak');
    c.el.classList.add('done');
    c.count.textContent = 'x' + n;
    c.extra.textContent = coins !== null && coins !== undefined ? `${coins} coin` : 'nilai coin tiada dalam data';
    if (role) {
      const r = document.createElement('em');
      r.className = 'grole ' + role;
      r.textContent = '→ ' + ROLE_TXT[role];
      c.el.appendChild(r);
    }
    clearTimeout(c.timer);
    c.timer = setTimeout(() => this.drop(key), role ? 6500 : 4500);
  }

  drop(key) {
    const c = this.cards.get(key);
    if (!c) return;
    this.cards.delete(key);
    clearTimeout(c.timer);
    c.el.classList.add('out');
    setTimeout(() => c.el.remove(), 500);
  }

  /* Letupan cahaya di atas kepala avatar (posisi dikira sekali) */
  burstAt(av, label) {
    if (!av || !av.headBone) return;
    const W = this.layer.clientWidth, H = this.layer.clientHeight;
    if (!W || !H) return;
    av.headBone.getWorldPosition(_v);
    _v.y += 0.35;
    _v.project(this.camera);
    if (_v.z > 1) return;
    const b = document.createElement('div');
    b.className = 'gburst';
    b.style.left = ((_v.x + 1) / 2) * W + 'px';
    b.style.top = ((1 - _v.y) / 2) * H + 'px';
    for (let i = 0; i < 10; i++) {
      const p = document.createElement('i');
      p.style.setProperty('--a', (i / 10) * 360 + 'deg');
      b.appendChild(p);
    }
    const t = document.createElement('span');
    t.textContent = label;
    b.appendChild(t);
    this.layer.appendChild(b);
    setTimeout(() => b.remove(), 1600);
  }
}
