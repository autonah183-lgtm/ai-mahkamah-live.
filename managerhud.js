/*
 * Cip status pengurus LIVE di atas mahkamah (Fasa 7):
 * menunggu penonton, sesi komen (kiraan masa), terputus sementara, sesi tamat.
 * Disorok semasa perbicaraan (paparan Fasa 6 mengambil alih).
 */
const SHOW = {
  menunggu_sambungan: { text: 'MENUNGGU SAMBUNGAN LIVE', cls: 'wait' },
  menunggu_penonton: { text: 'MAHKAMAH AKAN DIBUKA', cls: 'wait' },
  pembukaan: { text: 'PEMBUKAAN MAHKAMAH', cls: 'open' },
  sesi_komen: { text: 'SESI KOMEN DIBUKA', cls: 'open' },
  pertukaran_kes: { text: 'PERTUKARAN KES', cls: 'open' },
  penutupan: { text: 'MAHKAMAH DITANGGUHKAN', cls: 'wait' },
  terputus_sementara: { text: 'SAMBUNGAN TERPUTUS · MENYAMBUNG SEMULA', cls: 'down' },
  tamat: { text: 'SESI TAMAT', cls: 'wait' },
};

export class ManagerHud {
  constructor(stage, court) {
    this.court = court;
    this.el = document.createElement('div');
    this.el.id = 'livechip';
    this.el.hidden = true;
    stage.appendChild(this.el);
  }

  update(s) {
    const cfg = SHOW[s.state];
    if (!s.auto || !cfg) { this.el.hidden = true; return; }
    this.el.hidden = false;
    this.el.className = cfg.cls + (s.paused ? ' paused' : '');
    let text = s.paused ? 'DIJEDA OLEH ADMIN' : cfg.text;
    if (!s.paused && s.deadline && ['sesi_komen', 'terputus_sementara'].includes(s.state)) {
      text += ` · ${Math.max(0, Math.ceil((s.deadline - Date.now()) / 1000))} s`;
    }
    this.el.textContent = text;
  }

  screen(title, sub) {
    if (this.court && this.court.screen) this.court.screen.draw(title, sub);
  }
}
