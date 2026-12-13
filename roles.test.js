/*
 * Ujian automatik Fasa 5 dalam Node.js: `npm test`
 * Menjalankan senario yang sama seperti butang "Jalankan ujian automatik" di panel,
 * menggunakan otak AI (mod simulasi) sebenar & pengurus avatar tiruan.
 */
import { LivePipeline } from '../js/live/pipeline.js';
import { runAutoTest } from '../js/live/autotest.js';
import { ChiefBrain } from '../js/brain/brain.js';
import { FakeManager } from './fake-manager.js';

globalThis.fetch = async () => { throw new Error('tiada backend dalam ujian'); };
const mgr = new FakeManager();
mgr.spawnLawyer({}); mgr.spawnLawyer({});
for (let i = 0; i < 30; i++) mgr.spawnJuror({});
for (let i = 0; i < 20; i++) mgr.spawnSpectator({});
const spoken = [];
const brain = new ChiefBrain({ speak: async (t) => { spoken.push(t); } });
await brain.init();
const pipeline = new LivePipeline({ mgr, brain, giftfx: { progress() {}, final() {}, burstAt() {} }, storage: null });

let fail = 0, pass = 0;
await runAutoTest(pipeline, (ok, msg) => {
  if (ok === true) pass++;
  if (ok === false) fail++;
  console.log(`${ok === null ? '•    ' : ok ? 'LULUS' : 'GAGAL'}  ${msg}`);
});
console.log(`\nPengumuman Ketua Hakim (simulasi): ${spoken.length} ayat, contoh:\n  ${spoken.filter((t) => /juri|peguam|hakim|menunggu/.test(t)).slice(0, 4).join('\n  ')}`);
console.log(`\n${pass}/${pass + fail} ujian peranan lulus`);
process.exit(fail ? 1 : 0);
