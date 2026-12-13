/* Rupa avatar: pratetap watak utama + penjana rupa rawak untuk juri & penonton. */
import { rand } from '../textures.js';

export const SKIN = ['#f0c8a4', '#e2b08a', '#cf9a6e', '#b57b52', '#9a6440', '#7d4e30', '#5f3a22'];
const HAIR = ['#141010', '#1f1611', '#2e2017', '#4a3324', '#6b4a32', '#8d8a86'];
const SHIRT = ['#2f5d8a', '#8a2f3c', '#3a6b4a', '#c9a24a', '#6a4c93', '#d96c3f', '#e8e2d4', '#30343a', '#1f7a7a', '#b84f7a', '#5b7fa8', '#a33b2e', '#e2c96a', '#4c6b2f'];
const PANTS = ['#22252b', '#2f3b52', '#4a3b2a', '#3a3a3a', '#1c2a44', '#5a4a3a'];
const HIJAB = ['#2a2f45', '#6b1f2e', '#1f4a44', '#d9c7a8', '#8a6fa8', '#c2556e', '#3b5f8a', '#efe6d6', '#222222'];
const KURUNG = ['#c2556e', '#3b5f8a', '#7a9a5a', '#d9a441', '#8a6fa8', '#2f7a7a', '#b8473a', '#e6d3b3'];
const pick = (r, a) => a[Math.floor(r() * a.length)];

export function chiefLook() {
  return {
    skin: '#c99468', hair: 'short', hairColor: '#7d7a76', moustache: true, glasses: true,
    top: '#121212', bottom: '#151515', shoe: '#0c0c0c', build: 1.08, scale: 1.02,
    garment: { type: 'robe', color: '#0e0e10', trim: '#8a1d24', medal: true },
  };
}

export function guestLook(female = false) {
  return female
    ? {
        skin: '#d6a37b', hair: 'none', headwear: 'hijab', hijabColor: '#1d2b4f',
        top: '#151515', bottom: '#151515', shoe: '#0c0c0c', build: 0.95, scale: 0.97,
        garment: { type: 'robe', color: '#0f1014', trim: '#2a4f9a' },
      }
    : {
        skin: '#b98258', hair: 'short', hairColor: '#2b211a', beard: true,
        top: '#151515', bottom: '#151515', shoe: '#0c0c0c', build: 1.02,
        garment: { type: 'robe', color: '#0f1014', trim: '#2a4f9a' },
      };
}

export function lawyerLook(female, seed = 1) {
  const r = rand(seed * 97 + 3);
  if (female) {
    const hijab = r() < 0.65;
    return {
      skin: pick(r, SKIN.slice(0, 5)), hair: hijab ? 'none' : 'bun', hairColor: pick(r, HAIR.slice(0, 4)),
      headwear: hijab ? 'hijab' : null, hijabColor: pick(r, ['#1d1d22', '#2a2f45', '#4a1d2a', '#e9e2d4']),
      top: '#1b1b1f', bottom: '#1b1b1f', shoe: '#101010', build: 0.92, scale: 0.96,
      garment: { type: 'gown', color: '#0d0d10' }, extraSkirt: '#1b1b1f',
    };
  }
  return {
    skin: pick(r, SKIN.slice(1, 6)), hair: r() < 0.8 ? 'short' : 'buzz', hairColor: pick(r, HAIR.slice(0, 4)),
    glasses: r() < 0.3, moustache: r() < 0.3,
    top: '#1c1d22', bottom: '#1c1d22', shoe: '#0e0e0e', build: 1.0 + r() * 0.08,
    garment: { type: 'gown', color: '#0d0d10' },
  };
}

/* Rupa orang awam yang pelbagai (juri & penonton) */
export function civilianLook(seed) {
  const r = rand(seed * 7919 + 11);
  const female = r() < 0.5;
  const skin = pick(r, SKIN);
  const scale = 0.94 + r() * 0.12;
  if (female) {
    const hijab = r() < 0.7;
    const kurung = r() < 0.55;
    const top = kurung ? pick(r, KURUNG) : pick(r, SHIRT);
    return {
      skin, scale, build: 0.9 + r() * 0.12,
      hair: hijab ? 'none' : pick(r, ['long', 'bun', 'long']), hairColor: pick(r, HAIR),
      headwear: hijab ? 'hijab' : null, hijabColor: pick(r, HIJAB),
      top, bottom: kurung ? top : pick(r, PANTS), longSleeve: kurung || r() < 0.6,
      garment: kurung ? { type: 'kurung', color: top, skirt: r() < 0.5 ? top : pick(r, KURUNG) } : (r() < 0.4 ? { type: 'skirt', color: pick(r, PANTS) } : null),
      glasses: r() < 0.15,
    };
  }
  const melayu = r() < 0.25;
  const top = pick(r, SHIRT);
  return {
    skin, scale, build: 0.96 + r() * 0.16,
    hair: pick(r, ['short', 'short', 'buzz', 'bald']), hairColor: pick(r, HAIR),
    headwear: melayu ? (r() < 0.7 ? 'songkok' : null) : (r() < 0.15 ? 'cap' : null), capColor: pick(r, SHIRT),
    top, bottom: melayu ? top : pick(r, PANTS), longSleeve: melayu || r() < 0.45,
    garment: melayu ? { type: 'melayu', sampin: pick(r, ['#5a1f2a', '#1f2f5a', '#c9a24a', '#2a2a2a']) } : null,
    glasses: r() < 0.2, moustache: r() < 0.25, beard: r() < 0.1,
  };
}
