/*
 * Fasa 8: ujian SESI LIVE PENUH hujung-ke-hujung melalui BACKEND SEBENAR.
 *
 *   server/server.js (proses Node berasingan) → penyambung LIVE (username "simulasi")
 *   → SSE /api/live/events → BackendSource (kod pelayar) → LivePipeline → otak Ketua Hakim
 *   → TrialEngine → LiveManager → laporan sesi.
 *
 * Yang SEBENAR: pelayan, penyambung, SSE, saluran, otak, enjin perbicaraan, pengurus, laporan.
 * Yang TIRUAN: sambungan TikTok (SimConnection), avatar 3D, suara.
 * Ia TIDAK membuktikan sambungan ke TikTok LIVE sebenar.
 */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { ChiefBrain } from '../js/brain/brain.js';
import { LivePipeline } from '../js/live/pipeline.js';
import { BackendSource } from '../js/live/sources.js';
import { TrialEngine } from '../js/trial/engine.js';
import { LiveManager, MS } from '../js/manager/livemanager.js';
import { SessionReport } from '../js/manager/report.js';
import { CaseRotation } from '../js/manager/rotation.js';
import { FakeManager } from './fake-manager.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 18000 + Math.floor(Math.random() * 2000);
const BASE = `http://127.0.0.1:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (cond, ms = 30000) => { const end = Date.now() + ms; while (Date.now() < end && !cond()) await sleep(100); return cond(); };

let pass = 0, fail = 0;
const check = (ok, msg) => { ok ? pass++ : fail++; console.log(`${ok ? 'LULUS' : 'GAGAL'}  ${msg}`); };
const note = (msg) => console.log(`•      ${msg}`);

/* ---------- Pelayan ---------- */
let server = null;
function startServer() {
  // Tanpa kunci API: memaksa MOD SIMULASI walaupun server/.env wujud
  const env = { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', ANTHROPIC_API_KEY: '', OPENAI_API_KEY: '', AI_MODEL: '' };
  server = spawn(process.execPath, [path.join(ROOT, 'server/server.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  server.stdout.on('data', () => {});
  server.stderr.on('data', (d) => { if (process.env.DEBUG) process.stderr.write(d); });
  return waitHealth();
}
async function waitHealth(ms = 8000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try { const r = await fetch(BASE + '/api/health'); if (r.ok) return true; } catch { /* belum */ }
    await sleep(150);
  }
  return false;
}
function stopServer() { return new Promise((r) => { if (!server || server.exitCode !== null) return r(); server.once('exit', r); server.kill('SIGTERM'); }); }

/* ---------- EventSource mini untuk Node (pelayar ada EventSource sendiri) ---------- */
class NodeEventSource {
  constructor(url) {
    this.url = url; this.h = {}; this.onerror = null; this.closed = false; this.retry = 1000;
    this.run();
  }
  addEventListener(ev, fn) { (this.h[ev] ||= []).push(fn); }
  close() { this.closed = true; if (this.ctrl) this.ctrl.abort(); }
  async run() {
    while (!this.closed) {
      try {
        this.ctrl = new AbortController();
        const r = await fetch(this.url, { signal: this.ctrl.signal });
        const reader = r.body.getReader();
        const dec = new TextDecoder();
        let buf = '';
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf('\n\n')) >= 0) {
            const block = buf.slice(0, i); buf = buf.slice(i + 2);
            let ev = 'message', data = '';
            for (const line of block.split('\n')) {
              if (line.startsWith('event: ')) ev = line.slice(7);
              else if (line.startsWith('data: ')) data += line.slice(6);
            }
            if (data) (this.h[ev] || []).forEach((f) => f({ data }));
          }
        }
      } catch { /* sambungan gagal */ }
      if (this.closed) return;
      if (this.onerror) this.onerror();
      await sleep(this.retry);
    }
  }
}
globalThis.EventSource = NodeEventSource;

/* ---------- Mahkamah (avatar & suara tiruan) ---------- */
class CourtManager extends FakeManager {
  constructor() { super(); this.chief = null; }
  spawnChief() { this.chief = { role: 'chief', look: {}, overlay() {}, username: '', queue: Promise.resolve() }; return this.chief; }
  play() {}
  gavel() { return true; }
  crowdAct() {}
}
const mgr = new CourtManager();
mgr.spawnLawyer({}); mgr.spawnLawyer({});
mgr.lawyers.forEach((l, i) => { l.home = { side: i ? 'pembela' : 'pendakwa' }; l.look = {}; });
for (let i = 0; i < 10; i++) mgr.spawnJuror({});

let speaking = 0, maxSpeaking = 0, spoken = 0;
const director = {
  current: null,
  say() {
    speaking++; maxSpeaking = Math.max(maxSpeaking, speaking); spoken++;
    return new Promise((resolve) => {
      const done = () => { speaking--; this.current = null; resolve(); };
      const t = setTimeout(done, 5);
      this.current = { done, t };
    });
  },
  stopAll() { if (this.current) { clearTimeout(this.current.t); this.current.done(); } },
};
const voice = { settings: { rate: 1 }, chiefProfile: () => ({ voice: null, pitch: 0.7, rate: 0.85, malay: false }) };
const hud = new Proxy({}, { get: () => () => {} });
const chiefLines = [];
const brain = new ChiefBrain({ speak: async (text) => { chiefLines.push(text); } });
await brain.init();
mgr.on('add', (av) => { if (av.crowd && av.username) brain.viewerJoined(av.username); });
const pipeline = new LivePipeline({ mgr, brain, giftfx: { progress() {}, final() {}, burstAt() {} }, storage: null });
const comments = [];
pipeline.on('comment', (c) => comments.push(c));
const engine = new TrialEngine({ mgr, brain, director, voice, hud, roleOf: (n) => (pipeline.users.get(n) || {}).role || null });
const manager = new LiveManager({ mgr, brain, director, voice, engine, pipeline, report: new SessionReport(null), rotation: new CaseRotation(null), hud: { update() {}, screen() {} }, storage: null });
manager.saveCfg({ minAudience: 4, waitMaxSec: 60, commentSec: 2, casesPerSession: 0, collectSec: 1, voteSec: 3, recoveryTimeoutSec: 60, fast: true, dummyVotes: true });
manager.rotation.list = ['Kes Senarai Ujian E2E'];
// Ambang peranan UJIAN (bukan nilai sebenar TikTok): juri 1 coin, peguam 5, hakim 20
pipeline.setConfig({ thresholds: { juri: 1, peguam: 5, hakim: 20 }, giftCatalog: {} });

/* ================= Ujian ================= */
const src = new BackendSource(`${BASE}/api`);
const statuses = [];
src.on('status', (st) => statuses.push(st.state));
src.on('event', (ev) => pipeline.handle(ev));
manager.setFeed({ onStatus: (fn) => src.on('status', fn), status: src.status });
const sim = (kind, d = {}) => src.simulate(kind, d);

try {
  check(await startServer(), `Backend berjalan (http://127.0.0.1:${PORT}, HOST=127.0.0.1)`);
  const h = await (await fetch(BASE + '/api/health')).json();
  check(h.ok && h.ai === false, 'Backend /api/health: otak AI dalam MOD SIMULASI (tiada kunci API)');

  manager.setAuto(true);
  check(manager.state === MS.WAIT_CONN, 'AUTO ON → menunggu sambungan LIVE');

  // 1. LIVE bermula
  await src.connect('simulasi');
  check(await until(() => manager.state === MS.WAIT_AUD, 5000), 'LIVE bermula: backend bersambung → pengurus menunggu penonton');
  check(src.status.simulated === true, 'Status backend ditanda SIMULASI (bukan LIVE sebenar)');

  // 2. Penonton masuk
  for (const u of ['aiman_99', 'siti_ok', 'adam_kl']) await sim('join', { user: u });
  await sim('viewers', { viewerCount: 57 });
  check(await until(() => ['aiman_99', 'siti_ok', 'adam_kl'].every((u) => pipeline.users.has(u)), 3000), 'Penonton masuk: 3 pengguna diterima melalui SSE');
  check(await until(() => mgr.avatars.filter((a) => a.live).length >= 3, 3000), 'Avatar LIVE didudukkan untuk penonton');

  // 3. Komen diterima & AI menjawab
  const before = brain.memory.lastLines.length;
  await sim('comment', { user: 'aiman_99', text: 'Assalamualaikum hakim.' });
  check(await until(() => comments.some((c) => c.user === 'aiman_99' && /dihantar ke AI/.test(c.status)), 3000), 'Komen diterima & dihantar ke otak Ketua Hakim');
  check(await until(() => brain.memory.lastLines.length > before && brain.memory.lastLines.some((l) => /aiman_99/.test(l)), 6000), 'AI (mod simulasi) menjawab komen dengan nama penonton');
  await sim('comment', { user: 'nakal_1', text: 'Tengok link aku www.contoh.com' });
  check(await until(() => comments.some((c) => c.user === 'nakal_1' && /ditapis: pautan/.test(c.status)), 3000), 'Komen berpautan ditapis (tidak dihantar ke AI)');
  await sim('comment', { user: 'nakal_2', text: '<img src=x onerror=alert(1)> hakim' });
  check(await until(() => comments.some((c) => c.user === 'nakal_2'), 3000), 'Komen ber-HTML diterima sebagai teks biasa (dipapar melalui textContent)');

  // 4. Hadiah diterima → peranan berubah
  await sim('gift', { user: 'siti_ok', giftId: 7001, giftName: 'Hadiah Ujian P', giftType: 2, diamondCount: 5, repeatCount: 1, repeatEnd: true });
  await sim('gift', { user: 'adam_kl', giftId: 7002, giftName: 'Hadiah Ujian J', giftType: 2, diamondCount: 1, repeatCount: 1, repeatEnd: true });
  check(await until(() => (pipeline.users.get('siti_ok') || {}).role === 'peguam', 4000), 'Hadiah 5 coin → @siti_ok kini PEGUAM');
  check(await until(() => (pipeline.users.get('adam_kl') || {}).role === 'juri', 4000), 'Hadiah 1 coin → @adam_kl kini JURI rakyat');
  // Streak: dikira sekali sahaja pada repeatEnd
  await sim('gift', { user: 'aiman_99', giftId: 7003, giftName: 'Hadiah Streak', giftType: 1, diamondCount: 1, repeatCount: 3, repeatEnd: false, groupId: 'g1' });
  await sim('gift', { user: 'aiman_99', giftId: 7003, giftName: 'Hadiah Streak', giftType: 1, diamondCount: 1, repeatCount: 4, repeatEnd: true, groupId: 'g1' });
  check(await until(() => (pipeline.users.get('aiman_99') || {}).coins === 4, 3000), `Hadiah streak x4 dikira sekali (coin @aiman_99 = ${(pipeline.users.get('aiman_99') || {}).coins})`);

  // 5. Penonton ke-4 + cadangan kes → perbicaraan bermula
  await sim('comment', { user: 'farah23', text: 'kes: Misteri Basikal Hilang Di Kampung' });
  check(await until(() => manager.state !== MS.WAIT_AUD, 6000), `Penonton cukup (4) → ${manager.state}`);
  check(await until(() => [MS.TRIAL, MS.VOTE, MS.VERDICT].includes(manager.state), 30000), 'Perbicaraan bermula');
  const case1 = engine.caseInfo && engine.caseInfo.title;
  check(/Basikal Hilang/i.test(case1 || ''), `Kes dipilih daripada cadangan penonton: "${case1}"`);

  // 6. Kehilangan sambungan TikTok (internet putus di backend) semasa perbicaraan → pulih
  await until(() => engine.stage >= 1, 15000);
  const stageA = engine.stage;
  await sim('drop');
  check(await until(() => manager.state === MS.DOWN, 3000), 'Sambungan TikTok terputus → mahkamah terputus sementara (perbicaraan dijeda)');
  check(engine.state === 'paused', 'Enjin perbicaraan dijeda');
  check(await until(() => [MS.TRIAL, MS.VOTE, MS.VERDICT].includes(manager.state), 12000), 'Penyambung backend sambung semula sendiri (backoff 5 s) → perbicaraan disambung');
  check(engine.stage >= stageA, `Disambung dari sesi ${stageA + 1}, tidak bermula semula`);
  check((pipeline.users.get('siti_ok') || {}).role === 'peguam', 'Data sesi kekal selepas sambung semula (peranan @siti_ok masih peguam)');

  // 7. Backend mati & dimulakan semula (crash / komputer tidur sebentar)
  const stageB = engine.stage;
  await stopServer();
  check(await until(() => manager.state === MS.DOWN, 5000), 'Backend mati → pelayar mengesan "backend terputus" → terputus sementara');
  await sleep(800);
  check(await startServer(), 'Backend dimulakan semula');
  check(await until(() => [MS.TRIAL, MS.VOTE, MS.VERDICT, MS.COMMENTS].includes(manager.state), 15000), 'Pelayar sambung semula SSE & LIVE secara automatik → sesi diteruskan');
  check(manager.report.active && pipeline.users.size >= 5, `Sesi & data penonton tidak hilang (${pipeline.users.size} pengguna, laporan aktif)`);
  check(engine.stage >= stageB, `Perbicaraan diteruskan dari sesi ${stageB + 1}`);

  // 8. Juri mengundi
  check(await until(() => manager.state === MS.VOTE && brain.voteOpen, 40000), 'Undian juri dibuka (Ketua Hakim mengumumkan undian)');
  await sim('comment', { user: 'adam_kl', text: '2' });
  await sim('comment', { user: 'farah23', text: '1' }); // penonton biasa → undi galeri
  check(await until(() => engine.votes.has('adam_kl'), 3000), 'Undi juri LIVE @adam_kl diterima');

  // 9. Keputusan diumumkan
  check(await until(() => manager.state === MS.COMMENTS, 40000), 'Keputusan diumumkan → sesi komen');
  const r1 = engine.lastResult || {};
  check(r1.completed && r1.tally && r1.tally.liveJury === 1 && r1.tally.gallery.total === 1 && r1.verdict && r1.verdict !== 'none', `Keputusan "${r1.verdict}" daripada undi juri (LIVE ${r1.tally && r1.tally.liveJury}, simulasi ${r1.tally && r1.tally.dummyJury}); undi galeri @farah23 dipapar berasingan, tidak dikira`);

  // 10. Kes seterusnya dipilih
  check(await until(() => manager.state === MS.TRIAL && engine.caseInfo && engine.caseInfo.title !== case1, 30000), `Kes seterusnya dipilih: "${engine.caseInfo && engine.caseInfo.title}"`);

  // 11. LIVE tamat
  await sim('end');
  check(await until(() => manager.state === MS.ENDED, 15000), 'LIVE tamat → penutupan → sesi tamat');
  const rep = manager.lastReport || {};
  check(rep.endReason === 'LIVE telah tamat', `Laporan ditutup: ${rep.endReason}`);
  check(rep.cases && rep.cases.length === 2 && rep.cases[0].completed && !rep.cases[1].completed, 'Laporan: kes 1 selesai, kes 2 tidak lengkap');
  check(rep.peakViewers === 57, `Puncak penonton daripada data diterima sahaja (${rep.peakViewers})`);
  check(rep.disconnects === 2, `Laporan merekod ${rep.disconnects} kali terputus (TikTok + backend)`);
  check(pipeline.users.size === 0, 'Peranan & avatar LIVE dikosongkan selepas LIVE tamat');
  check(maxSpeaking <= 1, `Tiada suara bertindih (maksimum ${maxSpeaking} serentak, ${spoken} ayat)`);
  await sleep(1500);
  check(src.status.state === 'ended', 'Pelayar tidak cuba sambung semula selepas LIVE tamat');
} catch (e) {
  check(false, 'Ralat ujian: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e));
} finally {
  manager.setAuto(false);
  src.close();
  await stopServer();
  note('Ujian ini menggunakan sambungan TikTok SIMULASI melalui backend sebenar. Ia tidak membuktikan sambungan ke TikTok LIVE sebenar.');
}
console.log(`\n${pass}/${pass + fail} ujian sesi LIVE penuh (backend) lulus`);
process.exit(fail ? 1 : 0);

