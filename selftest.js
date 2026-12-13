/*
 * Ujian kendiri penyambung LIVE (tanpa TikTok, tanpa internet): `npm test`
 * Menggunakan pustaka TIRUAN yang meniru tiktok-live-connector v2.
 */
import { EventEmitter } from 'node:events';
import assert from 'node:assert/strict';
import { LiveConnector } from './connector.js';

let instances = [];
let failNext = 0;
class FakeConn extends EventEmitter {
  constructor(user, opts) { super(); this.user = user; this.opts = opts; instances.push(this); }
  async connect() {
    if (failNext > 0) { failNext--; const e = new Error('User is offline'); e.name = 'UserOfflineError'; throw e; }
    return { roomId: 'R' + instances.length };
  }
  async disconnect() { this.closed = true; }
  sendMessage() { throw new Error('TIDAK BOLEH DIPANGGIL'); }
}
const loader = async () => ({ Conn: FakeConn, names: { CHAT: 'chat', GIFT: 'gift', LIKE: 'like', MEMBER: 'member', ROOM_USER: 'roomUser', FOLLOW: 'follow', SHARE: 'share', STREAM_END: 'streamEnd', DISCONNECTED: 'disconnected', ERROR: 'error' } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const results = [];
async function test(name, fn) {
  try { await fn(); results.push(['LULUS', name]); } catch (e) { results.push(['GAGAL', name + ' → ' + e.message]); }
}

await test('Sambung, terima komen v2 & buang pendua (msgId sama)', async () => {
  instances = [];
  const c = new LiveConnector({ loader, backoff: [30, 60] });
  const evs = [];
  c.on('event', (e) => evs.push(e));
  const st = await c.connect('@akaun_ujian');
  assert.equal(st.state, 'connected');
  const conn = instances[0];
  const chat = { common: { msgId: '55' }, user: { uniqueId: 'aiman', nickname: 'Aiman' }, comment: 'salam' };
  conn.emit('chat', chat);
  conn.emit('chat', chat);
  assert.equal(evs.length, 1);
  assert.equal(evs[0].user.uniqueId, 'aiman');
  assert.equal(evs[0].text, 'salam');
  assert.equal(c.counters.duplicates, 1);
  await c.disconnect();
});

await test('Hadiah v2: repeatEnd, repeatCount, diamondCount & nama hadiah dibaca', async () => {
  instances = [];
  const c = new LiveConnector({ loader, backoff: [30] });
  const evs = [];
  c.on('event', (e) => evs.push(e));
  await c.connect('akaun_ujian');
  instances[0].emit('gift', { common: { msgId: '1' }, user: { uniqueId: 'siti' }, giftId: 5655, repeatCount: 4, repeatEnd: false, giftDetails: { giftName: 'Rose', giftType: 1, diamondCount: 1 } });
  instances[0].emit('gift', { common: { msgId: '2' }, user: { uniqueId: 'siti' }, giftId: 5655, repeatCount: 9, repeatEnd: true, giftDetails: { giftName: 'Rose', giftType: 1, diamondCount: 1 } });
  instances[0].emit('gift', { common: { msgId: '3' }, user: { uniqueId: 'adam' }, giftId: 1, repeatCount: 1, repeatEnd: false, giftDetails: { giftName: 'Tanpa Nilai', giftType: 2 } });
  assert.equal(evs.length, 3);
  assert.deepEqual([evs[0].gift.repeatEnd, evs[1].gift.repeatEnd, evs[1].gift.repeatCount], [false, true, 9]);
  assert.equal(evs[1].gift.name, 'Rose');
  assert.equal(evs[1].gift.diamondCount, 1);
  assert.equal(evs[2].gift.diamondCount, null, 'nilai coin tidak diteka');
  await c.disconnect();
});

await test('Terputus → sambung semula automatik; acara sambungan lama diabaikan', async () => {
  instances = [];
  const c = new LiveConnector({ loader, backoff: [30, 60] });
  const states = [];
  const evs = [];
  c.on('status', (s) => states.push(s.state));
  c.on('event', (e) => evs.push(e));
  await c.connect('akaun_ujian');
  const old = instances[0];
  old.emit('disconnected', { code: 1006, reason: 'rangkaian' });
  await sleep(80);
  assert.equal(c.status.state, 'connected');
  assert.equal(instances.length, 2);
  assert.ok(states.includes('reconnecting'));
  old.emit('chat', { common: { msgId: 'x' }, user: { uniqueId: 'lama' }, comment: 'hantu' });
  assert.equal(evs.length, 0);
  await c.disconnect();
});

await test('Pemilik tidak LIVE → cuba semula dengan backoff', async () => {
  instances = [];
  failNext = 2;
  const c = new LiveConnector({ loader, backoff: [20, 40] });
  await c.connect('akaun_ujian');
  assert.equal(c.status.state, 'reconnecting');
  assert.match(c.status.message, /tidak sedang LIVE/);
  await sleep(120);
  assert.equal(c.status.state, 'connected');
  await c.disconnect();
});

await test('LIVE tamat → berhenti, tiada sambung semula', async () => {
  instances = [];
  const c = new LiveConnector({ loader, backoff: [20] });
  await c.connect('akaun_ujian');
  instances[0].emit('streamEnd', { action: 3 });
  instances[0].emit('disconnected', { code: 1000 });
  await sleep(60);
  assert.equal(c.status.state, 'ended');
  assert.equal(instances.length, 1);
});

await test('DISCONNECT manual menghentikan sambung semula', async () => {
  instances = [];
  const c = new LiveConnector({ loader, backoff: [30] });
  await c.connect('akaun_ujian');
  instances[0].emit('disconnected', {});
  await c.disconnect();
  await sleep(80);
  assert.equal(c.status.state, 'idle');
  assert.equal(instances.length, 1);
});

await test('Read-only: tiada sendMessage dipanggil; tiada login dihantar', async () => {
  instances = [];
  const c = new LiveConnector({ loader, signApiKey: '' });
  await c.connect('akaun_ujian');
  assert.ok(!('sessionId' in instances[0].opts) && !('session' in instances[0].opts));
  await c.disconnect();
});

await test('Username tidak sah ditolak', async () => {
  const c = new LiveConnector({ loader });
  await assert.rejects(() => c.connect('nama tidak sah!'));
});

await test('Pustaka tiada → ralat jelas, tiada gelung sambung semula', async () => {
  const c = new LiveConnector({ loader: async () => { const e = new Error('Pustaka tiktok-live-connector belum dipasang'); e.code = 'NO_LIBRARY'; throw e; } });
  await c.connect('akaun_ujian');
  assert.equal(c.status.state, 'error');
  assert.equal(c.wanted, false);
});

for (const [r, n] of results) console.log(`${r}  ${n}`);
const failed = results.filter((r) => r[0] === 'GAGAL').length;
console.log(`\n${results.length - failed}/${results.length} ujian lulus`);
process.exit(failed ? 1 : 0);
