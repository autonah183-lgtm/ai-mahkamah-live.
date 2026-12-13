/*
 * Ujian PWA (tanpa pelayar): manifest, ikon, senarai fail service worker, dan
 * pelayan menghidangkan fail PWA dengan jenis kandungan yang betul.
 * Kebolehpasangan sebenar diuji dalam Chrome (lihat README Fasa 8 / PWA).
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, fail = 0;
const check = (ok, msg) => { ok ? pass++ : fail++; console.log(`${ok ? 'LULUS' : 'GAGAL'}  ${msg}`); };
const pngSize = (f) => { const b = fs.readFileSync(f); return b.toString('ascii', 1, 4) === 'PNG' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null; };

const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
check(m.display === 'standalone', 'manifest.json: display = standalone');
check(m.name && m.short_name && m.short_name.length <= 15, `Nama aplikasi: "${m.name}" / "${m.short_name}"`);
check(m.start_url && m.scope, `start_url ${m.start_url}, scope ${m.scope}`);
check(m.orientation === 'portrait', 'Orientasi menegak (9:16)');
for (const ic of m.icons) {
  const f = path.join(ROOT, ic.src);
  const sz = fs.existsSync(f) ? pngSize(f) : null;
  check(sz && `${sz[0]}x${sz[1]}` === ic.sizes, `Ikon ${ic.src} (${ic.purpose}) wujud & bersaiz ${ic.sizes}`);
}
check(m.icons.some((i) => i.sizes === '192x192') && m.icons.some((i) => i.sizes === '512x512'), 'Ikon 192 & 512 (syarat pemasangan Chrome)');
check(m.icons.some((i) => i.purpose === 'maskable'), 'Ikon maskable untuk Android');

const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
check(/<link rel="manifest" href="manifest.json">/.test(html), 'index.html memaut manifest');
check(/<script src="js\/pwa.js"><\/script>/.test(html), 'index.html memuat js/pwa.js');

const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const listed = [...sw.matchAll(/["']\.\/([^"']+)["']/g)].map((x) => x[1]).filter((p) => p);
const missing = listed.filter((p) => !fs.existsSync(path.join(ROOT, p)));
check(missing.length === 0, `sw.js: ${listed.length} fail dalam senarai cache wujud${missing.length ? ' — tiada: ' + missing.join(', ') : ''}`);
const all = [...fs.readdirSync(path.join(ROOT, 'css')).map((f) => 'css/' + f)];
const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(d + '/' + e.name) : e.name.endsWith('.js') && all.push(d + '/' + e.name)));
walk('js');
const notListed = all.filter((f) => !listed.includes(f));
check(notListed.length === 0, `Semua fail css/js aplikasi ada dalam cache luar talian${notListed.length ? ' — tertinggal: ' + notListed.join(', ') : ''}`);
check(/if \(url\.pathname\.includes\('\/api\/'\)\) return;/.test(sw), 'sw.js tidak menyentuh /api/ (AI, LIVE & SSE terus ke backend)');

// Pelayan
const PORT = 26000 + Math.floor(Math.random() * 1000);
const srv = spawn(process.execPath, [path.join(ROOT, 'server/server.js')], { env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', ANTHROPIC_API_KEY: '', OPENAI_API_KEY: '', AI_MODEL: '' }, stdio: 'ignore' });
const get = (p) => new Promise((r) => http.get({ host: '127.0.0.1', port: PORT, path: p }, (res) => { res.resume(); r({ s: res.statusCode, t: res.headers['content-type'] || '' }); }).on('error', () => r({ s: 0, t: '' })));
let up = false;
for (let i = 0; i < 60 && !up; i++) { up = (await get('/api/health')).s === 200; if (!up) await new Promise((r) => setTimeout(r, 150)); }
const a = await get('/manifest.json'); check(a.s === 200 && /manifest\+json/.test(a.t), `Pelayan: /manifest.json → ${a.s} ${a.t}`);
const b = await get('/sw.js'); check(b.s === 200 && /javascript/.test(b.t), `Pelayan: /sw.js → ${b.s} ${b.t}`);
for (const ic of ['/icons/icon-192.png', '/icons/icon-512.png', '/icons/maskable-512.png', '/icons/apple-touch-icon.png']) {
  const c = await get(ic); check(c.s === 200 && c.t === 'image/png', `Pelayan: ${ic} → ${c.s}`);
}
const d = await get('/icons/../server/.env'); check(d.s !== 200, `Laluan ikon tidak boleh keluar folder (${d.s})`);
srv.kill();
console.log(`\n${pass}/${pass + fail} ujian PWA lulus`);
process.exit(fail ? 1 : 0);
