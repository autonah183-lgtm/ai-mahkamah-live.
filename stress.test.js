/*
 * Fasa 8: ujian beban (anggaran LIVE panjang) — tanpa Three.js.
 * 6,000 penonton masuk, 8,000 komen, 1,500 hadiah, like & penonton keluar,
 * melalui saluran LIVE + otak sebenar. Menyemak masa pemprosesan dan saiz struktur data.
 * Ini mengukur LOGIK sahaja, bukan RAM/GPU telefon Android sebenar.
 */
import { ChiefBrain } from '../js/brain/brain.js';
import { LivePipeline } from '../js/live/pipeline.js';
import { normalizeChat, normalizeGift, normalizeMember, normalizeLike } from '../js/live/normalize.js';
import { FakeManager } from './fake-manager.js';

globalThis.fetch = async () => { throw new Error('tiada backend'); };
let pass = 0, fail = 0;
const check = (ok, msg) => { ok ? pass++ : fail++; console.log(`${ok ? 'LULUS' : 'GAGAL'}  ${msg}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const mgr = new FakeManager();
const brain = new ChiefBrain({ speak: async () => {} });
await brain.init();
const pipeline = new LivePipeline({ mgr, brain, giftfx: { progress() {}, final() {}, burstAt() {} }, storage: null });
pipeline.setConfig({ thresholds: { juri: 10, peguam: 100, hakim: 1000 }, giftCatalog: {} });

global.gc && global.gc();
const heap0 = process.memoryUsage().heapUsed;
const N_USERS = 6000;
const user = (i) => ({ uniqueId: 'penonton_' + i, nickname: 'P' + i, userId: 'u' + i });
let id = 1;
const t0 = performance.now();
let worst = 0;
const timed = (ev) => { const a = performance.now(); pipeline.handle(ev); worst = Math.max(worst, performance.now() - a); };
for (let i = 0; i < N_USERS; i++) {
  timed(normalizeMember({ common: { msgId: id++ }, user: user(i) }));
  if (i % 3 === 0) timed(normalizeChat({ common: { msgId: id++ }, user: user(i), comment: 'Komen ujian nombor ' + i }));
  if (i % 4 === 0) timed(normalizeLike({ common: { msgId: id++ }, user: user(i), likeCount: 5, totalLikeCount: i * 5 }));
  if (i % 4 === 1) timed(normalizeGift({ common: { msgId: id++ }, user: user(i % 900), giftId: 1, repeatCount: 1, repeatEnd: true, giftDetails: { giftName: 'Hadiah Beban', giftType: 2, diamondCount: (i % 7) + 1 } }));
  if (i % 2 === 0) timed(normalizeChat({ common: { msgId: id++ }, user: user(i), comment: 'Komen kedua ' + i }));
  if (i % 50 === 0) await sleep(0);
}
const elapsed = performance.now() - t0;
await sleep(3000); // biar barisan avatar & otak bergerak
global.gc && global.gc();
const heap1 = process.memoryUsage().heapUsed;
const s = pipeline.snapshot ? pipeline.snapshot() : {};
const events = id - 1;
check(elapsed / events < 2, `${events} acara diproses dalam ${(elapsed / 1000).toFixed(1)} s (${(elapsed / events).toFixed(3)} ms setiap acara)`);
check(worst < 50, `Acara paling perlahan ${worst.toFixed(1)} ms (< 50 ms, tiada sekatan bingkai ketara)`);
check(mgr.avatars.length <= 60 + 110 + 10, `Avatar tidak melebihi kerusi mahkamah: ${mgr.avatars.length} avatar untuk ${N_USERS} penonton (didudukkan berperingkat)`);
const waitTotal = Object.values(pipeline.waiting).reduce((a, l) => a + l.length, 0);
check(waitTotal <= 600, `Senarai menunggu terhad: ${waitTotal}`);
check(brain.inbox.length <= 3, `Giliran komen ke AI terhad: ${brain.inbox.length}`);
check(brain.memory.transcript.length <= 80 && brain.memory.lastLines.length <= 25, 'Transkrip otak terhad (80 / 25)');
console.log(`•      Rekod pengguna sesi: ${pipeline.users.size} (disimpan sepanjang LIVE untuk coin & peranan; termasuk dalam ukuran heap di bawah)`);
check(brain.memory.viewers.size <= 2500, `Memori penonton otak terhad: ${brain.memory.viewers.size}`);
const mb = (heap1 - heap0) / 1048576;
check(mb < 40, `Pertambahan heap JS ≈ ${mb.toFixed(1)} MB selepas ${events} acara`);
console.log(`\n${pass}/${pass + fail} ujian beban lulus (logik sahaja; RAM/GPU telefon sebenar belum diukur)`);
void s;
process.exit(fail ? 1 : 0);
