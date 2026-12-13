/*
 * Semua tekstur dijana secara prosedural dengan <canvas>: tiada imej berlesen,
 * tiada muat turun tambahan. Saiz kecil (512–1024 px) untuk jimat memori GPU.
 */
import * as THREE from 'three';

const ALL = [];

export function rand(seed) {
  let a = seed | 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTex(c, color = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  ALL.push(t);
  return t;
}

export function setAnisotropy(n) {
  for (const t of ALL) {
    t.anisotropy = n;
    t.needsUpdate = true;
  }
}

function speckle(x, S, n, r, alpha) {
  for (let i = 0; i < n; i++) {
    const v = r() < 0.5 ? 0 : 255;
    x.fillStyle = `rgba(${v},${v},${v},${(alpha * r()).toFixed(3)})`;
    x.fillRect(r() * S, r() * S, 1 + r() * 1.5, 1 + r() * 1.5);
  }
}

/* ---------- Kayu ---------- */
function drawWood(x, S, base, dark, light, seed) {
  const r = rand(seed);
  x.fillStyle = base;
  x.fillRect(0, 0, S, S);
  for (let i = 0; i < 16; i++) {
    x.fillStyle = (r() < 0.55 ? dark : light).replace('A', (0.04 + r() * 0.08).toFixed(3));
    x.fillRect(0, r() * S, S, 6 + r() * 40);
  }
  for (let i = 0; i < 240; i++) {
    const y0 = r() * S;
    const amp = 1.5 + r() * 6;
    const k = (1 + Math.floor(r() * 3)) * (Math.PI * 2) / S;
    const ph = r() * 6.28;
    x.beginPath();
    for (let px = 0; px <= S; px += 8) {
      const y = y0 + Math.sin(px * k + ph) * amp + Math.sin(px * k * 3 + ph * 2) * amp * 0.25;
      if (px === 0) x.moveTo(px, y); else x.lineTo(px, y);
    }
    x.strokeStyle = (r() < 0.78 ? dark : light).replace('A', (0.07 + r() * 0.24).toFixed(3));
    x.lineWidth = 0.5 + r() * 1.8;
    x.stroke();
  }
  speckle(x, S, (S * S) / 24, r, 0.07);
}

function wood(base, dark, light, seed, S = 512) {
  const c = canvas(S);
  drawWood(c.getContext('2d'), S, base, dark, light, seed);
  return toTex(c);
}

/* Panel dinding kayu dengan bingkai timbul (satu panel setiap jubin) */
function woodPanel(S = 512) {
  const c = canvas(S);
  const x = c.getContext('2d');
  drawWood(x, S, '#5a3620', 'rgba(30,14,6,A)', 'rgba(150,95,55,A)', 11);
  const m = S * 0.1;
  x.lineWidth = S * 0.028;
  x.strokeStyle = 'rgba(0,0,0,.5)';
  x.strokeRect(m + 4, m + 4, S - 2 * m, S - 2 * m);
  x.strokeStyle = 'rgba(255,215,160,.2)';
  x.strokeRect(m - 4, m - 4, S - 2 * m, S - 2 * m);
  x.fillStyle = 'rgba(255,200,140,.05)';
  x.fillRect(m * 1.7, m * 1.7, S - m * 3.4, S - m * 3.4);
  x.strokeStyle = 'rgba(0,0,0,.25)';
  x.lineWidth = 3;
  x.strokeRect(m * 1.7, m * 1.7, S - m * 3.4, S - m * 3.4);
  x.strokeStyle = 'rgba(0,0,0,.55)';
  x.lineWidth = 5;
  x.strokeRect(0, 0, S, S);
  return toTex(c);
}

/* ---------- Marmar ---------- */
function marble(base, vein, seed, tiles = 0, S = 1024) {
  const c = canvas(S);
  const x = c.getContext('2d');
  const r = rand(seed);
  x.fillStyle = base;
  x.fillRect(0, 0, S, S);
  for (let i = 0; i < 50; i++) {
    const cx = r() * S, cy = r() * S, rad = 60 + r() * 220;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    const tone = r() < 0.5 ? '0,0,0' : '255,255,255';
    g.addColorStop(0, `rgba(${tone},${(0.03 + r() * 0.05).toFixed(3)})`);
    g.addColorStop(1, `rgba(${tone},0)`);
    x.fillStyle = g;
    x.fillRect(0, 0, S, S);
  }
  for (let v = 0; v < 16; v++) {
    let px = r() * S, py = r() * S, a = r() * Math.PI * 2;
    const pts = [[px, py]];
    for (let s = 0; s < 70; s++) {
      a += (r() - 0.5) * 0.7;
      px += Math.cos(a) * 14;
      py += Math.sin(a) * 14;
      pts.push([px, py]);
    }
    const path = () => {
      x.beginPath();
      pts.forEach(([X, Y], i) => (i ? x.lineTo(X, Y) : x.moveTo(X, Y)));
    };
    x.filter = 'blur(3px)';
    path();
    x.strokeStyle = vein.replace('A', '0.18');
    x.lineWidth = 6 + r() * 8;
    x.stroke();
    x.filter = 'none';
    path();
    x.strokeStyle = vein.replace('A', (0.25 + r() * 0.35).toFixed(2));
    x.lineWidth = 0.6 + r() * 1.6;
    x.stroke();
  }
  speckle(x, S, S * 30, r, 0.05);
  if (tiles) {
    const step = S / tiles;
    for (let i = 0; i < tiles; i++) {
      for (let j = 0; j < tiles; j++) {
        x.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${(r() * 0.05).toFixed(3)})`;
        x.fillRect(i * step, j * step, step, step);
      }
    }
    x.strokeStyle = 'rgba(95,80,62,.6)';
    x.lineWidth = 3;
    for (let i = 0; i <= tiles; i++) {
      x.beginPath(); x.moveTo(i * step, 0); x.lineTo(i * step, S); x.stroke();
      x.beginPath(); x.moveTo(0, i * step); x.lineTo(S, i * step); x.stroke();
    }
  }
  return toTex(c);
}

/* ---------- Kulit (kelabu, diwarnakan oleh bahan) ---------- */
function leather(S = 512) {
  const c = canvas(S);
  const x = c.getContext('2d');
  const r = rand(5);
  x.fillStyle = '#c8c8c8';
  x.fillRect(0, 0, S, S);
  for (let i = 0; i < 40; i++) {
    const cx = r() * S, cy = r() * S, rad = 30 + r() * 120;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, `rgba(0,0,0,${(r() * 0.08).toFixed(3)})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, S, S);
  }
  for (let i = 0; i < 26000; i++) {
    const v = r() < 0.5 ? 70 : 255;
    x.fillStyle = `rgba(${v},${v},${v},${(r() * 0.22).toFixed(3)})`;
    const s = 1 + r() * 2.2;
    x.fillRect(r() * S, r() * S, s, s);
  }
  return toTex(c);
}

/* ---------- Permaidani ---------- */
function carpet(base, pattern, seed, S = 512) {
  const c = canvas(S);
  const x = c.getContext('2d');
  const r = rand(seed);
  x.fillStyle = base;
  x.fillRect(0, 0, S, S);
  speckle(x, S, S * 90, r, 0.12);
  const n = 4, st = S / n;
  x.strokeStyle = pattern;
  x.lineWidth = 3;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const cx = i * st + st / 2, cy = j * st + st / 2;
      x.beginPath();
      x.moveTo(cx, cy - st * 0.42); x.lineTo(cx + st * 0.42, cy); x.lineTo(cx, cy + st * 0.42); x.lineTo(cx - st * 0.42, cy); x.closePath();
      x.stroke();
      x.fillStyle = pattern;
      x.beginPath(); x.arc(cx, cy, st * 0.06, 0, Math.PI * 2); x.fill();
    }
  }
  return toTex(c);
}

