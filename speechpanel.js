/* Panel ujian Fasa 3: suara AI + teks percakapan terapung. */
import { unlockAudio } from '../avatars/manager.js';

const SAMPLE = 'Sidang dibuka. Semua yang hadir diminta bertenang dan memberi perhatian kepada mahkamah.';

export function initSpeechPanel(mgr, voice, director) {
  const $ = (id) => document.getElementById(id);
  const who = $('spWho');
  const text = $('spText');
  const voiceSel = $('spVoice');
  const male = $('spMale');
  const vol = $('spVol');
  const rate = $('spRate');
  const status = $('spStatus');
  const vinfo = $('spVoiceInfo');
  text.value = SAMPLE;

  /* ---- Senarai penutur ---- */
  function speakers() {
    const list = mgr.main.map((a) => ({ id: a.id, label: a.role === 'chief' ? 'Ketua Hakim' : `${a.name}${a.username ? ' · @' + a.username : ''}` }));
    list.push({ id: 'juri', label: 'Juri rawak' }, { id: 'penonton', label: 'Penonton rawak' });
    return list;
  }
  function refreshWho() {
    const keep = who.value;
    who.innerHTML = '';
    for (const s of speakers()) {
      const o = document.createElement('option');
      o.value = s.id;
      o.textContent = s.label;
      who.appendChild(o);
    }
    if ([...who.options].some((o) => o.value === keep)) who.value = keep;
  }
  mgr.on('add', (a) => { if (!a.crowd) refreshWho(); });
  mgr.on('remove', (a) => { if (!a.crowd) setTimeout(refreshWho, 0); });
  mgr.on('rename', refreshWho);
  refreshWho();

  function resolveSpeaker(id) {
    if (id === 'juri' || id === 'penonton') {
      const pool = mgr.crowd.filter((a) => a.role === (id === 'juri' ? 'juror' : 'penonton') && !a.leaving);
      return pool[Math.floor(Math.random() * pool.length)] || null;
    }
    return mgr.avatars.find((a) => a.id === id) || null;
  }

  /* ---- Suara ---- */
  function refreshVoices() {
    const keep = voice.settings.voiceURI || 'auto';
    voiceSel.innerHTML = '';
    const auto = document.createElement('option');
    auto.value = 'auto';
    auto.textContent = 'Auto (Bahasa Melayu)';
    voiceSel.appendChild(auto);
    for (const v of voice.voices) {
      const o = document.createElement('option');
      o.value = v.voiceURI;
      o.textContent = `${v.name} (${v.lang})`;
      voiceSel.appendChild(o);
    }
    voiceSel.value = [...voiceSel.options].some((o) => o.value === keep) ? keep : 'auto';
    if (!voice.supported) {
      vinfo.textContent = 'Pelayar ini tiada SpeechSynthesis: teks dipaparkan tanpa suara.';
    } else if (!voice.voices.length) {
      vinfo.textContent = 'Memuatkan senarai suara…';
    } else {
      const ms = voice.malayVoices();
      const p = voice.pick('m');
      vinfo.textContent = ms.length
        ? `Suara Melayu ditemui: ${ms.map((v) => v.name).join(', ')}`
        : `Tiada suara Melayu pada peranti ini. Digunakan: ${p.voice ? p.voice.name : 'lalai'}. Pasang data suara "Bahasa Melayu" dalam tetapan Text-to-speech Android.`;
    }
  }
  voice.onVoices(refreshVoices);
  refreshVoices();

  voiceSel.addEventListener('change', () => voice.save({ voiceURI: voiceSel.value }));
  male.checked = !!voice.settings.forceMale;
  male.addEventListener('change', () => voice.save({ forceMale: male.checked }));
  vol.value = voice.settings.volume;
  rate.value = voice.settings.rate;
  const showVals = () => {
    $('spVolOut').textContent = Math.round(vol.value * 100) + '%';
    $('spRateOut').textContent = Number(rate.value).toFixed(1) + 'x';
  };
  showVals();
  vol.addEventListener('input', () => { voice.save({ volume: +vol.value }); showVals(); });
  rate.addEventListener('input', () => { voice.save({ rate: +rate.value }); showVals(); });

  /* ---- PLAY / STOP ---- */
  $('spPlay').addEventListener('click', () => {
    unlockAudio();
    const av = resolveSpeaker(who.value);
    if (!av) { status.textContent = 'Tiada watak untuk bercakap. Spawn watak dahulu.'; return; }
    director.say(av, text.value);
  });
  $('spStop').addEventListener('click', () => {
    demoRun++;
    director.stopAll();
  });

  /* ---- Demo sidang: beberapa watak bercakap mengikut giliran ---- */
  let demoRun = 0;
  $('spDemo').addEventListener('click', async () => {
    unlockAudio();
    const run = ++demoRun;
    director.stopAll();
    const chief = mgr.chief || mgr.spawnChief({ walk: false });
    const pendakwa = mgr.lawyers.find((l) => l.home.side === 'pendakwa') || mgr.spawnLawyer({ walk: false });
    const pembela = mgr.lawyers.find((l) => l.home.side === 'pembela') || mgr.spawnLawyer({ walk: false, female: true });
    const juror = resolveSpeaker('juri');
    const alive = () => run === demoRun;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));

    mgr.gavel();
    await wait(2700);
    if (!alive()) return;
    await director.say(chief, 'Sidang dibuka. Semua yang hadir diminta bertenang.');
    if (!alive()) return;
    mgr.play(pendakwa, 'stand');
    await wait(1500);
    await director.say(pendakwa, 'Yang Arif, pihak pendakwaan akan membuktikan bahawa nasi lemak bos telah hilang pada pagi Isnin.');
    if (!alive()) return;
    mgr.play(pendakwa, 'sit');
    mgr.play(pembela, 'stand');
    await wait(1500);
    await director.say(pembela, 'Bantahan, Yang Arif. Anak guam saya hanya mengambil sambal, bukan nasi lemak.');
    if (!alive()) return;
    mgr.play(pembela, 'sit');
    if (mgr.guest) await director.say(mgr.guest, 'Saya ingin mendengar keterangan saksi terlebih dahulu.');
    if (!alive()) return;
    if (juror) {
      juror.overlay('raise');
      await director.say(juror, 'Saya rasa dia memang lapar, Yang Arif!');
    }
    if (!alive()) return;
    mgr.crowdAct('all', 'react');
    await wait(900);
    mgr.play(chief, 'gesture', { type: 'silence' });
    await director.say(chief, 'Senyap! Mahkamah akan menimbang semua hujah. Sidang ditangguhkan sebentar.');
  });

  /* ---- Status giliran ---- */
  director.onState = ({ current, queued }) => {
    status.textContent = current
      ? `Bercakap: ${current.av.role === 'chief' ? 'Ketua Hakim' : '@' + (current.av.username || current.av.name)}${queued ? ` · ${queued} dalam giliran` : ''}`
      : 'Sedia';
  };
  director.emit();
}
