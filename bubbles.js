/*
 * Teks percakapan terapung: belon di atas kepala watak yang bercakap.
 * - Diikat pada tulang kepala (sama seperti nama terapung), sentiasa menghadap kamera.
 * - Memaparkan nama/peranan watak dan teks; perkataan diserlahkan mengikut suara.
 * - Selepas audio tamat, belon naik sedikit dan pudar keluar.
 */
import * as THREE from 'three';

const _v = new THREE.Vector3();

export class SpeechBubbles {
  constructor(stage, camera) {
    this.camera = camera;
    this.layer = document.createElement('div');
    this.layer.id = 'speech';
    stage.appendChild(this.layer);
    this.items = new Set();
  }

  show(av, { badge, name, cls, tag }, text) {
    const el = document.createElement('div');
    el.className = `bubble ${cls || ''} in`;
    const head = document.createElement('div');
    head.className = 'who';
    if (badge) {
      const b = document.createElement('b');
      b.textContent = badge;
      head.appendChild(b);
    }
    if (name) {
      const n = document.createElement('span');
      n.textContent = name;
      head.appendChild(n);
    }
    if (tag) {
      const t = document.createElement('em');
      t.className = 'tag ' + (/^FAKTA/.test(tag) ? 'fakta' : 'sim');
      t.textContent = tag;
      head.appendChild(t);
    }
    const body = document.createElement('p');
    const words = [];
    let idx = 0;
    for (const part of text.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        body.appendChild(document.createTextNode(' '));
      } else {
        const s = document.createElement('span');
        s.textContent = part;
        body.appendChild(s);
        words.push({ s, start: idx });
      }
      idx += part.length;
    }
    el.append(head, body);
    this.layer.appendChild(el);
    requestAnimationFrame(() => el.classList.remove('in'));

    const item = { av, el, words, w: 0, h: 0, lit: 0, closing: false };
    this.items.add(item);

    return {
      // Serlah perkataan yang telah diucap (indeks aksara daripada suara)
      progressChar: (ci) => this.light(item, item.words.filter((w) => w.start <= ci).length),
      // Sandaran apabila pelayar tiada acara 'boundary': ikut peratus masa
      progressRatio: (p) => this.light(item, Math.ceil(item.words.length * Math.min(1, p))),
      close: () => this.close(item),
    };
  }

  light(item, n) {
    if (n <= item.lit) return;
    for (let i = item.lit; i < Math.min(n, item.words.length); i++) item.words[i].s.classList.add('said');
    item.lit = n;
  }

  close(item) {
    if (item.closing) return;
    item.closing = true;
    this.light(item, item.words.length);
    item.el.classList.add('out');
    setTimeout(() => { item.el.remove(); this.items.delete(item); }, 600);
  }

  clear() {
    for (const it of this.items) this.close(it);
  }

  update() {
    if (!this.items.size) return;
    const W = this.layer.clientWidth, H = this.layer.clientHeight;
    if (!W || !H) return;
    this.layer.style.setProperty('--ts', Math.min(1.45, Math.max(0.8, H / 760)).toFixed(3));
    const topSafe = H * 0.12; // kawasan info hos TikTok
    for (const it of this.items) {
      if (!it.av || !it.av.headBone) continue;
      it.av.headBone.getWorldPosition(_v);
      _v.y += 0.55;
      _v.project(this.camera);
      const sx = ((_v.x + 1) / 2) * W;
      const sy = ((1 - _v.y) / 2) * H;
      it.w = it.el.offsetWidth;
      it.h = it.el.offsetHeight;
      const x = Math.max(8, Math.min(W - it.w - 8, sx - it.w / 2));
      const y = Math.max(topSafe, sy - it.h - 10);
      it.el.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`;
      it.el.style.setProperty('--tail', `${Math.round(Math.max(14, Math.min(it.w - 14, sx - x)))}px`);
    }
  }
}
