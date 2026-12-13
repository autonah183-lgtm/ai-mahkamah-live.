/*
 * MOD SIMULASI: otak Ketua Hakim berasaskan peraturan & templat.
 * Ini BUKAN AI sebenar — ia mengesan niat komen (salam, soalan kes, cadangan,
 * soalan "kenapa", kata kesat…) dan memilih ayat daripada himpunan templat
 * tanpa mengulang ayat yang baru digunakan. Percuma dan berfungsi tanpa internet.
 */

const POOLS = {
  salam: [
    'Waalaikumussalam, {u}. Selamat datang ke mahkamah. Ambil tempat, sidang sedang berjalan.',
    'Waalaikumussalam {u}. Bagus awak sampai tepat pada masanya.',
    'Waalaikumussalam. {u}, duduk dulu. Malam ini banyak yang perlu kita bongkar.',
    'Waalaikumussalam, {u}. Mahkamah menerima kehadiran awak.',
    'Waalaikumussalam warahmatullah, {u}. Selamat datang ke AI Mahkamah Live.',
  ],
  salamAgain: [
    'Salam kali kedua saya terima, {u}. Saya dengar, jangan risau.',
    'Waalaikumussalam sekali lagi, {u}. Awak masih di sini, itu tanda awak serius.',
    '{u}, salam awak sudah saya jawab tadi. Teruskan bersama kami.',
  ],
  greet: [
    'Hai {u}. Masuk perlahan-lahan, mahkamah sedang bersidang.',
    'Selamat datang, {u}. Mata pada skrin, telinga pada fakta.',
    '{u}, saya nampak awak. Duduk, kita teruskan.',
    'Selamat malam, {u}. Galeri masih ada tempat untuk awak.',
  ],
  askCaseHas: [
    'Kes hari ini: {case}. Banyak persoalan yang belum terjawab, {u}.',
    '{u}, kita sedang meneliti kes {case}. Ikuti dari awal kalau sempat.',
    'Kes di depan mahkamah sekarang ialah {case}. Setiap kes ada sisi yang orang tak nampak.',
  ],
  askCaseCollect: [
    'Belum ada keputusan, {u}. Kes malam ini penonton yang tentukan. Taip kes, titik dua, dan tajuknya.',
    '{u}, cadangan sedang dibuka sekarang. Awak pun boleh cadangkan satu.',
  ],
  askCaseNone: [
    'Kes belum dipilih, {u}. Sekejap lagi saya buka cadangan daripada penonton.',
    'Soalan yang tepat, {u}. Kes malam ini akan ditentukan oleh penonton sendiri.',
    'Sabar, {u}. Mahkamah belum memilih kes. Sediakan cadangan awak.',
  ],
  suggestIntent: [
    'Baik, {u}. Taip kes, titik dua, kemudian tajuknya. Mahkamah akan catat.',
    'Saya mendengar, {u}. Tulis kes, titik dua, diikuti tajuk kes awak.',
    'Silakan, {u}. Formatnya mudah: kes, titik dua, dan tajuk.',
  ],
  suggestLater: [
    ' Cadangan akan saya pertimbangkan bila sesi cadangan dibuka.',
    ' Saya simpan dulu, sesi cadangan akan dibuka sekejap lagi.',
  ],
  suggestionNew: [
    'Dicatat. Cadangan nombor {n} daripada {u}: {title}.',
    '{u} mencadangkan {title}. Menarik. Ia masuk senarai sebagai nombor {n}.',
    'Cadangan {n}: {title}. Terima kasih, {u}. Kita lihat sama ada penonton lain setuju.',
  ],
  suggestionDup: [
    '{title} sudah dicadangkan sebelum ini. Undiannya bertambah, sekarang {votes}.',
    '{u}, kes itu sudah ada dalam senarai. Saya kira sebagai satu undi lagi.',
  ],
  vote: [
    'Undi diterima untuk cadangan {n}, {u}. Sekarang {votes} undi.',
    '{u} mengundi cadangan {n}. Jumlahnya kini {votes}.',
  ],
  whyCrime: [
    'Soalan yang berat, {u}. Selalunya ia bermula dengan tekanan, peluang, dan satu keputusan yang salah.',
    '{u}, tiada jawapan tunggal. Ada yang terdesak, ada yang tamak, ada yang yakin takkan tertangkap.',
    'Itulah yang mahkamah cuba fahami, {u}. Bukan untuk membenarkan, tetapi supaya ia tidak berulang.',
    'Kadang-kadang ia bermula kecil, {u}. Satu langkah salah, kemudian sukar untuk berpatah balik.',
  ],
  whoAreYou: [
    'Saya Ketua Hakim AI di mahkamah ini, {u}. Saya bukan hakim sebenar, tetapi saya jalankan sidang ini dengan serius.',
    '{u}, saya kecerdasan buatan yang memimpin sidang ini. Fakta dahulu, emosi kemudian.',
  ],
  thanks: ['Sama-sama, {u}.', 'Terima kasih kembali, {u}. Teruskan bersama mahkamah.', 'Terima kasih, {u}. Kehadiran awak dihargai.'],
  praise: [
    'Terima kasih, {u}. Tapi simpan pujian, kes ini belum selesai.',
    '{u}, semangat awak saya terima. Kita teruskan.',
    'Pujian dicatat, {u}. Sekarang kembali kepada fakta.',
  ],
  warn1: ['{u}, jaga bahasa. Ini mahkamah, bukan gelanggang.', 'Bahasa begitu tidak diterima di sini, {u}. Ini amaran pertama.'],
  warn2: ['Amaran kedua, {u}. Hormati mahkamah.', '{u}, saya tidak akan ulang lagi. Jaga bahasa.'],
  legal: [
    '{u}, untuk masalah undang-undang sebenar, rujuk peguam atau pihak berkuasa. Mahkamah ini untuk hiburan dan perbincangan.',
    'Itu perkara serius, {u}. Dapatkan nasihat peguam bertauliah atau buat laporan kepada pihak berkuasa.',
  ],
  question: [
    'Soalan yang baik, {u}. Mahkamah akan pertimbangkan semasa perbicaraan.',
    '{u}, jawapannya mungkin ada dalam bukti. Kita tengok bersama.',
    'Saya catat soalan awak, {u}. Kadang-kadang soalan lebih penting daripada jawapan.',
    'Pertanyaan yang wajar, {u}. Simpan dulu, kita akan sampai ke situ.',
  ],
  comment: [
    'Saya dengar, {u}.',
    'Dicatat, {u}.',
    'Pandangan awak diterima, {u}. Kita teruskan.',
    '{u}, mahkamah mengambil perhatian.',
    'Menarik, {u}. Simpan pandangan itu, mungkin ia berguna nanti.',
    'Baik, {u}. Mahkamah mendengar.',
  ],
  hookCollect: [' Ada cadangan kes? Taip kes, titik dua, dan tajuknya.', ' Cadangan kes masih dibuka.'],
  hookHearing: [' Kes {case} masih belum selesai.', ' Fokus kepada kes {case}.'],
  joinFew: [
    'Selamat datang, {names}. Ambil tempat di galeri.',
    '{names} baru masuk ke mahkamah. Selamat datang.',
    'Mahkamah menerima kehadiran {names}.',
  ],
  joinMany: [
    'Selamat datang {names}, dan {k} orang lagi. Galeri semakin penuh.',
    '{names} serta {k} yang lain baru tiba. Sila ambil tempat.',
  ],
  open: [
    'Mahkamah kini bersidang. Semua penonton diminta mengambil tempat.',
    'Sidang dibuka. Malam ini kita bongkar satu kes, satu demi satu.',
    'Selamat datang ke AI Mahkamah Live. Sidang bermula sekarang.',
  ],
  askCases: [
    'Malam ini, penonton yang pilih kes. Taip kes, titik dua, diikuti tajuk cadangan awak.',
    'Saya buka sesi cadangan. Tulis kes, titik dua, dan tajuknya. Undi dengan menaip nombor cadangan.',
    'Mahkamah perlukan kes. Cadangkan tajuk anda sekarang. Cadangan paling banyak undi akan dibicarakan.',
  ],
  pickCase: [
    'Mahkamah sudah membuat keputusan. Kes malam ini: {case}. Cadangan daripada {u}.',
    'Dengan {votes} undi, kita akan bicarakan {case}. Terima kasih, {u}.',
    'Keputusan dibuat. {case}. Cadangan {u} dipilih.',
  ],
  pickCaseDefault: [
    'Tiada cadangan diterima. Mahkamah memilih sendiri: {case}.',
    'Galeri senyap, jadi saya yang pilih. Kes malam ini: {case}.',
  ],
  hearing: [
    'Kes {case}. Persoalannya mudah: siapa, kenapa, dan bagaimana.',
    'Setiap bukti ada cerita. Dalam kes {case}, ceritanya belum lengkap.',
    'Mahkamah meminta pandangan juri. Siapa yang paling mencurigakan dalam kes ini?',
    'Fakta tidak berbohong. Tetapi manusia boleh menyembunyikannya.',
    'Juri, taip pendapat anda. Bersalah, atau tidak bersalah?',
    'Ada satu perkara yang tidak kena dalam kes {case}. Dan saya mahu tahu apa.',
    'Saksi sudah bercakap. Persoalannya sekarang, siapa yang bercakap benar?',
  ],
  noCase: ['Kes belum dipilih. Buka sesi cadangan dahulu.', 'Kita perlukan kes dahulu sebelum perbicaraan bermula.'],
  adjourn: [
    'Sidang ditangguhkan. Terima kasih kerana bersama mahkamah malam ini.',
    'Mahkamah berehat sebentar. Jangan ke mana-mana.',
    'Sidang hari ini selesai. Kebenaran kadang-kadang ambil masa. Jumpa lagi.',
  ],
  gift: [
    'Terima kasih {u} atas {gift}{x}. Mahkamah menghargainya.',
    '{u} menghantar {gift}{x}. Sokongan awak dicatat oleh mahkamah.',
    '{gift}{x} daripada {u}. Terima kasih, itu sangat bermakna.',
    'Mahkamah menerima {gift}{x} daripada {u}. Terima kasih.',
  ],
  giftMany: [
    'Terima kasih kepada {names} atas hadiah anda. Mahkamah menghargainya.',
    'Hadiah daripada {names}. Terima kasih atas sokongan.',
  ],
  roleJuri: [
    '{u}, atas sokongan awak, awak kini juri rakyat. Ambil tempat di ruang juri.',
    'Mahkamah melantik {u} sebagai juri rakyat. Sila ke ruang juri.',
  ],
  rolePeguam: [
    '{u} dilantik sebagai peguam. Sila ke meja peguam.',
    'Atas sokongan besar, {u} kini peguam di mahkamah ini. Silakan ke meja peguam.',
  ],
  roleHakim: [
    '{u}, mahkamah menjemput awak sebagai hakim jemputan. Sila ke kerusi hakim.',
    'Sidang menerima seorang hakim jemputan: {u}. Silakan ambil tempat.',
  ],
  roleWait: [
    'Tempat {role} sudah penuh, {u}. Awak dalam senarai menunggu, giliran {pos}.',
    '{u}, kerusi {role} penuh buat masa ini. Nama awak di tempat {pos} dalam senarai menunggu.',
  ],
  roleSeated: [
    'Tempat {role} kini kosong. {u}, sila ambil tempat.',
    'Giliran awak, {u}. Sila ke tempat {role}.',
    '{u}, mahkamah sudah sediakan kerusi {role} untuk awak.',
  ],
  likes: [
    'Terima kasih untuk {n} like. Mahkamah semakin hangat.',
    '{n} like sudah diterima. Teruskan, galeri.',
  ],
  idle: [
    'Galeri sunyi seketika. Kadang-kadang dalam diam, kebenaran muncul.',
    'Saya masih menunggu komen anda. Mahkamah ini milik penonton.',
    'Kalau anda di tempat saya, apa keputusan anda?',
    'Setiap kes bermula dengan satu soalan. Apa soalan anda malam ini?',
  ],
};

