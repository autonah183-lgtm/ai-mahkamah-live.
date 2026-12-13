/*
 * Format acara LIVE yang seragam — dikongsi oleh backend (server/live) dan pelayar.
 * Menukar data mentah tiktok-live-connector (v1 & v2) kepada bentuk yang sama
 * dengan mod simulasi, supaya semua sistem lain hanya mengenal satu format.
 *
 * { id, type: 'comment'|'gift'|'like'|'join'|'viewers'|'follow'|'share',
 *   user: { id, uniqueId, nickname }, text, gift: {...}, likeCount, totalLikes, viewerCount, t }
 */

/* Fasa 8: pengesahan input — buang aksara kawalan & aksara halimunan (zero-width, arah teks),
 * hadkan panjang. Semua teks dipapar melalui textContent (tiada HTML disuntik). */
export function cleanText(v, max) {
  return String(v ?? '')
    .replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}\u2028\u2029]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function userOf(d) {
  const u = d && (d.user || d);
  // Username TikTok: huruf, nombor, titik & garis bawah sahaja
  const uniqueId = String((u && (u.uniqueId || u.unique_id)) || d.uniqueId || '').replace(/^@/, '').replace(/[^\w.]/g, '').slice(0, 32);
  return {
    id: cleanText((u && (u.userId || u.id)) || d.userId || uniqueId || '', 40),
    uniqueId,
    nickname: cleanText((u && u.nickname) || d.nickname || uniqueId || '', 40),
  };
}

function msgIdOf(d) {
  const c = d && (d.common || d.baseMessage || {});
  const id = (c && (c.msgId || c.msg_id)) || d.msgId || d.msg_id;
  return id ? String(id) : '';
}

function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n < 1e9 ? n : null;
}

export function normalizeChat(d) {
  const user = userOf(d);
  const text = cleanText(d.comment ?? d.content ?? '', 300);
  const mid = msgIdOf(d);
  return { id: mid ? 'c:' + mid : `c:${user.uniqueId}:${text}:${d.createTime || ''}`, type: 'comment', user, text, t: Date.now() };
}

export function normalizeGift(d) {
  const user = userOf(d);
  const det = d.giftDetails || d.gift || {};
  const ext = d.extendedGiftInfo || {};
  const giftType = num(det.giftType ?? d.giftType ?? det.gift_type ?? det.type);
  const repeatCount = Math.max(1, Math.min(100000, Math.floor(num(d.repeatCount ?? det.repeatCount ?? det.repeat_count) ?? 1)));
  const repeatEnd = !!(d.repeatEnd ?? det.repeatEnd ?? det.repeat_end);
  // Nilai coin HANYA jika data menyediakannya — tidak pernah diteka
  const diamondCount = num(d.diamondCount ?? det.diamondCount ?? det.diamond_count ?? ext.diamond_count ?? ext.diamondCount);
  const giftId = String(d.giftId ?? det.giftId ?? det.id ?? ext.id ?? '');
  const name = cleanText(det.giftName ?? d.giftName ?? ext.name ?? det.name ?? (giftId ? 'Hadiah #' + giftId : 'Hadiah'), 40) || 'Hadiah';
  const image = (det.giftImage && det.giftImage.giftPictureUrl) || d.giftPictureUrl || (ext.image && ext.image.url_list && ext.image.url_list[0]) || '';
  const groupId = String(d.groupId ?? det.groupId ?? '');
  const mid = msgIdOf(d);
  return {
    id: mid ? 'g:' + mid : `g:${user.uniqueId}:${giftId}:${groupId}:${repeatCount}:${repeatEnd ? 1 : 0}`,
    type: 'gift',
    user,
    gift: { id: giftId, name, type: giftType, repeatCount, repeatEnd, diamondCount, groupId, image },
    t: Date.now(),
  };
}

export function normalizeLike(d) {
  const user = userOf(d);
  const mid = msgIdOf(d);
  return {
    id: mid ? 'l:' + mid : `l:${user.uniqueId}:${d.totalLikeCount}:${d.likeCount}`,
    type: 'like', user, likeCount: num(d.likeCount) ?? 0, totalLikes: num(d.totalLikeCount), t: Date.now(),
  };
}

export function normalizeMember(d) {
  const user = userOf(d);
  const mid = msgIdOf(d);
  return { id: mid ? 'm:' + mid : `m:${user.uniqueId}`, type: 'join', user, t: Date.now() };
}

export function normalizeRoomUser(d) {
  return { id: `v:${Date.now()}:${d.viewerCount}`, type: 'viewers', viewerCount: num(d.viewerCount), t: Date.now() };
}

export function normalizeSocial(d, type) {
  const user = userOf(d);
  const mid = msgIdOf(d);
  return { id: mid ? type[0] + ':' + mid : `${type}:${user.uniqueId}:${Date.now()}`, type, user, t: Date.now() };
}

/* Penapis pendua (LRU ringkas) */
export class Deduper {
  constructor(max = 4000) {
    this.max = max;
    this.set = new Set();
    this.order = [];
  }

  seen(id) {
    if (!id) return false;
    if (this.set.has(id)) return true;
    this.set.add(id);
    this.order.push(id);
    if (this.order.length > this.max) this.set.delete(this.order.shift());
    return false;
  }

  clear() {
    this.set.clear();
    this.order = [];
  }
}
