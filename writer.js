/*
 * Penulis skrip perbicaraan (MOD SIMULASI — bukan AI sebenar).
 * Setiap watak mempunyai gaya sendiri:
 *  - Ketua Hakim: tegas, ringkas, mengawal prosiding
 *  - Pendakwa Raya (AI): laju, menekan, retorik
 *  - Peguam Bela (AI): tenang, empati, menekankan keraguan munasabah
 *  - Hakim Jemputan (AI): seimbang, berfikir, pandangan bebas
 *  - Juri rakyat (AI): santai, bahasa orang biasa
 *
 * KESELAMATAN FAKTA: semua hujah ditulis dalam bentuk HIPOTESIS ("dalam simulasi ini…").
 * Tiada bukti, saksi atau keputusan mahkamah sebenar direka. Untuk kes sebenar, satu-satunya
 * "fakta" yang disebut ialah fakta yang admin masukkan bersama sumbernya.
 */

const pickFrom = (used) => (list) => {
  const fresh = list.filter((l) => !used.has(l));
  const pool = fresh.length ? fresh : list;
  const s = pool[Math.floor(Math.random() * pool.length)];
  used.add(s);
  return s;
};

/* Jenis premis berdasarkan kata kunci tajuk (sangat umum, tanpa butiran grafik) */
function themeOf(title) {
  const t = title.toLowerCase();
  if (/(hilang|curi|ambil|lesap|ghaib|rompak|samun)/.test(t)) return 'hilang';
  if (/(tipu|scam|penipuan|pelaburan|skim|duit|wang|hutang)/.test(t)) return 'tipu';
  if (/(bunuh|mati|maut|pembunuhan|serang|cedera)/.test(t)) return 'berat';
  if (/(misteri|rahsia|siapa)/.test(t)) return 'misteri';
  return 'umum';
}

const PREMISE = {
  hilang: [
    'Dalam simulasi ini, sesuatu yang berharga telah hilang, dan tertuduh ialah orang terakhir yang dilihat berhampiran.',
    'Simulasi ini mengandaikan satu kehilangan berlaku, dan tertuduh dikatakan mempunyai peluang untuk mengambilnya.',
  ],
  tipu: [
    'Dalam simulasi ini, pengadu mendakwa dirinya diperdaya, manakala tertuduh menegaskan semuanya urusan biasa.',
    'Simulasi ini berkisar tentang wang yang bertukar tangan, dan janji yang tidak ditunaikan.',
  ],
  berat: [
    'Ini kes yang serius. Dalam simulasi ini, kita tidak akan membincangkan butiran ganas. Fokus kita ialah proses dan keraguan.',
    'Tajuk ini berat. Mahkamah akan membincangkannya secara umum sahaja, sebagai latihan menilai hujah.',
  ],
  misteri: [
    'Dalam simulasi ini, ada satu peristiwa yang tiada siapa dapat terangkan sepenuhnya, dan satu nama yang terus disebut.',
    'Simulasi ini bermula dengan satu soalan mudah, tetapi jawapannya membawa kepada seorang tertuduh.',
  ],
  umum: [
    'Dalam simulasi ini, dua pihak membawa versi cerita yang berbeza tentang peristiwa yang sama.',
    'Simulasi ini mengandaikan satu pertikaian yang membawa tertuduh ke mahkamah.',
  ],
};

