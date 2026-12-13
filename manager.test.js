/*
 * Ujian pengurus LIVE automatik dalam Node.js (Fasa 7): `npm test`
 * Otak, saluran LIVE, enjin perbicaraan, pengurus, laporan & giliran kes SEBENAR;
 * avatar, suara & paparan TIRUAN; sumber LIVE = simulasi pelayar.
 */
import { ChiefBrain } from '../js/brain/brain.js';
import { LivePipeline } from '../js/live/pipeline.js';
import { BrowserSimSource } from '../js/live/sources.js';
import { TrialEngine } from '../js/trial/engine.js';
import { LiveManager } from '../js/manager/livemanager.js';
import { SessionReport } from '../js/manager/report.js';
import { CaseRotation } from '../js/manager/rotation.js';
import { runManagerTest } from '../js/manager/managertest.js';
import { FakeManager } from './fake-manager.js';

globalThis.fetch = async () => { throw new Error('tiada backend dalam ujian'); };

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

const director = {
  current: null,
  say() { return new Promise((resolve) => { const t = setTimeout(() => { this.current = null; resolve(); }, 5); this.current = { resolve, t }; }); },
  stopAll() { if (this.current) { clearTimeout(this.current.t); this.current.resolve(); this.current = null; } },
};
const voice = { settings: { rate: 1 }, chiefProfile: () => ({ voice: null, pitch: 0.7, rate: 0.85, malay: false }) };
const hud = new Proxy({}, { get: () => () => {} });
const brain = new ChiefBrain({ speak: async () => {} });
await brain.init();
// Seperti bridge.js: avatar penonton baharu → otak (pengumuman nama)
mgr.on('add', (av) => { if (av.crowd && av.username && !/^dummy/.test(av.username)) brain.viewerJoined(av.username); });
const pipeline = new LivePipeline({ mgr, brain, giftfx: { progress() {}, final() {}, burstAt() {} }, storage: null });
const engine = new TrialEngine({ mgr, brain, director, voice, hud, roleOf: (n) => (pipeline.users.get(n) || {}).role || null });
const manager = new LiveManager({ mgr, brain, director, voice, engine, pipeline, report: new SessionReport(null), rotation: new CaseRotation(null), hud: { update() {}, screen() {} }, storage: null });

let pass = 0, fail = 0;
brain.onLog = ((orig) => (e) => { if (process.env.DEBUG && e.role === 'hakim') console.log('   [otak]', e.text); orig(e); })(brain.onLog);
await runManagerTest({ manager, pipeline, brain, engine, makeSource: () => new BrowserSimSource() }, (ok, msg) => {
  if (ok === true) pass++;
  if (ok === false) fail++;
  console.log(`${ok === null ? '•    ' : ok ? 'LULUS' : 'GAGAL'}  ${msg}`);
});
console.log('\n--- Contoh laporan sesi (simulasi) ---\n' + manager.report.text(manager.report.history()[0] || manager.lastReport).split('\n').slice(0, 9).join('\n'));
console.log(`\n${pass}/${pass + fail} ujian pengurus LIVE lulus`);
process.exit(fail ? 1 : 0);
