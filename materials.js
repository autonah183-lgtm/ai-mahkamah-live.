/* Perpustakaan bahan PBR. Bahan dikongsi supaya geometri boleh digabung (merge). */
import * as THREE from 'three';

// Saiz dunia (meter) bagi satu ulangan tekstur, untuk UV kotak berskala dunia.
export const UV = {
  walnut: 1.6, walnutDark: 1.6, panel: 1.5, plaster: 3, ceiling: 3,
  marbleFloor: 2, marbleGreen: 1.6, marbleWhite: 1.6,
  carpet: 1.2, carpetBlue: 1.2, velvet: 2.5,
  leatherRed: 0.7, leatherBlack: 0.7, leatherGreen: 0.7, leatherBlue: 0.7,
};

export function createMaterials(T) {
  const S = (o) => new THREE.MeshStandardMaterial(o);
  const leather = (color) => S({ map: T.leather, bumpMap: T.leather, bumpScale: 1.2, color, roughness: 0.42, envMapIntensity: 0.9 });

  return {
    walnut: S({ map: T.walnut, roughness: 0.48, envMapIntensity: 0.8 }),
    walnutDark: S({ map: T.walnutDark, roughness: 0.36, envMapIntensity: 1.0 }),
    panel: S({ map: T.panel, roughness: 0.46, envMapIntensity: 0.8 }),
    plaster: S({ map: T.plaster, roughness: 0.92, envMapIntensity: 0.4 }),
    ceiling: S({ map: T.plaster, color: 0xf6eee0, roughness: 0.95, envMapIntensity: 0.3 }),

    marbleFloor: S({ map: T.marbleFloor, roughness: 0.14, envMapIntensity: 1.1 }),
    marbleGreen: S({ map: T.marbleGreen, roughness: 0.12, envMapIntensity: 1.2 }),
    marbleWhite: S({ map: T.marbleWhite, roughness: 0.16, envMapIntensity: 1.1 }),

    carpet: S({ map: T.carpet, roughness: 0.97, envMapIntensity: 0.2 }),
    carpetBlue: S({ map: T.carpetBlue, roughness: 0.97, envMapIntensity: 0.2 }),
    velvet: S({ map: T.velvet, roughness: 0.88, envMapIntensity: 0.3 }),

    leatherRed: leather(0x7a1c22),
    leatherBlack: leather(0x26201c),
    leatherGreen: leather(0x1d5248),
    leatherBlue: leather(0x1f3f86),

    gold: S({ color: 0xd8ad55, metalness: 1, roughness: 0.26, envMapIntensity: 1.4 }),
    brass: S({ color: 0xb8904a, metalness: 1, roughness: 0.34, envMapIntensity: 1.2 }),
    steel: S({ color: 0xc9ccd1, metalness: 1, roughness: 0.2, envMapIntensity: 1.3 }),
    blackMetal: S({ color: 0x161616, metalness: 0.7, roughness: 0.35 }),
    crystal: S({ color: 0xffffff, roughness: 0.03, envMapIntensity: 3, emissive: 0x5a3e1a, emissiveIntensity: 0.6 }),

    paper: S({ color: 0xf1ece0, roughness: 0.85 }),
    bookRed: S({ color: 0x6e1c1c, roughness: 0.7 }),
    bookGreen: S({ color: 0x1f4434, roughness: 0.7 }),
    bookBlue: S({ color: 0x1d2c55, roughness: 0.7 }),
    bookTan: S({ color: 0x9b7a4a, roughness: 0.7 }),
    foliage: S({ color: 0x2f5a2a, roughness: 0.8, flatShading: true }),
    pot: S({ color: 0x241c18, roughness: 0.3, metalness: 0.2 }),
    lampGreen: S({ color: 0x1d5c3a, roughness: 0.2, emissive: 0x0f4a2a, emissiveIntensity: 0.9 }),
    screenBezel: S({ color: 0x0b0b0d, roughness: 0.3, metalness: 0.5 }),
    candle: S({ color: 0xf5efe2, roughness: 0.6, emissive: 0x3a2a10, emissiveIntensity: 0.4 }),

    bulb: new THREE.MeshBasicMaterial({ color: 0xfff0d0 }),
    lightPanel: new THREE.MeshBasicMaterial({ color: 0xf7e3bf }),
    window: new THREE.MeshBasicMaterial({ color: 0xbcd3e2 }),
    sign: S({ map: T.atlas.tex, emissiveMap: T.atlas.tex, emissive: 0xffffff, emissiveIntensity: 0.22, roughness: 0.45, metalness: 0.2 }),
  };
}
