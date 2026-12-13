/*
 * Ujian perbicaraan penuh dalam Node.js (Fasa 6): `npm test`
 * Otak AI (mod simulasi) & enjin perbicaraan SEBENAR; avatar, suara & paparan TIRUAN.
 */
import { TrialEngine } from '../js/trial/engine.js';
import { runTrialTest } from '../js/trial/trialtest.js';
import { ChiefBrain } from '../js/brain/brain.js';
import { FakeManager } from './fake-manager.js';

globalThis.fetch = async () => { throw new Error('tiada backend dalam ujian'); };

class TrialManager extends FakeManager {
  constructor() {
    super();
    this.chief = { role: 'chief', look: {}, overlay() {}, username: '' };
  }
  spawnChief() { return this.chief; }
  play() {}
  gavel() { return true; }
  crowdAct() {}
}
const mgr = new TrialManager();
mgr.spawnLawyer({}); mgr.spawnLawyer({});
for (let i = 0; i < 12; i++) mgr.spawnJuror({});
mgr.lawyers.forEach((l, i) => { l.home = { side: i ? 'pembela' : 'pendakwa' }; l.look = {}; });

// Pengarah ucapan tiruan: satu ucapan pada satu masa (seperti SpeechDirector)
const director = {
  current: null,
  say(av, text) {
    return new Promise((resolve) => {
      const t = setTimeout(() => { this.current = null; resolve(); }, 5);
      this.current = { resolve, t };
    });
  },
  stopAll() { if (this.current) { clearTimeout(this.current.t); this.current.resolve(); this.current = null; } },
};
const voice = { settings: { rate: 1 }, chiefProfile: () => ({ voice: null, pitch: 0.7, rate: 0.85, malay: false }) };
const hud = new Proxy({}, { get: () => () => {} });
const spoken = [];
const brain = new ChiefBrain({ speak: async (t) => { spoken.push(t); } });
await brain.init();
const roles = new Map();
const engine = new TrialEngine({ mgr, brain, director, voice, hud, roleOf: (n) => roles.get(n) || null });

let pass = 0, fail = 0;
let sample = [];
engine.on('line', (l) => { if (['pros', 'def', 'guest'].includes(l.who) && !sample.some((x) => x.who === l.who)) sample.push(l); });
await runTrialTest({ engine, brain, director, setRole: (n, r) => (r ? roles.set(n, r) : roles.delete(n)) }, (ok, msg) => {
  if (ok === true) pass++;
  if (ok === false) fail++;
  console.log(`${ok === null ? '•    ' : ok ? 'LULUS' : 'GAGAL'}  ${msg}`);
});
console.log('\nContoh dialog (templat simulasi):\n' + sample.map((l) => `  [${l.who}] ${l.text}`).join('\n'));
console.log(`Otak menjawab semasa/selepas jeda: ${spoken.length} ayat (cth. "${spoken[0] || '-'}")`);
console.log(`\n${pass}/${pass + fail} ujian perbicaraan lulus`);
process.exit(fail ? 1 : 0);
