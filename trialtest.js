/*
 * Ujian perbicaraan penuh (pantas, teks sahaja) — tanpa TikTok LIVE.
 * Komen, cadangan, undi dan hadiah disuntik terus ke otak (data SIMULASI).
 * Digunakan oleh butang panel dan `npm test` (tests/trial.test.js).
 */
import { STAGES } from './writer.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function runTrialTest({ engine, brain, director, setRole }, report) {
  const check = (ok, msg) => report(!!ok, msg);
  if (engine.state !== 'idle') { report(false, 'Perbicaraan sedang berjalan; hentikan dahulu'); return; }

  // Pantau pertindihan ucapan
  let active = 0, maxActive = 0;
  const origSay = director.say.bind(director);
  director.say = (...a) => { active++; maxActive = Math.max(maxActive, active); return origSay(...a).finally(() => { active--; }); };

  const stagesSeen = [];
  const onState = (st) => { if (st.stage >= 0 && stagesSeen[stagesSeen.length - 1] !== st.stage) stagesSeen.push(st.stage); };
  engine.on('state', onState);

  const before = brain.memory.casesHeard.length;
  brain.memory.suggestions = [];
  setRole('ujian_juri1', 'juri');
  setRole('ujian_juri2', 'juri');
  report(null, 'Memulakan perbicaraan pantas (teks sahaja, undian 4 s, cadangan 3 s)');

  await engine.start({ title: '', fast: true, collectSeconds: 3, voteSeconds: 4, pauseMs: 0, lineGapMs: 0, dummyVotes: true, autoLoop: false });

  // Cadangan kes + sokongan semasa tempoh kutipan
  await sleep(300);
  brain.comment('ujian_a', 'kes: Misteri Basikal Hilang Di Surau');
  brain.comment('ujian_b', 'kes: Siapa Makan Kuih Raya');
  brain.comment('ujian_c', '1');
  brain.comment('ujian_d', '1');
  brain.comment('ujian_e', 'kes: misteri basikal hilang di surau'); // pendua → tambah sokongan
  // Tunggu sesi hujah, kemudian suntik soalan galeri & hadiah (perlu ditangguh)
  const until = async (cond, ms = 60000) => { const end = Date.now() + ms; while (Date.now() < end && !cond()) await sleep(100); return cond(); };
  await until(() => engine.stage >= 2);
  brain.comment('ujian_soal', 'Ada saksi tak dalam kes basikal ni?');
  brain.gift({ user: 'ujian_hadiah', gift: 'Hadiah Ujian B', count: 1, coins: 10, role: null });
  const giftDeferred = brain.inbox.some((e) => e.type === 'gift');
  await until(() => engine.stage === 6 && engine.voting, 60000);
  brain.comment('ujian_juri1', '1');
  brain.comment('ujian_juri2', 'tidak bersalah');
  brain.comment('ujian_juri1', '2'); // tukar undi: yang terakhir dikira
  brain.comment('ujian_galeri', 'bersalah');
  await until(() => engine.state === 'idle', 90000);
  engine.h.state = engine.h.state.filter((f) => f !== onState);
  director.say = origSay;

  const tr = engine.transcript;
  const t = engine.tally();
  check(engine.caseInfo && /basikal/i.test(engine.caseInfo.title) && engine.caseInfo.by === 'ujian_a', `Kes dipilih ikut sokongan tertinggi: "${engine.caseInfo && engine.caseInfo.title}" oleh @${engine.caseInfo && engine.caseInfo.by}`);
  check(tr.some((l) => l.who === 'chief' && l.text.includes(engine.caseInfo.title)), 'Ketua Hakim mengumumkan tajuk terpilih');
  check(JSON.stringify(stagesSeen) === JSON.stringify(STAGES.map((_, i) => i)), `8 sesi berjalan mengikut urutan (${stagesSeen.map((i) => i + 1).join(' → ')})`);
  for (const who of ['pros', 'def', 'guest']) check(tr.some((l) => l.who === who), `Watak ${({ pros: 'Pendakwa Raya', def: 'Peguam Bela', guest: 'Hakim Jemputan' })[who]} bercakap`);
  check(tr.filter((l) => l.who !== 'chief').every((l) => l.tag === 'SIMULASI'), 'Semua hujah watak dilabel SIMULASI');
  check(maxActive === 1, `Tiada dialog bertindih (maksimum ucapan serentak: ${maxActive})`);
  check(tr.some((l) => /ujian_soal/.test(l.text)), 'Soalan relevan galeri (@ujian_soal) dipilih & dijawab dalam soal jawab');
  check(giftDeferred, 'Hadiah semasa hujah ditangguh (tidak mengganggu urutan)');
  check(!brain.inbox.some((e) => e.type === 'gift'), 'Hadiah tertunda dijawab selepas/semasa jeda');
  check(t.liveJury === 2 && t.gallery.total === 1, `Undian: 2 juri LIVE, 1 galeri berasingan (dapat ${t.liveJury} / ${t.gallery.total})`);
  const verdictLine = tr.find((l) => /didapati|seri|Tiada undian/.test(l.text));
  const expected = !t.jury.total ? 'Tiada' : t.jury.g > t.jury.n ? 'didapati bersalah' : t.jury.n > t.jury.g ? 'tidak bersalah' : 'seri';
  check(verdictLine && verdictLine.text.toLowerCase().includes(expected.toLowerCase()), `Keputusan selaras undian (${t.jury.g} bersalah / ${t.jury.n} tidak bersalah, juri simulasi ${t.dummyJury})`);
  check(tr.some((l) => /simulasi/i.test(l.text) && l.stage === 'Rumusan Ketua Hakim'), 'Rumusan menyatakan keputusan simulasi, bukan mahkamah sebenar');
  check(!brain.paused && !brain.trialActive && !brain.voteOpen, 'Otak AI kembali ke mod biasa selepas perbicaraan');
  check(brain.memory.casesHeard.length === before + 1, 'Tajuk direkod supaya tidak diulang');

  // Kes sebenar: fakta hanya daripada admin, dengan sumber
  report(null, 'Ujian kes sebenar (2 fakta admin, sesi 1–2 sahaja)');
  await engine.start({ title: 'Ujian Kes Sebenar', realCase: true, facts: [{ text: 'Fakta ujian satu.', source: 'Sumber Ujian A' }, { text: 'Fakta ujian dua.', source: 'Sumber Ujian B' }], fast: true, collectSeconds: 0, voteSeconds: 1, pauseMs: 0, lineGapMs: 0 });
  await until(() => engine.stage >= 2, 30000);
  engine.stop();
  await until(() => engine.state === 'idle', 10000);
  const facts = engine.transcript.filter((l) => /^FAKTA/.test(l.tag || ''));
  check(facts.length === 2 && facts.every((l) => /Sumber Ujian/.test(l.tag)), 'Fakta kes sebenar dipapar dengan label FAKTA + sumber (tiada fakta lain direka)');
  check(engine.transcript.some((l) => /bukan keputusan mana-mana mahkamah sebenar/.test(l.text)), 'Penafian kes sebenar diumumkan pada pembukaan');
  check(engine.state === 'idle' && !brain.paused, 'HENTIKAN menamatkan perbicaraan dengan selamat');
  setRole('ujian_juri1', null);
  setRole('ujian_juri2', null);
  report(null, 'Ujian menggunakan data simulasi. Ia tidak membuktikan komen/undian TikTok sebenar.');
}
