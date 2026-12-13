/*
 * Sambungan TIRUAN yang meniru bentuk data tiktok-live-connector v2.
 * Digunakan apabila username = "simulasi", supaya keseluruhan rantaian
 * backend → SSE → pelayar → mahkamah boleh diuji tanpa LIVE sebenar.
 */
import { EventEmitter } from 'node:events';

let seq = 1;
const mid = () => String(7000000000 + seq++);

export class SimConnection extends EventEmitter {
  constructor(uniqueId) {
    super();
    this.uniqueId = uniqueId;
    this.connected = false;
  }

  async connect() {
    await new Promise((r) => setTimeout(r, 300));
    this.connected = true;
    return { roomId: 'SIM-' + Date.now() };
  }

  async disconnect() {
    this.connected = false;
  }

  inject(kind, d) {
    if (!this.connected) return;
    const user = { uniqueId: d.user || 'penonton_ujian', nickname: d.nickname || d.user || 'Penonton Ujian', userId: 'u-' + (d.user || 'x') };
    const common = { msgId: d.msgId || mid() };
    switch (kind) {
      case 'comment':
        this.emit('chat', { common, user, comment: d.text || 'Komen ujian' });
        break;
      case 'gift':
        this.emit('gift', {
          common, user, giftId: d.giftId || 9001, repeatCount: d.repeatCount || 1, repeatEnd: d.repeatEnd ?? true, groupId: d.groupId || '',
          giftDetails: { giftName: d.giftName || 'Hadiah Ujian', giftType: d.giftType ?? 0, diamondCount: d.diamondCount ?? null },
        });
        break;
      case 'like':
        this.emit('like', { common, user, likeCount: d.likeCount || 5, totalLikeCount: d.totalLikeCount || 0 });
        break;
      case 'join':
        this.emit('member', { common, user });
        break;
      case 'viewers':
        this.emit('roomUser', { viewerCount: d.viewerCount || 0 });
        break;
      case 'drop':
        this.connected = false;
        this.emit('disconnected', { code: 1006, reason: 'simulasi sambungan terputus' });
        break;
      case 'end':
        this.emit('streamEnd', { action: 3 });
        this.emit('disconnected', { code: 1000, reason: 'LIVE tamat (simulasi)' });
        break;
      default:
        break;
    }
  }
}