/* ---------- Plaster dinding ---------- */
function plaster(S = 512) {
  const c = canvas(S);
  const x = c.getContext('2d');
  const r = rand(21);
  x.fillStyle = '#d6c4a4';
  x.fillRect(0, 0, S, S);
  for (let i = 0; i < 30; i++) {
    const cx = r() * S, cy = r() * S, rad = 60 + r() * 160;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, `rgba(120,90,50,${(r() * 0.06).toFixed(3)})`);
    g.addColorStop(1, 'rgba(120,90,50,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, S, S);
  }
  x.fillStyle = 'rgba(120,90,50,.05)';
  for (let i = 0; i < S; i += 32) x.fillRect(i, 0, 2, S);
  speckle(x, S, S * 40, r, 0.05);
  return toTex(c);
}

/* ---------- Baldu latar pentas ---------- */
function velvet(S = 512) {
  const c = canvas(S);
  const x = c.getContext('2d');
  const r = rand(31);
  const g = x.createLinearGradient(0, 0, S, 0);
  for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, i % 2 ? '#1a2a4a' : '#101c34');
  x.fillStyle = g;
  x.fillRect(0, 0, S, S);
  speckle(x, S, S * 60, r, 0.08);
  return toTex(c);
}

/* ---------- Cahaya lembut untuk mentol ---------- */
function glow(S = 64) {
  const c = canvas(S);
  const x = c.getContext('2d');
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,240,210,1)');
  g.addColorStop(0.25, 'rgba(255,200,130,.45)');
  g.addColorStop(1, 'rgba(255,170,90,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------- Muka jam dinding ---------- */
function clockFace(S = 512) {
  const c = canvas(S);
  const x = c.getContext('2d');
  const R = S / 2;
  const g = x.createRadialGradient(R, R * 0.8, 10, R, R, R);
  g.addColorStop(0, '#fbf6ea');
  g.addColorStop(1, '#e2d6bd');
  x.fillStyle = g;
  x.fillRect(0, 0, S, S);
  x.translate(R, R);
  for (let i = 0; i < 60; i++) {
    x.save();
    x.rotate((i / 60) * Math.PI * 2);
    x.fillStyle = '#2a1d12';
    if (i % 5 === 0) x.fillRect(-4, -R * 0.93, 8, R * 0.11);
    else x.fillRect(-1.5, -R * 0.93, 3, R * 0.05);
    x.restore();
  }
  const roman = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  x.fillStyle = '#2a1d12';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = `700 ${Math.round(S * 0.075)}px Cinzel, Georgia, serif`;
  roman.forEach((n, i) => {
    const a = (i / 12) * Math.PI * 2;
    x.fillText(n, Math.sin(a) * R * 0.68, -Math.cos(a) * R * 0.68);
  });
  x.font = `600 ${Math.round(S * 0.036)}px Cinzel, Georgia, serif`;
  x.fillStyle = '#8a6a32';
  x.fillText('AI MAHKAMAH', 0, R * 0.32);
  return toTex(c);
}

/* ---------- Skrin dinding (boleh dikemas kini pada Fasa 2) ---------- */
function screen() {
  const W = 1024, H = 576;
  const c = canvas(W, H);
  const x = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  function draw(title, sub) {
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#13213f');
    g.addColorStop(1, '#070d1c');
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(217,176,98,.8)';
    x.lineWidth = 6;
    x.strokeRect(24, 24, W - 48, H - 48);
    x.fillStyle = '#d9b062';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.font = '700 84px Cinzel, Georgia, serif';
    x.fillText(title, W / 2, H * 0.42, W - 120);
    x.fillStyle = '#e8e2d4';
    x.font = '600 44px Inter, Arial, sans-serif';
    x.fillText(sub, W / 2, H * 0.64, W - 120);
    tex.needsUpdate = true;
  }
  draw('AI MAHKAMAH LIVE', 'Sidang akan bermula');
  return { tex, draw };
}

/* ---------- Atlas papan tanda: semua tulisan dalam SATU tekstur ---------- */
export class SignAtlas {
  constructor(size = 2048) {
    this.size = size;
    this.c = canvas(size);
    this.x = this.c.getContext('2d');
    this.cx = 0;
    this.cy = 0;
    this.rowH = 128;
    this.pad = 6;
    this.tex = toTex(this.c);
    this.tex.wrapS = this.tex.wrapT = THREE.ClampToEdgeWrapping;
  }

  add(text, aspect, style = 'gold') {
    const h = this.rowH - this.pad * 2;
    const w = Math.min(this.size - this.pad * 2, Math.round(h * aspect));
    if (this.cx + w + this.pad * 2 > this.size) {
      this.cx = 0;
      this.cy += this.rowH;
    }
    if (this.cy + this.rowH > this.size) throw new Error('Atlas papan tanda penuh');
    const px = this.cx + this.pad, py = this.cy + this.pad;
    this.cx += w + this.pad * 2;
    const x = this.x;
    x.save();
    x.translate(px, py);
    if (style === 'brass') {
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#e6c27a'); g.addColorStop(0.5, '#c89b4c'); g.addColorStop(1, '#9a7232');
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
      x.strokeStyle = '#6e4f20';
      x.lineWidth = 5;
      x.strokeRect(3, 3, w - 6, h - 6);
      x.fillStyle = '#24160a';
    } else {
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#2c1b10'); g.addColorStop(1, '#170d07');
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
      x.strokeStyle = '#c9a052';
      x.lineWidth = 4;
      x.strokeRect(5, 5, w - 10, h - 10);
      const tg = x.createLinearGradient(0, h * 0.2, 0, h * 0.8);
      tg.addColorStop(0, '#f6dc98'); tg.addColorStop(1, '#b88a36');
      x.fillStyle = tg;
    }
    let fs = Math.round(h * 0.56);
    x.font = `700 ${fs}px Cinzel, Georgia, serif`;
    while (x.measureText(text).width > w * 0.86 && fs > 10) {
      fs -= 2;
      x.font = `700 ${fs}px Cinzel, Georgia, serif`;
    }
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(text, w / 2, h / 2 + fs * 0.04);
    x.restore();
    const S = this.size;
    return [px / S, 1 - (py + h) / S, (px + w) / S, 1 - py / S];
  }

  commit() {
    this.tex.needsUpdate = true;
  }
}

export function buildTextures() {
  return {
    walnut: wood('#6a4127', 'rgba(35,16,6,A)', 'rgba(160,105,62,A)', 1),
    walnutDark: wood('#3d2416', 'rgba(15,6,2,A)', 'rgba(120,72,40,A)', 2),
    panel: woodPanel(),
    marbleFloor: marble('#e6dccb', 'rgba(110,98,86,A)', 3, 2),
    marbleGreen: marble('#1d3a32', 'rgba(205,220,205,A)', 4, 0, 512),
    marbleWhite: marble('#ece6db', 'rgba(120,110,100,A)', 6, 0, 512),
    leather: leather(),
    carpet: carpet('#5e0f1a', 'rgba(214,170,90,.28)', 7),
    carpetBlue: carpet('#12285a', 'rgba(214,170,90,.3)', 8),
    plaster: plaster(),
    velvet: velvet(),
    glow: glow(),
    clockFace: clockFace(),
    screen: screen(),
    atlas: new SignAtlas(2048),
  };
}
