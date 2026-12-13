/*
 * Paparan perbicaraan di atas mahkamah 3D (DOM ringan, kamera tidak disentuh):
 *  - Bar atas: label SIMULASI, tajuk kes, 8 titik kemajuan sesi
 *  - Sepanduk peralihan sesi
 *  - Kotak cadangan kes (semasa pemilihan)
 *  - Kotak undian juri (bar bersalah / tidak bersalah + masa)
 *  - Kad keputusan
 */

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

export class TrialHud {
  constructor(stage) {
    this.root = el('div');
    this.root.id = 'trialhud';
    this.root.hidden = true;

    this.bar = el('div', 'thbar');
    this.simTag = el('b', 'thsim', 'SIMULASI');
    this.title = el('span', 'thtitle', '');
    this.dots = el('div', 'thdots');
    this.stageName = el('i', 'thstage', '');
    this.bar.append(this.simTag, this.title, this.dots, this.stageName);

    this.bannerEl = el('div', 'thbanner');
    this.collectEl = el('div', 'thcollect');
    this.voteEl = el('div', 'thvote');
    this.resultEl = el('div', 'thresult');
    this.root.append(this.bar, this.bannerEl, this.collectEl, this.voteEl, this.resultEl);
    stage.appendChild(this.root);
  }

  show(on) {
    this.root.hidden = !on;
    document.body.classList.toggle('trial-on', on);
    if (!on) {
      this.collectEl.classList.remove('on');
      this.resultEl.classList.remove('on');
      this.title.textContent = '';
      this.stageName.textContent = 'Pemilihan kes';
    }
  }

  caseInfo(info) {
    this.title.textContent = info.title;
    this.simTag.textContent = info.real ? 'SIMULASI · rujuk kes sebenar' : 'SIMULASI';
  }

  stage(i, stages) {
    this.dots.innerHTML = '';
    stages.forEach((s, k) => this.dots.appendChild(el('span', k < i ? 'done' : k === i ? 'now' : '')));
    this.stageName.textContent = `${i + 1}/${stages.length} · ${stages[i].name}`;
    this.resultEl.classList.remove('on');
  }

  banner(text) {
    this.bannerEl.textContent = text;
    this.bannerEl.classList.remove('on');
    void this.bannerEl.offsetWidth;
    this.bannerEl.classList.add('on');
  }

  collect(open, list, left) {
    this.collectEl.classList.toggle('on', !!open);
    if (!open) return;
    this.stageName.textContent = 'Pemilihan kes';
    this.collectEl.innerHTML = '';
    this.collectEl.appendChild(el('b', '', `Cadangan kes · ${left} s`));
    const items = list().sort((a, b) => b.votes - a.votes).slice(0, 3);
    if (!items.length) this.collectEl.appendChild(el('span', 'none', 'Taip  kes: tajuk  dalam komen'));
    for (const s of items) this.collectEl.appendChild(el('span', '', `${s.id}. ${s.title} · ${s.votes} undi`));
  }

  vote(d) {
    if (!d) { this.voteEl.classList.remove('on'); return; }
    this.voteEl.classList.add('on');
    this.voteEl.innerHTML = '';
    const j = d.jury;
    const total = Math.max(1, j.total);
    const head = el('b', '', d.open ? `UNDIAN JURI RAKYAT${d.left !== null && d.left !== undefined ? ` · ${d.left} s` : ''}` : 'UNDIAN DITUTUP');
    const row = (label, n, cls) => {
      const r = el('div', 'vrow ' + cls);
      const fill = el('i');
      fill.style.width = Math.round((n / total) * 100) + '%';
      r.append(el('span', '', label), el('em', '', String(n)), fill);
      return r;
    };
    this.voteEl.append(head, row('1 · Bersalah', j.g, 'g'), row('2 · Tidak bersalah', j.n, 'n'));
    const notes = [];
    if (d.dummy && d.dummyJury) notes.push(`${d.dummyJury} undi juri simulasi`);
    if (d.liveJury) notes.push(`${d.liveJury} juri LIVE`);
    if (d.gallery.total) notes.push(`galeri ${d.gallery.g}/${d.gallery.n} (tidak dikira)`);
    this.voteEl.appendChild(el('small', '', notes.join(' · ') || 'Taip 1 atau 2 dalam komen'));
  }

  result(verdict, t) {
    this.vote(null);
    this.resultEl.innerHTML = '';
    const txt = { g: 'BERSALAH', n: 'TIDAK BERSALAH', tie: 'SERI · TIDAK BERSALAH', none: 'TIADA KEPUTUSAN' }[verdict];
    this.resultEl.append(el('small', '', 'KEPUTUSAN SIMULASI'), el('b', verdict, txt), el('span', '', `Juri: ${t.jury.g} bersalah · ${t.jury.n} tidak bersalah`));
    this.resultEl.classList.add('on');
  }
}
