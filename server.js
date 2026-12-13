/*
 * AI Mahkamah Live — backend ringkas (Node.js 18+, tiada pakej tambahan).
 *  - Menghidangkan fail projek (index.html, css, js) supaya telefon Android boleh membukanya.
 *  - GET  /api/health  → { ok, ai, provider, model }
 *  - POST /api/chief   → { reply }   (otak Ketua Hakim melalui AI sebenar)
 *  - Fasa 4 (TikTok LIVE, read-only):
 *      GET  /api/live/status      status sambungan + kiraan
 *      GET  /api/live/events      Server-Sent Events: status, acara LIVE, log
 *      POST /api/live/connect     { username }
 *      POST /api/live/disconnect
 *      POST /api/live/simulate    { kind, ... }  (hanya untuk username "simulasi")
 * Kunci API dibaca dari server/.env atau pemboleh ubah persekitaran — TIDAK pernah dihantar ke pelayar.
 * Tanpa kunci API, /api/chief membalas 503 dan frontend kekal dalam MOD SIMULASI.
 *
 * Jalankan:  node server/server.js   (dari folder projek)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SYSTEM_PROMPT, buildUserMessage, TRIAL_SYSTEM, buildTrialMessage } from './persona.js';
import { LiveConnector } from './live/connector.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

/* ---------- .env ringkas ---------- */
const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
}

const PORT = Number(process.env.PORT || 8080);
// Fasa 8: HOST=127.0.0.1 hadkan kepada komputer ini sahaja; lalai 0.0.0.0 supaya telefon dalam Wi-Fi sama boleh membuka aplikasi
const HOST = process.env.HOST || '0.0.0.0';
const PROVIDER = (process.env.AI_PROVIDER || 'anthropic').toLowerCase();
const KEY = PROVIDER === 'openai' ? process.env.OPENAI_API_KEY : process.env.ANTHROPIC_API_KEY;
const MODEL = process.env.AI_MODEL || '';
const AI_READY = !!(KEY && MODEL);

/* ---------- Penyedia AI ---------- */
async function askAI(userMessage, system = SYSTEM_PROMPT) {
  if (PROVIDER === 'openai') {
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 160,
        messages: [{ role: 'system', content: system }, { role: 'user', content: userMessage }],
      }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message || 'OpenAI HTTP ' + r.status);
    return j.choices?.[0]?.message?.content || '';
  }
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 160,
      system,
      messages: [{ role: 'user', content: userMessage }],
    }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || 'Anthropic HTTP ' + r.status);
  return (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join(' ');
}

/* ---------- TikTok LIVE (read-only) ---------- */
const live = new LiveConnector({ signApiKey: process.env.EULER_API_KEY || '' });
const sseClients = new Set();
function sse(event, data) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) res.write(msg);
}
live.on('status', (st) => { sse('status', { ...st, counters: live.counters }); console.log('[LIVE]', st.state, '-', st.message); });
live.on('event', (ev) => sse('live', ev));
live.on('log', (m) => { sse('log', { message: m, t: Date.now() }); console.log('[LIVE]', m); });
setInterval(() => sse('ping', { t: Date.now() }), 20000).unref();

/* ---------- Had kadar ringkas (elak bil mengejut) ---------- */
let windowStart = Date.now();
let count = 0;
const MAX_PER_MIN = Number(process.env.AI_MAX_PER_MIN || 30);
function allow() {
  if (Date.now() - windowStart > 60000) { windowStart = Date.now(); count = 0; }
  return ++count <= MAX_PER_MIN;
}

/* ---------- Utiliti HTTP ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.md': 'text/markdown; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary' };

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('terlalu besar')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function cleanReply(text) {
  return String(text || '')
    .replace(/[*_#`>]/g, '')
    .replace(/^["'“”]+|["'“”]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 400);
}

/* Fasa 8: hanya halaman aplikasi ini (asal yang sama) boleh memanggil API kawalan & AI.
 * Ini menghalang laman web lain yang dibuka dalam pelayar yang sama daripada menyambung/memutus
 * LIVE atau menghabiskan kuota AI anda (serangan CSRF ke localhost). */
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true; // curl / alat tempatan; pelayar sentiasa menghantar Origin untuk POST rentas asal
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
}

// Hanya fail aplikasi dihidangkan (bukan server/, tests/, node_modules/, package.json, fail tersembunyi)
const STATIC_OK = /^\/(index\.html|README\.md|manifest\.json|sw\.js|icons\/[\w\-]+\.png|(css|js)\/[\w\-./]+\.(css|js))$/; // + fail PWA

const server = http.createServer((req, res) => {
  handle(req, res).catch((e) => {
    console.error('[HTTP] ralat tidak dijangka:', e && e.message);
    if (!res.headersSent) send(res, 500, { error: 'Ralat pelayan' });
    else res.end();
  });
});