const L = {
  chief: {
    open: [
      'Mahkamah bersidang. Semua yang hadir diminta bertenang.',
      'Sidang dibuka. Perbicaraan simulasi akan bermula sekarang.',
    ],
    title: ['Kes hari ini: {kes}.', 'Mahkamah akan membicarakan kes {kes}.'],
    by: [' Tajuk ini dicadangkan oleh {by}.', ' Terima kasih kepada {by} atas cadangan ini.'],
    intro: [
      'Pihak pendakwaan diwakili oleh Pendakwa Raya AI di meja kiri. Pihak pembelaan diwakili oleh Peguam Bela AI di meja kanan.',
      'Di sebelah kiri, Pendakwa Raya AI. Di sebelah kanan, Peguam Bela AI. Kedua-duanya watak simulasi.',
    ],
    places: ['Semua pihak, sila ambil tempat masing-masing.', 'Peguam, hakim jemputan dan juri rakyat, sila bersedia.'],
    disclaimerSim: [
      'Ingat, ini simulasi. Watak, hujah dan keputusan adalah rekaan untuk perbincangan.',
      'Semua yang anda dengar selepas ini ialah simulasi, bukan prosiding mahkamah sebenar.',
    ],
    disclaimerReal: [
      'Tajuk ini merujuk kepada perkara sebenar. Mahkamah ini hanya simulasi. Hujah adalah rekaan dan bukan fakta, dan ia bukan keputusan mana-mana mahkamah sebenar.',
    ],
    bgLead: ['Latar belakang kes.', 'Sebelum hujah bermula, dengar latar belakangnya.'],
    bgFactLead: ['Berikut fakta yang telah disahkan oleh sumber.', 'Mahkamah hanya akan menyebut fakta yang ada sumbernya.'],
    bgNoFacts: ['Tiada fakta disahkan dimasukkan untuk kes ini, jadi mahkamah tidak akan menyebut sebarang butiran sebenar.'],
    callPros: ['Pendakwa Raya, silakan.', 'Mahkamah memanggil pihak pendakwaan.'],
    callDef: ['Peguam Bela, giliran anda.', 'Pihak pembelaan, silakan.'],
    qa: ['Soalan mahkamah kepada kedua-dua pihak: apa yang paling meyakinkan dalam hujah anda?', 'Saya mahu dengar jawapan ringkas. Di mana titik paling lemah pihak lawan?'],
    qaViewer: ['Soalan daripada galeri. {u} bertanya: {q}', 'Galeri juga ada soalan. {u}: {q}'],
    callGuest: ['Hakim jemputan, apa pandangan anda?', 'Mahkamah menjemput pandangan bebas hakim jemputan.'],
    vote: [
      'Juri rakyat, masa untuk mengundi. Taip 1 untuk bersalah, atau 2 untuk tidak bersalah.',
      'Undian dibuka. Satu untuk bersalah. Dua untuk tidak bersalah.',
    ],
    voteClose: ['Undian ditutup.', 'Masa tamat. Undian ditutup.'],
    result: ['Keputusan undian juri rakyat: {g} bersalah, {n} tidak bersalah.'],
    verdictG: ['Berdasarkan undian juri dalam simulasi ini, tertuduh didapati bersalah.'],
    verdictN: ['Berdasarkan undian juri dalam simulasi ini, tertuduh didapati tidak bersalah.'],
    verdictTie: ['Undian seri. Apabila ada keraguan, mahkamah simulasi ini memihak kepada tidak bersalah.'],
    verdictNone: ['Tiada undian diterima. Mahkamah tidak membuat keputusan dalam simulasi ini.'],
    summary: [
      'Hari ini kita dengar dua versi cerita. Kebenaran jarang semudah yang disangka.',
      'Pendakwaan menekan peluang dan motif. Pembelaan menekan keraguan. Itulah inti perbicaraan.',
    ],
    close: [
      'Ini keputusan simulasi, bukan keputusan mahkamah sebenar. Sidang ditangguhkan.',
      'Terima kasih kepada semua pihak. Ingat, ini simulasi. Sidang ditangguhkan.',
    ],
    next: ['Sesi seterusnya: {stage}.', 'Kita teruskan dengan {stage}.'],
  },
  pros: {
    args: [
      'Yang Arif, dalam simulasi ini persoalannya mudah. Siapa yang ada peluang, siapa yang ada motif. Jawapannya menunjuk kepada tertuduh.',
      'Pendakwaan tidak perlu meneka. Kita lihat masa, tempat dan tindakan. Semuanya membentuk satu corak.',
      'Tertuduh mahu kita percaya ini satu kebetulan. Tetapi terlalu banyak kebetulan, Yang Arif, bukan lagi kebetulan.',
      'Kami akan tunjukkan bahawa cerita tertuduh berubah-ubah. Orang yang bercakap benar tidak perlu mengubah ceritanya.',
      'Juri, tanya diri anda satu soalan. Jika bukan tertuduh, siapa lagi?',
    ],
    answer: [
      'Hujah kami paling kuat pada peluang dan masa. Pembelaan belum menjawab itu.',
      'Titik lemah pembelaan jelas. Mereka bergantung pada keraguan, bukan penjelasan.',
    ],
  },
  def: {
    args: [
      'Yang Arif, pendakwaan bercerita dengan yakin, tetapi keyakinan bukan bukti.',
      'Berada di tempat yang sama tidak menjadikan seseorang bersalah. Ramai orang lain juga ada di situ.',
      'Dalam simulasi ini, tiada siapa melihat tertuduh melakukannya. Yang ada hanya andaian.',
      'Undang-undang meminta bukti melampaui keraguan munasabah. Dan keraguan itu masih ada di bilik ini.',
      'Juri, jangan hukum seseorang kerana ceritanya kedengaran mudah. Kebenaran jarang semudah itu.',
    ],
    answer: [
      'Kekuatan kami ialah keraguan munasabah. Pendakwaan belum menghapuskannya.',
      'Pendakwaan menyusun andaian menjadi cerita. Tetapi andaian tetap andaian.',
    ],
    viewer: ['Soalan yang baik. Jawapannya, dalam simulasi ini, masih ada ruang untuk keraguan.', 'Itu soalan yang patut ditanya. Sebab itulah juri perlu berhati-hati.'],
  },
  guest: [
    'Pada pandangan saya, kedua-dua pihak ada titik yang kuat. Pendakwaan menunjukkan peluang, tetapi pembelaan betul tentang kekurangan bukti langsung.',
    'Saya melihat corak yang dibina pendakwaan, tetapi corak bukan bukti. Juri perlu menimbang dengan teliti.',
    'Jika saya di tempat juri, saya akan tanya: adakah keraguan itu munasabah, atau sekadar kemungkinan?',
    'Pandangan bebas saya: hujah pendakwaan lebih tersusun, tetapi hujah pembelaan lebih jujur tentang apa yang tidak diketahui.',
  ],
  juror: [
    'Saya rasa susah nak buat keputusan. Dua-dua ada logik.',
    'Kalau saya, saya nak lebih banyak bukti dulu.',
    'Cerita pendakwa macam masuk akal, tapi saya masih ragu.',
  ],
};

