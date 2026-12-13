/*
 * Ujian pengurus LIVE automatik (Fasa 7) — data SIMULASI, tanpa TikTok LIVE.
 * Senario: LIVE bermula → penonton masuk → pembukaan → perbicaraan → sesi komen →
 * pertukaran kes → perbicaraan kedua → terputus sementara & pulih → PAUSE/RESUME →
 * LIVE tamat → laporan → sesi baharu → sambungan gagal dipulihkan → AUTO OFF.
 */
import { MS } from './livemanager.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function runManagerTest({ manager, pipeline, brain, engine, makeSource, restoreFeed }, report) {
  const check = (ok, msg) => report(!!ok, msg);
  const until = async (cond, ms = 60000) => { const end = Date.now() + ms; while (Date.now() < end && !cond()) await sleep(100); return cond(); };
  const inState = (...s) => s.includes(manager.state);

  if (manager.auto) { report(false, 'Matikan AUTO MODE dahulu sebelum ujian'); return; }
  const savedCfg = { ...manager.cfg };
  const savedRotation = { list: [...manager.rotation.list], history: [...manager.rotation.history], cursor: manager.rotation.cursor };
  manager.saveCfg({ minAudience: 3, waitMaxSec: 30, commentSec: 2, casesPerSession: 0, collectSec: 1, voteSec: 2, recoveryTimeoutSec: 4, fast: true, dummyVotes: true });
  manager.rotation.list = ['Ujian Kes Senarai A', 'Ujian Kes Senarai B', 'Ujian Kes Senarai C'];
  manager.rotation.history = [];
  manager.rotation.cursor = 0;
  pipeline.endSession('Ujian pengurus LIVE bermula');
  await sleep(500);

  const src = makeSource();
  src.on('event', (ev) => pipeline.handle(ev));
  const viewersSent = [];
  src.on('event', (ev) => { if (ev.type === 'viewers') viewersSent.push(ev.viewerCount); });
  manager.setFeed({ onStatus: (fn) => src.on('status', fn), status: src.status });
  report(null, 'Menyediakan sumber LIVE simulasi dan konfigurasi ujian pantas');

  try {
    manager.recovery = null;
    manager.setAuto(true);
    check(inState(MS.WAIT_CONN), `AUTO ON tanpa sambungan → ${manager.state}`);

    // 1. LIVE bermula
    await src.connect('ujian_live');
    check(await until(() => inState(MS.WAIT_AUD), 3000), 'Sambungan disahkan → menunggu penonton (sesi & laporan bermula)');
    check(manager.report.active, 'Laporan sesi aktif');

    // 2. Penonton masuk + cadangan kes
    await src.simulate('comment', { user: 'ujian_cadang', text: 'kes: Misteri Ujian Satu' });
    await src.simulate('join', { user: 'ujian_masuk1' });
    check(inState(MS.WAIT_AUD), 'Belum cukup penonton (2/3) → masih menunggu');
    await src.simulate('join', { user: 'ujian_masuk2' });
    check(await until(() => !inState(MS.WAIT_AUD), 4000), `3 penonton → ${manager.state}`);
    check(await until(() => inState(MS.TRIAL, MS.VOTE, MS.VERDICT), 30000), 'Pembukaan → pemilihan kes → perbicaraan');
    check(!!pipeline.mgr.chief, 'Ketua Hakim berada di kedudukan');
    const welcomed = brain.memory.lastLines.some((l) => /ujian_masuk1/.test(l) && /ujian_masuk2/.test(l));
    check(welcomed, 'Penonton baharu disambut sekali gus dalam satu ucapan');
    const case1 = engine.caseInfo && engine.caseInfo.title;
    check(/Misteri Ujian Satu/i.test(case1 || '') && engine.caseInfo.by === 'ujian_cadang', `Kes pertama daripada cadangan penonton: "${case1}"`);

    // 3. Hadiah & undian semasa perbicaraan
    await src.simulate('gift', { user: 'ujian_hadiah', giftId: 'ut', giftName: 'Hadiah Ujian A', giftType: 2, diamondCount: 1, repeatCount: 1, repeatEnd: true });
    await until(() => inState(MS.VOTE), 40000);
    check(inState(MS.VOTE), 'Keadaan undian juri dicapai');
    await src.simulate('comment', { user: 'ujian_galeri', text: '1' });
    check(await until(() => inState(MS.COMMENTS), 40000), 'Keputusan → sesi komen penonton');
    check(manager.report.current.cases.length === 1 && manager.report.current.cases[0].completed, 'Kes pertama direkod sebagai selesai dalam laporan');
    await src.simulate('comment', { user: 'ujian_komen', text: 'Kenapa penjenayah sanggup buat perkara macam ni?' });

    // 4. Pertukaran kes → perbicaraan kedua
    check(await until(() => inState(MS.SWITCH, MS.SELECT, MS.TRIAL), 15000), 'Sesi komen tamat → pertukaran kes');
    check(await until(() => inState(MS.TRIAL) && engine.caseInfo && engine.caseInfo.title !== case1, 30000), `Kes kedua berbeza: "${engine.caseInfo && engine.caseInfo.title}"`);
    check(/Ujian Kes Senarai/.test(engine.caseInfo.title), 'Kes kedua daripada senarai admin (tiada cadangan baharu)');

    // 5. Terputus sementara → pulih
    await until(() => engine.stage >= 2, 20000);
    const stageBefore = engine.stage;
    await src.simulate('drop', {});
    check(await until(() => inState(MS.DOWN), 3000), 'Sambungan terputus → terputus sementara');
    await sleep(300);
    const linesDown = engine.transcript.length;
    check(engine.state === 'paused', 'Perbicaraan dijeda semasa terputus');
    await sleep(1500);
    check(engine.transcript.length <= linesDown + 1, 'Tiada dialog baharu semasa terputus');
    check(await until(() => inState(MS.TRIAL, MS.VOTE, MS.VERDICT), 8000), 'Sambungan pulih → perbicaraan disambung');
    check(engine.stage >= stageBefore && engine.state === 'running', `Perbicaraan disambung dari sesi ${stageBefore + 1}, tidak bermula semula`);
    const texts = engine.transcript.map((l) => l.text);
    check(texts.length === new Set(texts).size, 'Tiada dialog diulang selepas pemulihan');

    // 6. PAUSE / RESUME admin
    manager.pause();
    await sleep(300);
    const nPause = engine.transcript.length;
    await sleep(1200);
    check(manager.paused && engine.transcript.length <= nPause + 1, 'PAUSE menghentikan perbicaraan');
    manager.resume();
    check(await until(() => engine.transcript.length > nPause + 1 || engine.state === 'idle', 8000), 'RESUME menyambung perbicaraan');

    // 7. LIVE tamat
    await src.simulate('end', {});
    check(await until(() => inState(MS.ENDED), 15000), 'LIVE tamat → penutupan → sesi tamat');
    const rep = manager.lastReport;
    check(rep && rep.endReason === 'LIVE telah tamat', `Laporan ditutup dengan sebab: ${rep && rep.endReason}`);
    check(rep.cases.length === 2 && rep.cases[0].completed && !rep.cases[1].completed, 'Laporan: 2 kes (1 selesai, 1 tidak lengkap kerana LIVE tamat)');
    check(rep.counts.gifts === 1 && rep.counts.comments >= 3, `Laporan: hadiah ${rep.counts.gifts}, komen ${rep.counts.comments} (hanya yang diterima)`);
    const peakOk = viewersSent.length ? rep.peakViewers === Math.max(...viewersSent) : rep.peakViewers === null;
    check(peakOk, `Puncak penonton hanya daripada data diterima (${rep.peakViewers === null ? 'tiada data' : rep.peakViewers})`);
    check(rep.disconnects === 1, `Laporan: ${rep.disconnects} kali terputus`);
    check(pipeline.users.size === 0, 'Peranan & avatar LIVE dikosongkan untuk LIVE seterusnya');
    check(/Pendapatan tidak dikira/.test(manager.report.text(rep)), 'Laporan tidak mereka pendapatan');

    // 8. LIVE baharu → sambungan gagal dipulihkan
    await src.connect('ujian_live');
    check(await until(() => inState(MS.WAIT_AUD), 3000), 'LIVE baharu → sesi baharu (menunggu penonton)');
    manager.onConn({ state: 'reconnecting', message: 'ujian: tiada sambungan' });
    check(inState(MS.DOWN), 'Terputus (tanpa pemulihan)');
    check(await until(() => inState(MS.ENDED), 12000), 'Masa pemulihan tamat → penutupan dengan status jelas');
    check(/gagal dipulihkan/.test(manager.lastReport.endReason) && manager.lastReport.errors.length > 0, 'Ralat sambungan direkod dalam laporan');
  } finally {
    manager.setAuto(false);
    await src.disconnect().catch(() => {});
    check(inState(MS.OFF), 'AUTO OFF → mod auto mati');
    manager.saveCfg(savedCfg);
    Object.assign(manager.rotation, savedRotation);
    manager.rotation.save();
    if (restoreFeed) restoreFeed();
    report(null, 'Ujian menggunakan sumber LIVE SIMULASI. Ia tidak membuktikan automasi dengan TikTok LIVE sebenar.');
  }
}
