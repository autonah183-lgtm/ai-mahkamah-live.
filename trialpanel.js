/* Panel kawalan perbicaraan automatik (Fasa 6). */
import { unlockAudio } from '../avatars/manager.js';
import { runTrialTest } from './trialtest.js';
import { looksReal } from './writer.js';

const WHO = { chief: 'Ketua Hakim', pros: 'Pendakwa Raya (AI)', def: 'Peguam Bela (AI)', guest: 'Hakim Jemputan (AI)', juror: 'Juri (AI)' };
const STATE = { idle: 'Sedia', running: 'Berjalan', paused: 'Dijeda', stopping: 'Menghentikan…' };

export function initTrialPanel({ engine, brain, director, pipeline }) {
  const $ = (id) => document.getElementById(id);
  const log = $('trLog');
  const status = $('trStatus');

  function parseFacts(text) {
    return String(text || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
      const [t, src] = l.split('|').map((x) => x.trim());
      return t && src ? { text: t.slice(0, 200), source: src.slice(0, 60) } : null;
    }).filter(Boolean);
  }

  $('trTitle').addEventListener('input', () => {
    $('trWarn').hidden = !looksReal($('trTitle').value) || $('trReal').checked;
  });
  $('trReal').addEventListener('change', () => {
    $('trFactsBox').hidden = !$('trReal').checked;
    $('trWarn').hidden = !looksReal($('trTitle').value) || $('trReal').checked;
  });

  $('trStart').addEventListener('click', () => {
    unlockAudio();
    const real = $('trReal').checked;
    const facts = real ? parseFacts($('trFacts').value) : [];
    if (real && $('trFacts').value.trim() && !facts.length) {
      status.textContent = 'Format fakta: "fakta | sumber" (satu setiap baris)';
      return;
    }
    engine.start({
      title: $('trTitle').value.trim(),
      realCase: real,
      facts,
      voteSeconds: Math.max(10, Math.min(180, +$('trVote').value || 30)),
      collectSeconds: Math.max(0, Math.min(180, +$('trCollect').value || 0)),
      dummyVotes: $('trDummy').checked,
      autoLoop: $('trLoop').checked,
      pauseMs: $('trTempo').value === 'pantas' ? 900 : 2200,
      lineGapMs: $('trTempo').value === 'pantas' ? 200 : 500,
    });
  });
  $('trPause').addEventListener('click', () => (engine.state === 'paused' ? engine.resume() : engine.pause()));
  $('trSkip').addEventListener('click', () => engine.skip());
  $('trStop').addEventListener('click', () => engine.stop());

  // Suntikan simulasi (ujian tanpa TikTok)
  let n = 0;
  const simJuror = () => {
    const name = 'juri_sim_' + (++n % 6);
    pipeline.user(name).role = 'juri';
    return name;
  };
  $('trVote1').addEventListener('click', () => brain.comment(simJuror(), '1'));
  $('trVote2').addEventListener('click', () => brain.comment(simJuror(), '2'));
  $('trAsk').addEventListener('click', () => brain.comment('galeri_sim_' + (++n % 5), 'Ada bukti kukuh tak dalam kes ni?'));
  $('trSuggest').addEventListener('click', () => brain.comment('galeri_sim_' + (++n % 5), 'kes: Misteri Kunci Kereta Ayah'));

  $('trTest').addEventListener('click', async (e) => {
    unlockAudio();
    const out = $('trTestOut');
    out.innerHTML = '';
    e.target.disabled = true;
    e.target.textContent = 'Ujian berjalan… (~1 minit)';
    const report = (ok, msg) => {
      const li = document.createElement('li');
      li.className = ok === null ? '' : ok ? 'pass' : 'fail';
      li.textContent = (ok === null ? '• ' : ok ? 'LULUS  ' : 'GAGAL  ') + msg;
      out.appendChild(li);
    };
    try {
      await runTrialTest({
        engine, brain, director,
        setRole: (name, role) => { if (role) pipeline.user(name).role = role; else pipeline.users.delete(name); },
      }, report);
    } catch (err) { report(false, 'Ralat ujian: ' + err.message); }
    e.target.disabled = false;
    e.target.textContent = 'Uji perbicaraan penuh (pantas, tanpa suara)';
  });

  engine.on('state', (st) => {
    status.textContent = `${STATE[st.state] || st.state}${st.stageName ? ' · ' + st.stageName : ''}${st.case ? ' · ' + st.case.title : ''}`;
    $('trPause').textContent = st.state === 'paused' ? 'SAMBUNG' : 'JEDA';
  });
  const addLog = (who, text, tag) => {
    const li = document.createElement('li');
    const b = document.createElement('b');
    b.textContent = who;
    const s = document.createElement('span');
    s.textContent = text;
    li.append(b, s);
    if (tag) {
      const em = document.createElement('em');
      em.textContent = tag;
      if (/^FAKTA/.test(tag)) em.className = 'fakta';
      li.appendChild(em);
    }
    log.prepend(li);
    while (log.children.length > 60) log.lastChild.remove();
  };
  engine.on('line', (l) => addLog(`${WHO[l.who]} · ${l.stage}`, l.text, l.tag));
  engine.on('log', (m) => addLog('Sistem', m));
}