async function handle(req, res) {
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch { return send(res, 400, { error: 'URL tidak sah' }); }
  if (req.method === 'POST' && !sameOrigin(req)) return send(res, 403, { error: 'Asal permintaan tidak dibenarkan' });

  if (url.pathname === '/api/health') {
    return send(res, 200, { ok: true, ai: AI_READY, provider: AI_READY ? PROVIDER : null, model: AI_READY ? MODEL : null });
  }

  if (url.pathname === '/api/live/status') {
    return send(res, 200, { ...live.status, counters: live.counters });
  }

  if (url.pathname === '/api/live/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 3000\n\n');
    res.write(`event: status\ndata: ${JSON.stringify({ ...live.status, counters: live.counters })}\n\n`);
    sseClients.add(res);
    req.on('close', () => sseClients.delete(res));
    return undefined;
  }

  if (url.pathname.startsWith('/api/live/') && req.method === 'POST') {
    try {
      const body = JSON.parse((await readBody(req, 8 * 1024)) || '{}');
      if (url.pathname === '/api/live/connect') return send(res, 200, await live.connect(body.username));
      if (url.pathname === '/api/live/disconnect') return send(res, 200, await live.disconnect());
      if (url.pathname === '/api/live/simulate') { live.simulate(body.kind, body); return send(res, 200, { ok: true }); }
      return send(res, 404, { error: 'Laluan tidak wujud' });
    } catch (e) {
      return send(res, 400, { error: e.message });
    }
  }

  if (url.pathname === '/api/trial' && req.method === 'POST') {
    if (!AI_READY) return send(res, 503, { error: 'AI belum dikonfigurasi. Perbicaraan guna templat simulasi.' });
    if (!allow()) return send(res, 429, { error: 'Terlalu banyak permintaan seminit' });
    try {
      const body = JSON.parse(await readBody(req));
      const reply = cleanReply(await askAI(buildTrialMessage(body), TRIAL_SYSTEM));
      if (!reply) throw new Error('jawapan kosong');
      return send(res, 200, { reply });
    } catch (e) {
      return send(res, 502, { error: e.message });
    }
  }

  if (url.pathname === '/api/chief' && req.method === 'POST') {
    if (!AI_READY) return send(res, 503, { error: 'AI belum dikonfigurasi (tiada kunci API atau AI_MODEL). Frontend akan guna mod simulasi.' });
    if (!allow()) return send(res, 429, { error: 'Terlalu banyak permintaan seminit' });
    try {
      const body = JSON.parse(await readBody(req));
      const reply = cleanReply(await askAI(buildUserMessage(body)));
      if (!reply) throw new Error('jawapan kosong');
      return send(res, 200, { reply });
    } catch (e) {
      console.error('[AI]', e.message);
      return send(res, 502, { error: e.message });
    }
  }

  // Fail statik projek (dilindungi daripada akses di luar folder projek & folder server)
  let p;
  try { p = decodeURIComponent(url.pathname); } catch { return send(res, 400, 'URL tidak sah', 'text/plain; charset=utf-8'); }
  if (p === '/') p = '/index.html';
  const file = path.resolve(ROOT, '.' + p);
  if (!STATIC_OK.test(p) || p.includes('..') || !file.startsWith(ROOT + path.sep) || file.startsWith(path.join(ROOT, 'server') + path.sep)) {
    return send(res, 403, 'Dilarang', 'text/plain; charset=utf-8');
  }
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, 'Tidak dijumpai', 'text/plain; charset=utf-8');
    const type = p === '/manifest.json' ? 'application/manifest+json; charset=utf-8' : TYPES[path.extname(file).toLowerCase()];
    send(res, 200, data, type || 'application/octet-stream');
  });
  return undefined;
}

// Fasa 8: satu ralat tidak dijangka tidak boleh mematikan pelayan semasa LIVE
process.on('uncaughtException', (e) => console.error('[PELAYAN] ralat tidak ditangkap:', e && e.stack ? e.stack.split('\n')[0] : e));
process.on('unhandledRejection', (e) => console.error('[PELAYAN] janji ditolak tanpa pengendali:', e && e.message ? e.message : e));

server.listen(PORT, HOST, () => {
  console.log(`AI Mahkamah Live: http://localhost:${PORT}`);
  console.log(AI_READY ? `Otak AI: AKTIF (${PROVIDER}, ${MODEL})` : 'Otak AI: MOD SIMULASI (tiada kunci API / AI_MODEL dalam server/.env)');
  console.log('Telefon Android: buka http://<IP-komputer>:' + PORT + ' pada Wi-Fi yang sama.');
});