const ROLE_NAME = { juri: 'juri rakyat', peguam: 'peguam', hakim: 'hakim jemputan', penonton: 'galeri' };

export const DEFAULT_CASES = [
  'Misteri Nasi Lemak Yang Hilang', 'Kes Kunci Motor Ghaib', 'Rahsia Peti Besi Kedai Runcit',
  'Siapa Curi Durian Pak Mat', 'Kes Hilangnya Duit Tabung Masjid', 'Misteri Kereta Di Hujung Lorong',
];

/* Kata kesat (disemak dalam bentuk huruf kecil, tanpa diulang dalam jawapan) */
const BAD = /\b(bodoh|bangang|babi|sial|celaka|pukimak|puki|kimak|lancau|bangsat|keparat|setan|anjing|haram\s*jadah|fuck|shit|bitch|stupid|idiot)\b/i;

export function isAbusive(text) {
  return BAD.test(String(text || '').toLowerCase());
}

export function maskAbuse(text) {
  return String(text || '').replace(new RegExp(BAD.source, 'gi'), '[kata kesat]');
}

/* Kesan niat komen */
export function intentOf(text, memory) {
  const t = String(text || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const m = t.match(/^(kes|cadangan|tajuk)\s*[:\-–]\s*(.{3,})$/i);
  if (m) return { kind: 'suggestion', title: String(text).replace(/^\s*(kes|cadangan|tajuk)\s*[:\-–]\s*/i, '') };
  if (memory.phase === 'cadangan' && /^#?\d{1,2}$/.test(t)) return { kind: 'vote', n: parseInt(t.replace('#', ''), 10) };
  if (isAbusive(t)) return { kind: 'abuse' };
  if (/(assalamu|asalamu|assalam|salam\b|askum|aslmkm)/.test(t)) return { kind: 'salam' };
  if (/\b(peguam saya|saman|laporan polis|report polis|buat report|kena tipu|scam|ditangkap|mahkamah sebenar|nasihat undang)/.test(t)) return { kind: 'legal' };
  if (/(kes apa|bicara apa|kes hari ini|kes malam ini|apa kes|kes sekarang)/.test(t)) return { kind: 'askCase' };
  if (/(nak cadang|cadangkan|ada kes|nak bagi kes|nak suggest|suggest kes)/.test(t)) return { kind: 'suggestIntent' };
  if (/(kenapa|mengapa|apasal|sebab apa)/.test(t) && /(penjenayah|jenayah|sanggup|bunuh|curi|rompak|tipu|buat perkara)/.test(t)) return { kind: 'whyCrime' };
  if (/(siapa (kamu|awak|hakim|anda|kau)|kau siapa|awak ai|hakim ai|robot ke|ai ke)/.test(t)) return { kind: 'whoAreYou' };
  if (/(terima kasih|terimakasih|\btq\b|thank)/.test(t)) return { kind: 'thanks' };
  if (/\b(hai|hi|helo|hello|hye|selamat (pagi|petang|malam|datang))\b/.test(t)) return { kind: 'greet' };
  if (/(best|mantap|power|hebat|syok|terbaik|gempak|padu)/.test(t)) return { kind: 'praise' };
  if (/\?$/.test(t) || /^(apa|bila|siapa|kenapa|mengapa|bagaimana|macam mana|camne|boleh ke)\b/.test(t)) return { kind: 'question' };
  return { kind: 'comment' };
}

export class Simulator {
  constructor(memory) {
    this.memory = memory;
  }

  pick(pool, vars = {}) {
    const list = POOLS[pool];
    const used = this.memory.usedTemplates;
    const fresh = list.map((_, i) => i).filter((i) => !used.includes(`${pool}:${i}`));
    const choices = fresh.length ? fresh : list.map((_, i) => i);
    const i = choices[Math.floor(Math.random() * choices.length)];
    used.push(`${pool}:${i}`);
    if (used.length > 60) used.shift();
    return list[i].replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
  }

  /* Hasilkan { text, action } untuk satu acara */
  respond(ev) {
    const M = this.memory;
    if (ev.type === 'joins') {
      const shown = ev.users.slice(0, 3).map((u) => '@' + u);
      const k = ev.users.length - shown.length;
      const names = k > 0 || shown.length === 1 ? shown.join(', ') : shown.slice(0, -1).join(', ') + ' dan ' + shown[shown.length - 1];
      return { text: this.pick(k > 0 ? 'joinMany' : 'joinFew', { names, k }), action: null };
    }
    if (ev.type === 'command') return this.command(ev);
    if (ev.type === 'gift') {
      if (ev.items.length > 1) {
        const names = ev.items.slice(0, 3).map((g) => '@' + g.user).join(', ');
        return { text: this.pick('giftMany', { names }), action: 'nod' };
      }
      const g = ev.items[0];
      const u = '@' + g.user;
      let text = this.pick('gift', { u, gift: g.gift, x: g.count > 1 ? ` sebanyak ${g.count}` : '' });
      if (g.role && g.waiting) text += ' ' + this.pick('roleWait', { u, role: ROLE_NAME[g.role], pos: g.waiting });
      else if (g.role === 'juri') text += ' ' + this.pick('roleJuri', { u });
      else if (g.role === 'peguam') text += ' ' + this.pick('rolePeguam', { u });
      else if (g.role === 'hakim') text += ' ' + this.pick('roleHakim', { u });
      return { text, action: g.role && !g.waiting ? 'gavel' : 'nod' };
    }
    if (ev.type === 'role') {
      const u = '@' + ev.user;
      return ev.kind === 'waiting'
        ? { text: this.pick('roleWait', { u, role: ROLE_NAME[ev.role], pos: ev.position }), action: null }
        : { text: this.pick('roleSeated', { u, role: ROLE_NAME[ev.role] }), action: ev.role === 'hakim' ? 'gavel' : 'nod' };
    }
    if (ev.type === 'likes') return { text: this.pick('likes', { n: ev.total }), action: null };

    const u = '@' + ev.user;
    const v = M.viewer(ev.user);
    const intent = ev.intent;
    const vars = { u, case: M.caseTitle };
    let text = '';
    let action = null;
    switch (intent.kind) {
      case 'salam':
        text = this.pick(v && v.greeted ? 'salamAgain' : 'salam', vars);
        if (v) v.greeted = true;
        action = 'nod';
        break;
      case 'greet':
        text = this.pick(v && v.greeted ? 'comment' : 'greet', vars);
        if (v) v.greeted = true;
        action = 'nod';
        break;
      case 'askCase':
        text = this.pick(M.caseTitle ? 'askCaseHas' : M.phase === 'cadangan' ? 'askCaseCollect' : 'askCaseNone', vars);
        break;
      case 'suggestIntent':
        text = this.pick('suggestIntent', vars) + (M.phase === 'cadangan' ? '' : this.pick('suggestLater'));
        break;
      case 'suggestion': {
        const s = ev.suggestion;
        if (!s) { text = this.pick('suggestIntent', vars); break; }
        text = this.pick(s.votes > 1 ? 'suggestionDup' : 'suggestionNew', { ...vars, n: s.id, title: s.title, votes: s.votes });
        action = 'nod';
        break;
      }
      case 'vote': {
        const s = ev.voted;
        text = s ? this.pick('vote', { ...vars, n: s.id, votes: s.votes }) : `Cadangan nombor ${intent.n} tiada dalam senarai, ${u}.`;
        break;
      }
      case 'whyCrime': text = this.pick('whyCrime', vars); break;
      case 'whoAreYou': text = this.pick('whoAreYou', vars); break;
      case 'thanks': text = this.pick('thanks', vars); action = 'nod'; break;
      case 'praise': text = this.pick('praise', vars); break;
      case 'abuse':
        text = this.pick(v && v.warned > 0 ? 'warn2' : 'warn1', vars);
        if (v) v.warned++;
        action = 'silence';
        break;
      case 'legal': text = this.pick('legal', vars); break;
      case 'question': text = this.pick('question', vars); break;
      default: text = this.pick('comment', vars);
    }
    // Sesekali kaitkan dengan fasa sidang supaya perbualan bergerak
    if (['comment', 'praise', 'greet'].includes(intent.kind) && Math.random() < 0.35) {
      if (M.phase === 'cadangan') text += this.pick('hookCollect', vars);
      else if (M.phase === 'perbicaraan' && M.caseTitle) text += this.pick('hookHearing', vars);
    }
    return { text, action };
  }

  command(ev) {
    const M = this.memory;
    switch (ev.name) {
      case 'open': return { text: this.pick('open'), action: 'gavel' };
      case 'askCases': return { text: this.pick('askCases'), action: 'raise' };
      case 'pickCase':
        return ev.picked
          ? { text: this.pick('pickCase', { case: ev.picked.title, u: '@' + ev.picked.user, votes: ev.picked.votes }), action: 'gavel' }
          : { text: this.pick('pickCaseDefault', { case: M.caseTitle }), action: 'gavel' };
      case 'hearing':
        return M.caseTitle ? { text: this.pick('hearing', { case: M.caseTitle }), action: Math.random() < 0.4 ? 'point' : null } : { text: this.pick('noCase'), action: null };
      case 'adjourn': return { text: this.pick('adjourn'), action: 'gavel' };
      case 'idle': return { text: this.pick('idle'), action: null };
      default: return { text: '', action: null };
    }
  }
}
