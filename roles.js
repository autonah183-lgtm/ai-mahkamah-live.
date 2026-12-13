/*
 * Konfigurasi hadiah & peranan (Fasa 4 + Fasa 5).
 * TIADA nilai coin atau kategori ditetapkan secara lalai. Admin menetapkannya sekali,
 * kemudian semua pelantikan berjalan automatik.
 *
 * Peranan: penonton < juri < peguam < hakim (hakim jemputan)
 *
 * Nilai coin sesuatu hadiah:
 *   1. Nilai daripada data TikTok (diamondCount) jika ada — sentiasa diutamakan.
 *   2. Jika data tiada: nilai yang ADMIN isi dalam katalog hadiah.
 *   3. Jika kedua-duanya tiada: tidak dikira (tidak diteka, tidak dianggap sama).
 */

export const ROLE_ORDER = ['penonton', 'juri', 'peguam', 'hakim'];
export const ROLE_LABEL = { penonton: 'Penonton biasa', juri: 'Juri rakyat', peguam: 'Peguam', hakim: 'Hakim jemputan' };

const STORE = 'ai-mahkamah-live:peranan';

export const DEFAULT_ROLE_CONFIG = {
  // Jumlah coin terkumpul sepanjang LIVE untuk mencapai peranan (null = belum ditetapkan)
  thresholds: { juri: null, peguam: null, hakim: null },
  // Katalog hadiah: { "Nama Hadiah": { coins: number|null, role: null|'juri'|'peguam'|'hakim' } }
  giftCatalog: {},
  // Penonton yang masuk / memberi komen didudukkan di galeri
  seatViewers: true,
  // Lepaskan kerusi pengguna yang tidak aktif kepada senarai menunggu (minit; null = tidak)
  idleReleaseMin: null,
};

const clean = (cfg) => {
  const out = JSON.parse(JSON.stringify(DEFAULT_ROLE_CONFIG));
  if (!cfg || typeof cfg !== 'object') return out;
  for (const r of ['juri', 'peguam', 'hakim']) {
    const v = cfg.thresholds && cfg.thresholds[r];
    out.thresholds[r] = typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null;
  }
  const cat = cfg.giftCatalog || {};
  for (const [name, e] of Object.entries(cat)) {
    if (!name.trim()) continue;
    const coins = e && typeof e.coins === 'number' && Number.isFinite(e.coins) && e.coins >= 0 ? Math.floor(e.coins) : null;
    const role = e && ROLE_ORDER.includes(e.role) && e.role !== 'penonton' ? e.role : null;
    out.giftCatalog[name.trim()] = { coins, role };
  }
  // Keserasian Fasa 4: giftRoles { nama: peranan }
  for (const [name, role] of Object.entries(cfg.giftRoles || {})) {
    if (!out.giftCatalog[name]) out.giftCatalog[name] = { coins: null, role: null };
    if (ROLE_ORDER.includes(role) && role !== 'penonton') out.giftCatalog[name].role = role;
  }
  out.seatViewers = cfg.seatViewers !== false;
  out.idleReleaseMin = typeof cfg.idleReleaseMin === 'number' && cfg.idleReleaseMin > 0 ? cfg.idleReleaseMin : null;
  return out;
};

export function loadRoleConfig() {
  try { return clean(JSON.parse(localStorage.getItem(STORE) || 'null')); } catch { return clean(null); }
}

export function saveRoleConfig(cfg) {
  const c = clean(cfg);
  try { localStorage.setItem(STORE, JSON.stringify(c)); } catch { /* tiada storan */ }
  return c;
}

export const normalizeConfig = clean;

export function rank(role) {
  return Math.max(0, ROLE_ORDER.indexOf(role));
}

function catalogEntry(cfg, giftName) {
  const cat = cfg.giftCatalog || {};
  const key = Object.keys(cat).find((k) => k.toLowerCase() === String(giftName).toLowerCase());
  return key ? cat[key] : null;
}

/* Nilai coin bagi satu acara hadiah (lihat keutamaan di atas). Kembalikan { coins, source } */
export function giftValue(cfg, giftName, dataCoinsEach, count) {
  if (typeof dataCoinsEach === 'number') return { coins: dataCoinsEach * count, source: 'tiktok' };
  const e = catalogEntry(cfg, giftName);
  if (e && typeof e.coins === 'number') return { coins: e.coins * count, source: 'admin' };
  return { coins: null, source: 'tiada' };
}

/* Peranan sasaran: tertinggi antara ambang coin terkumpul & kategori hadiah */
export function roleFor(cfg, coins, giftNames) {
  let best = 'penonton';
  const t = cfg.thresholds || {};
  if (typeof coins === 'number') {
    for (const r of ['juri', 'peguam', 'hakim']) {
      if (typeof t[r] === 'number' && coins >= t[r] && rank(r) > rank(best)) best = r;
    }
  }
  for (const name of giftNames || []) {
    const e = catalogEntry(cfg, name);
    if (e && e.role && rank(e.role) > rank(best)) best = e.role;
  }
  return best;
}

export function configured(cfg) {
  const t = cfg.thresholds || {};
  return ['juri', 'peguam', 'hakim'].some((r) => typeof t[r] === 'number') || Object.values(cfg.giftCatalog || {}).some((e) => e.role);
}

/* Fasa 4: teks "Nama Hadiah = peranan" (masih disokong) */
export function parseGiftRoles(text) {
  const out = {};
  for (const line of String(text || '').split(/\n/)) {
    const m = line.match(/^\s*(.+?)\s*[=:]\s*(juri|peguam|hakim)\s*$/i);
    if (m) out[m[1]] = m[2].toLowerCase();
  }
  return out;
}

export function giftRolesText(cfg) {
  return Object.entries((cfg && cfg.giftCatalog) || {}).filter(([, e]) => e.role).map(([k, e]) => `${k} = ${e.role}`).join('\n');
}
