/*
 * Jambatan antara otak AI (js/brain) dan sistem visual/suara sedia ada.
 * Otak tidak tahu apa-apa tentang Three.js; semua sambungan dibuat di sini:
 *  - ayat otak → SpeechDirector (belon teks terapung + suara, giliran tanpa pertindihan)
 *  - gerak isyarat → avatar Ketua Hakim (angguk, minta diam, tukul…)
 *  - keadaan sidang → skrin maklumat dalam mahkamah (objek Fasa 1)
 *  - viewer masuk (avatar baharu) → pengumuman nama
 */
import { ChiefBrain } from './brain.js';

const SCREEN = {
  menunggu: ['AI MAHKAMAH LIVE', 'Sidang akan bermula'],
  dibuka: ['MAHKAMAH BERSIDANG', 'Sila ambil tempat'],
  cadangan: ['CADANGAN KES DIBUKA', 'Taip  kes: tajuk  ·  undi dengan nombor'],
  ditangguh: ['SIDANG DITANGGUHKAN', 'Terima kasih kerana menonton'],
};

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function createBrainBridge({ mgr, voice, director, court }) {
  const chief = () => mgr.chief || mgr.spawnChief({ walk: false });

  async function speak(text, action) {
    const av = chief();
    if (action === 'gavel') {
      mgr.gavel();
      await wait(2700);
    } else if (action) {
      mgr.play(av, action === 'nod' ? 'react' : 'gesture', { type: action });
    }
    const p = voice.chiefProfile();
    // Teks sama untuk belon & suara; simbol @ _ . dalam nama tidak dibaca oleh suara
    const spoken = text.replace(/@/g, '').replace(/([a-z0-9])[_.]+(?=[a-z0-9])/gi, '$1 ');
    await director.say(av, text, {
      voice: p.voice, pitch: p.pitch, rate: p.rate, textOnly: !p.malay, gender: 'm', spoken,
    });
  }

  let lastScreen = '';
  function updateScreen(st) {
    if (brain.trialActive) return; // Fasa 6: skrin dikawal oleh perbicaraan
    const [title, sub] = st.phase === 'perbicaraan' && st.caseTitle
      ? ['KES HARI INI', st.caseTitle]
      : SCREEN[st.phase] || SCREEN.menunggu;
    const key = title + '|' + sub;
    if (key !== lastScreen && court.screen) {
      court.screen.draw(title, sub);
      lastScreen = key;
    }
  }

  const listeners = { state: [], log: [] };
  const brain = new ChiefBrain({
    speak,
    onState: (st) => { updateScreen(st); listeners.state.forEach((f) => f(st)); },
    onLog: (e) => listeners.log.forEach((f) => f(e)),
  });

  // Viewer baharu (avatar juri/penonton yang muncul) → umum nama
  mgr.on('add', (av) => { if (av.crowd && av.username) brain.viewerJoined(av.username); });

  // Simulasi komen automatik daripada viewer dummy yang sedang berada di mahkamah
  const AUTO = [
    'Assalamualaikum hakim.', 'Hari ini kita bicara kes apa?', 'Saya nak cadangkan satu kes.',
    'Kenapa penjenayah sanggup buat perkara macam ni?', 'Mantap hakim!', 'Siapa hakim ni sebenarnya?',
    'kes: Misteri Kunci Rumah Hilang', 'kes: Siapa Ambil Ayam Goreng Mak', '1', '2', 'Terima kasih hakim',
    'Saya rasa dia bersalah', 'Bila nak mula?', 'Hello semua dari Johor',
  ];
  let autoTimer = null;
  function autoComments(on) {
    clearTimeout(autoTimer);
    autoTimer = null;
    if (!on) return;
    const tick = () => {
      const pool = mgr.crowd.filter((a) => a.username && !a.leaving);
      const av = pool[Math.floor(Math.random() * pool.length)];
      if (av && !brain.inbox.length) {
        const text = AUTO[Math.floor(Math.random() * AUTO.length)];
        brain.comment(av.username, text);
        if (Math.random() < 0.5) av.overlay(/\?/.test(text) ? 'raise' : 'nod');
      }
      autoTimer = setTimeout(tick, 7000 + Math.random() * 8000);
    };
    autoTimer = setTimeout(tick, 1500);
  }

  return {
    brain,
    autoComments,
    onState: (f) => listeners.state.push(f),
    onLog: (f) => listeners.log.push(f),
    stopAll() {
      brain.stop();
      director.stopAll();
    },
  };
}
