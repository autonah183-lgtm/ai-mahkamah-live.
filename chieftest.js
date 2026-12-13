/*
 * Fasa 3A: ujian suara Ketua Hakim.
 * Suara: Bahasa Melayu (Malaysia) diutamakan, lelaki jika ada, nada rendah,
 * kelajuan sederhana perlahan (gaya narator dokumentari jenayah).
 * Status memaparkan dengan jujur suara sebenar yang dipilih oleh peranti.
 */
import { unlockAudio } from '../avatars/manager.js';

export const CHIEF_TEST_LINE =
  'Selamat datang ke AI Mahkamah Live. Mahkamah kini bersidang. Semua penonton dipersilakan mengambil tempat. Kita akan membincangkan satu kes yang bakal membuka persoalan.';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function initChiefVoiceTest(mgr, voice, director) {
  const $ = (id) => document.getElementById(id);
  const info = $('cvInfo');
  const state = $('cvState');
  const list = $('cvList');
  let lastOk = null;

  function render() {
    const p = voice.chiefProfile();
    const rows = [];
    if (!voice.supported) {
      rows.push(['Status', 'Pelayar ini tidak menyokong speechSynthesis. Teks sahaja.']);
    } else if (!p.total) {
      rows.push(['Status', 'Senarai suara belum dimuatkan oleh pelayar…']);
    } else if (!p.malay) {
      rows.push(['Status', 'Suara Bahasa Melayu yang sesuai belum tersedia pada peranti ini.']);
      rows.push(['Tindakan', 'Pasang data suara "Bahasa Melayu" dalam tetapan Text-to-speech Google, kemudian muat semula halaman.']);
    } else {
      const v = p.voice;
      rows.push(['Suara dipilih', v.name]);
      rows.push(['Bahasa', v.lang]);
      rows.push(['Jenis', v.localService ? 'Tempatan (dalam peranti)' : 'Rangkaian (perlukan internet)']);
      rows.push(['Suara lelaki', {
        ya: 'Ya (dinyatakan dalam nama suara)',
        tidak: 'Tidak: suara ini wanita. Suara lelaki Melayu tidak disediakan oleh peranti.',
        'tidak-diketahui': 'Tidak dapat dipastikan: peranti tidak menyatakan jantina suara.',
      }[p.male]]);
      rows.push(['Tetapan', `kelajuan ${p.rate.toFixed(2)}, nada ${p.pitch.toFixed(2)}`]);
      if (p.male !== 'ya') rows.push(['Nota', 'Nada direndahkan supaya lebih serius. Ini bukan suara lelaki garau sebenar.']);
    }
    rows.push(['Suara pada peranti', `${p.total} (Melayu: ${p.malayCount})`]);
    info.innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
    list.innerHTML = voice.voices.length
      ? voice.voices.map((v) => `<li${p.voice === v ? ' class="on"' : ''}>${esc(v.name)} <i>${esc(v.lang)}${v.localService ? '' : ' · rangkaian'}</i></li>`).join('')
      : '<li>Tiada suara dilaporkan oleh pelayar.</li>';
  }
  voice.onVoices(render);
  render();

  function play() {
    unlockAudio();
    // Pastikan suara lama dihentikan sebelum suara baharu
    director.stopAll();
    const chief = mgr.chief || mgr.spawnChief({ walk: false });
    const p = voice.chiefProfile();
    lastOk = p.malay;
    state.textContent = p.malay
      ? `Memainkan: ${p.voice.name} (${p.voice.lang})`
      : 'Suara Bahasa Melayu belum tersedia: teks dipaparkan tanpa suara.';
    director
      .say(chief, CHIEF_TEST_LINE, { voice: p.voice, pitch: p.pitch, rate: p.rate, textOnly: !p.malay, gender: 'm' })
      .then(() => {
        if (state.dataset.stopped === '1') return;
        state.textContent = lastOk ? 'Selesai. Tekan UJI SEMULA untuk mendengar sekali lagi.' : 'Selesai (teks sahaja).';
      });
    state.dataset.stopped = '0';
  }

  $('cvPlay').addEventListener('click', play);
  $('cvStop').addEventListener('click', () => {
    state.dataset.stopped = '1';
    director.stopAll();
    state.textContent = 'Suara dihentikan.';
  });
  $('cvReplay').addEventListener('click', () => {
    voice.loadVoices();
    render();
    play();
  });
}
