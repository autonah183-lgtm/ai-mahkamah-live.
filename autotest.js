/*
 * Ujian automatik Fasa 5 dalam pelayar (pada mahkamah sebenar, data SIMULASI).
 * Menguji: pendua, streak, naik taraf, hadiah tanpa nilai, kategori hadiah,
 * kerusi terhad + senarai menunggu, kerusi kosong diisi automatik,
 * tiada avatar berganda, dan pengosongan sesi.
 * Konfigurasi asal dipulihkan selepas ujian.
 */
import { BrowserSimSource } from './sources.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(cond, ms = 8000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (cond()) return true;
    await sleep(150);
  }
  return cond();
}

export async function runAutoTest(pipeline, report) {
  const mgr = pipeline.mgr;
  const original = JSON.parse(JSON.stringify(pipeline.cfg));
  const src = new BrowserSimSource();
  src.on('event', (ev) => pipeline.handle(ev));
  const gift = (user, name, coins, extra = {}) => src.simulate('gift', { user, giftId: 'ut-' + name, giftName: name, giftType: 2, diamondCount: coins, repeatCount: 1, repeatEnd: true, ...extra });
  const userRole = (n) => (pipeline.users.get(n) || {}).role;
  const avatarsOf = (n) => mgr.avatars.filter((a) => a.username === n && !a.leaving);
  const noDup = () => {
    const c = {};
    for (const a of mgr.avatars) if (a.username && !a.leaving) c[a.username] = (c[a.username] || 0) + 1;
    return Object.entries(c).filter(([, v]) => v > 1).map(([k]) => k);
  };
  const check = (ok, msg) => report(!!ok, msg);

  report(null, 'Menyediakan: sesi dikosongkan, konfigurasi ujian sementara (10 / 500 / 1000 coin)');
  pipeline.endSession('Ujian automatik bermula');
  await sleep(700);
  pipeline.setConfig({
    thresholds: { juri: 10, peguam: 500, hakim: 1000 },
    giftCatalog: { 'Hadiah Kategori Ujian': { coins: null, role: 'peguam' } },
    seatViewers: true,
    idleReleaseMin: null,
  });
  await src.connect('ujian_automatik');

  try {
    // 1. Pendua
    const g0 = pipeline.stats.gifts;
    await src.simulate('gift', { user: 'ut_pendua', giftId: 'ut-a', giftName: 'Hadiah Ujian A', giftType: 2, diamondCount: 1, repeatCount: 1, repeatEnd: true, msgId: 'ut-sama' });
    await src.simulate('gift', { user: 'ut_pendua', giftId: 'ut-a', giftName: 'Hadiah Ujian A', giftType: 2, diamondCount: 1, repeatCount: 1, repeatEnd: true, msgId: 'ut-sama' });
    await sleep(200);
    check(pipeline.stats.gifts === g0 + 1 && pipeline.stats.duplicates >= 1, 'Hadiah pendua (ID sama) diproses sekali sahaja');

    // 2. Streak
    await src.streak({ user: 'ut_streak', gift: { id: 'ut-s', name: 'Hadiah Ujian A', coins: 1 }, count: 6 });
    await sleep(300);
    const us = pipeline.users.get('ut_streak');
    check(us && us.coins === 6 && us.role === 'penonton', `Streak x6 dikira sekali = 6 coin, kekal penonton (dapat ${us && us.coins} coin, ${us && us.role})`);

    // 3. Naik taraf ke juri
    await gift('ut_streak', 'Hadiah Ujian B', 10);
    await waitFor(() => avatarsOf('ut_streak').some((a) => a.role === 'juror'));
    check(userRole('ut_streak') === 'juri' && avatarsOf('ut_streak').length === 1 && avatarsOf('ut_streak')[0].role === 'juror', 'Jumlah 16 coin ≥ 10 → juri rakyat, avatar di ruang juri (satu avatar)');

    // 4. Hadiah tanpa nilai coin & tiada dalam katalog
    await gift('ut_tiada', 'Hadiah Misteri Ujian', null);
    await sleep(300);
    const ut = pipeline.users.get('ut_tiada');
    check(ut && ut.coins === null && ut.role === 'penonton', 'Hadiah tanpa nilai coin tidak diteka & tidak menukar peranan');

    // 5. Kategori hadiah (admin): Hadiah Kategori Ujian → peguam
    await gift('ut_kategori', 'Hadiah Kategori Ujian', null);
    await waitFor(() => avatarsOf('ut_kategori').some((a) => a.role === 'lawyer'));
    check(userRole('ut_kategori') === 'peguam' && avatarsOf('ut_kategori')[0]?.role === 'lawyer', 'Kategori hadiah "Hadiah Kategori Ujian" → peguam berjalan ke meja peguam');

    // 6. Kerusi peguam terhad (4) → senarai menunggu
    const lawyers = ['ut_p1', 'ut_p2', 'ut_p3', 'ut_p4', 'ut_p5'];
    for (const n of lawyers) { await gift(n, 'Hadiah Ujian D', 500); await sleep(120); }
    await waitFor(() => mgr.lawyers.filter((l) => l.live).length >= 4, 9000);
    await sleep(800);
    const liveLawyers = mgr.lawyers.filter((l) => l.live && !l.leaving).length;
    const waitP = pipeline.waiting.peguam.length;
    check(liveLawyers === 4 && waitP === 2, `Kerusi peguam penuh: 4 duduk, 2 dalam senarai menunggu (dapat ${liveLawyers} duduk, ${waitP} menunggu)`);
    const waiterFirst = pipeline.waiting.peguam[0];
    check(waiterFirst && avatarsOf(waiterFirst).length === 1, `Pengguna menunggu duduk sementara (galeri/juri) tanpa avatar berganda (@${waiterFirst})`);

    // 7. Naik taraf peguam → hakim membebaskan kerusi peguam → senarai menunggu diisi automatik
    const seatedP = mgr.lawyers.find((l) => l.live && !l.leaving);
    const promoted = seatedP.username;
    await gift(promoted, 'Hadiah Ujian E', 1000);
    const drained = await waitFor(() => avatarsOf(waiterFirst).some((a) => a.role === 'lawyer'), 10000);
    check(userRole(promoted) === 'hakim' && avatarsOf(promoted).some((a) => a.role === 'guest'), `@${promoted} naik taraf ke hakim jemputan & masuk ke kerusi hakim`);
    check(drained, `Kerusi peguam yang kosong diisi automatik oleh @${waiterFirst} daripada senarai menunggu`);

    // 8. Kerusi hakim terhad (5)
    for (const n of ['ut_h1', 'ut_h2', 'ut_h3', 'ut_h4', 'ut_h5']) { await gift(n, 'Hadiah Ujian E', 1000); await sleep(120); }
    await waitFor(() => mgr.guests.filter((g) => g.live).length >= 5, 10000);
    await sleep(800);
    check(mgr.guests.filter((g) => g.live && !g.leaving).length === 5 && pipeline.waiting.hakim.length === 1, `Kerusi hakim penuh: 5 duduk, 1 menunggu (dapat ${mgr.guests.filter((g) => g.live && !g.leaving).length} / ${pipeline.waiting.hakim.length})`);

    // 9. Tiada avatar berganda
    const dups = noDup();
    check(!dups.length, 'Tiada avatar berganda bagi mana-mana username' + (dups.length ? ` (berganda: ${dups.join(', ')})` : ''));

    // 10. Kosongkan sesi
    pipeline.endSession('Ujian automatik: LIVE tamat');
    await sleep(900);
    check(pipeline.users.size === 0 && Object.values(pipeline.waiting).every((l) => !l.length) && !mgr.avatars.some((a) => a.live && !a.leaving), 'LIVE tamat: peranan, senarai menunggu & avatar LIVE dikosongkan');
  } finally {
    await src.disconnect();
    pipeline.setConfig(original);
    report(null, 'Konfigurasi asal dipulihkan. Ujian ini menggunakan data simulasi, bukan hadiah TikTok sebenar.');
  }
}
