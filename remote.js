/*
 * Pelanggan untuk AI sebenar melalui BACKEND projek (server/server.js).
 * Kunci API hanya disimpan di pelayan (fail server/.env) — TIDAK di frontend.
 * Jika backend tiada atau AI belum dikonfigurasi, otak kekal dalam mod simulasi.
 */

async function withTimeout(promise, ms) {
  let t;
  const timer = new Promise((_, rej) => { t = setTimeout(() => rej(new Error('masa tamat')), ms); });
  try { return await Promise.race([promise, timer]); } finally { clearTimeout(t); }
}

export class RemoteBrain {
  constructor(base = 'api') {
    this.base = base;
    this.available = false;
    this.info = null;
  }

  /* Semak sama ada backend wujud DAN AI telah dikonfigurasi */
  async check() {
    try {
      const r = await withTimeout(fetch(`${this.base}/health`, { cache: 'no-store' }), 2500);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      this.info = j;
      this.available = !!(j && j.ok && j.ai);
    } catch (e) {
      this.available = false;
      this.info = { ok: false, error: e.message };
    }
    return this.available;
  }

  /* Fasa 6: satu ayat watak perbicaraan */
  async trialLine(payload) {
    const r = await withTimeout(fetch(`${this.base}/trial`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }), 12000);
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.reply) throw new Error(j.error || 'HTTP ' + r.status);
    return String(j.reply).replace(/\s+/g, ' ').trim().slice(0, 400);
  }

  async reply(event, memory) {
    const r = await withTimeout(fetch(`${this.base}/chief`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, context: memory.summary(), recent: memory.recent(12) }),
    }), 12000);
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.reply) throw new Error(j.error || 'HTTP ' + r.status);
    return String(j.reply).replace(/\s+/g, ' ').trim().slice(0, 400);
  }
}
