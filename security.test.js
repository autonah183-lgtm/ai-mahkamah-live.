/*
 * Fasa 8: ujian keselamatan & ketahanan backend (tanpa internet, tanpa TikTok).
 * Menjalankan server/server.js sebenar pada port rawak (HOST=127.0.0.1).
 */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 20000 + Math.floor(Math.random() * 2000);
const BASE = `http://127.0.0.1:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const check = (ok, msg) => { ok ? pass++ : fail++; console.log(`${ok ? 'LULUS' : 'GAGAL'}  ${msg}`); };

// Permintaan mentah (fetch membetulkan URL yang rosak; kita mahu hantar apa adanya)
function raw(method, p, { headers = {}, body = null } = {}) {
  return new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port: PORT, method, path: p, headers }, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    });
    req.on('error', (e) => resolve({ status: 0, body: e.message }));
    if (body) req.write(body);
    req.end();
  });
}

const env = { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', ANTHROPIC_API_KEY: '', OPENAI_API_KEY: '', AI_MODEL: '' };
const server = spawn(process.execPath, [path.join(ROOT, 'server/server.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
let log = '';
server.stdout.on('data', (d) => { log += d; });
server.stderr.on('data', (d) => { log += d; });

try {
  let up = false;
  for (let i = 0; i < 60 && !up; i++) { up = (await raw('GET', '/api/health')).status === 200; if (!up) await sleep(150); }
  check(up, 'Backend berjalan');

  // 1. Ketahanan: URL rosak tidak mematikan pelayan (dahulu: satu URL rosak menamatkan proses)
  const bad = await raw('GET', '/%E0%A4%A');
  check(bad.status === 400, `URL rosak → ${bad.status} (bukan crash)`);
  check((await raw('GET', '/api/health')).status === 200, 'Pelayan masih hidup selepas URL rosak');
  const badJson = await raw('POST', '/api/live/connect', { headers: { 'Content-Type': 'application/json' }, body: '{tidak sah' });
  check(badJson.status === 400, `JSON rosak → ${badJson.status}`);
  const big = await raw('POST', '/api/live/connect', { headers: { 'Content-Type': 'application/json' }, body: 'x'.repeat(20000) });
  check(big.status === 400 || big.status === 0, `Badan permintaan terlalu besar ditolak (${big.status || 'sambungan ditutup'})`);
  check((await raw('GET', '/api/health')).status === 200, 'Pelayan masih hidup selepas permintaan berniat jahat');

  // 2. Fail sulit tidak dihidangkan
  const envExists = fs.existsSync(path.join(ROOT, 'server/.env'));
  for (const p of ['/server/.env', '/server/server.js', '/server/persona.js', '/.env', '/.gitignore', '/package.json', '/node_modules/tiktok-live-connector/package.json', '/tests/e2e.test.js', '/..%2fserver%2f.env', '/js/..%2f..%2fserver%2f.env', '/css/../server/.env']) {
    const r = await raw('GET', p);
    check(r.status === 403 || r.status === 400 || r.status === 404, `${p} → ${r.status} (tidak dihidangkan)`);
  }
  if (!envExists) console.log('•      (server/.env tiada dalam ujian ini; laluan tetap disekat oleh senarai putih)');

  // 3. Fail aplikasi tetap dihidangkan
  for (const p of ['/', '/index.html', '/js/main.js', '/js/live/sources.js', '/css/style.css']) {
    check((await raw('GET', p)).status === 200, `${p} → 200`);
  }

  // 4. CSRF: laman web lain tidak boleh mengawal LIVE atau menggunakan kuota AI
  const evil = { 'Content-Type': 'application/json', Origin: 'https://laman-jahat.example', Host: `127.0.0.1:${PORT}` };
  for (const p of ['/api/live/connect', '/api/live/disconnect', '/api/chief', '/api/trial']) {
    const r = await raw('POST', p, { headers: evil, body: '{"username":"simulasi"}' });
    check(r.status === 403, `POST ${p} dari asal lain → ${r.status}`);
  }
  const same = await raw('POST', '/api/live/connect', { headers: { 'Content-Type': 'application/json', Origin: `http://127.0.0.1:${PORT}`, Host: `127.0.0.1:${PORT}` }, body: '{"username":"simulasi"}' });
  check(same.status === 200, `POST /api/live/connect dari halaman aplikasi sendiri → ${same.status}`);
  await raw('POST', '/api/live/disconnect', { headers: { 'Content-Type': 'application/json' }, body: '{}' });

  // 5. Pengesahan input
  const badUser = await raw('POST', '/api/live/connect', { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: '../../etc<script>' }) });
  check(badUser.status === 400, `Username tidak sah ditolak (${badUser.status})`);
  const simReal = await raw('POST', '/api/live/simulate', { headers: { 'Content-Type': 'application/json' }, body: '{"kind":"comment"}' });
  check(simReal.status === 400, `Suntikan acara simulasi ditolak bila bukan sambungan "simulasi" (${simReal.status})`);
  const chief = await raw('POST', '/api/chief', { headers: { 'Content-Type': 'application/json' }, body: '{}' });
  check(chief.status === 503, `/api/chief tanpa kunci API → ${chief.status} (frontend guna mod simulasi)`);

  // 6. Tiada kunci API / rahsia dalam kod frontend
  const files = [];
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : files.push(path.join(d, e.name))));
  walk(path.join(ROOT, 'js')); walk(path.join(ROOT, 'css')); files.push(path.join(ROOT, 'index.html'));
  const secret = /(sk-ant-[A-Za-z0-9_-]{10,}|sk-[A-Za-z0-9]{20,}|ANTHROPIC_API_KEY|OPENAI_API_KEY|EULER_API_KEY|x-api-key|password\s*[:=]|kata\s*laluan\s*[:=])/i;
  const hits = files.filter((f) => secret.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(ROOT, f));
  check(hits.length === 0, `Tiada kunci API, token atau kata laluan dalam ${files.length} fail frontend${hits.length ? ': ' + hits.join(', ') : ''}`);
  const health = JSON.parse((await raw('GET', '/api/health')).body);
  check(!JSON.stringify(health).match(/key|token|secret/i), '/api/health tidak mendedahkan kunci');
  check(!/sk-|api[_-]?key=/i.test(log), 'Log pelayan tidak mencetak kunci API');
} catch (e) {
  check(false, 'Ralat ujian: ' + e.message);
} finally {
  server.kill('SIGTERM');
}
console.log(`\n${pass}/${pass + fail} ujian keselamatan backend lulus`);
process.exit(fail ? 1 : 0);