export const STAGES = [
  { id: 'buka', name: 'Pembukaan kes' },
  { id: 'latar', name: 'Latar belakang' },
  { id: 'dakwa', name: 'Hujah pendakwaan' },
  { id: 'bela', name: 'Hujah pembelaan' },
  { id: 'soal', name: 'Soal jawab' },
  { id: 'jemputan', name: 'Pandangan hakim jemputan' },
  { id: 'undi', name: 'Undian juri rakyat' },
  { id: 'rumusan', name: 'Rumusan Ketua Hakim' },
];

export class TrialWriter {
  constructor() {
    this.used = new Set();
    this.p = pickFrom(this.used);
  }

  reset() {
    this.used.clear();
  }

  fill(s, v) {
    return s.replace(/\{(\w+)\}/g, (_, k) => (v[k] ?? ''));
  }

  chief(key, vars = {}) { return this.fill(this.p(L.chief[key]), vars); }
  pros(key) { return this.p(L.pros[key]); }
  def(key) { return this.p(L.def[key]); }
  guest() { return this.p(L.guest); }
  juror() { return this.p(L.juror); }

  premise(title) {
    return this.p(PREMISE[themeOf(title)]);
  }

  /* Hujah: n ayat berbeza */
  args(side, n) {
    const out = [];
    for (let i = 0; i < n; i++) out.push(side === 'pros' ? this.pros('args') : this.def('args'));
    return out;
  }
}

/* Tanda bahawa tajuk mungkin merujuk perkara sebenar (amaran, bukan keputusan muktamad) */
export function looksReal(title) {
  return /(sebenar|berita|viral|polis|mahkamah tinggi|didakwa|ditahan|\b(19|20)\d{2}\b|tan sri|datuk|dato'?|menteri|ahli politik)/i.test(title);
}
